import type { Db } from './db';
import { env } from './env';
import { sha256 } from './http';
import { confirmPayment, logEvent, sendOrderConfirmation, stockFor } from './orders';
import { verifyTransaction, verifyWebhookSignature } from './paystack';
import { getSettings } from './settings';
import { sendEmail, templates } from './email';

/**
 * Paystack webhook entry point.
 * 1. Verify signature on the RAW body (new Paystack-Signature, or legacy x-paystack-signature).
 * 2. Store the event in webhook_events keyed by a hash of the body ⇒ duplicate deliveries are ignored.
 * 3. Process. Payments are re-verified with the Paystack API before anything is marked paid.
 * 4. On a processing error return 500 so Paystack retries; the stored event can also be retried from admin.
 */
export async function handlePaystackWebhook(db: Db, raw: Buffer, headers: Headers): Promise<{ status: number; body: any }> {
  const sig = verifyWebhookSignature(raw, headers);
  if (!sig.ok) return { status: 401, body: { error: 'Invalid signature' } };

  let event: any;
  try { event = JSON.parse(raw.toString('utf8')); } catch { return { status: 400, body: { error: 'Invalid JSON' } }; }
  if (!event?.event) return { status: 400, body: { error: 'Missing event' } };

  const key = sha256(raw.toString('utf8'));
  const { rows: inserted } = await db.query<any>(
    `INSERT INTO webhook_events(event_key, event_type, payload) VALUES ($1,$2,$3)
     ON CONFLICT (event_key) DO NOTHING RETURNING id`, [key, event.event, event]);
  let id: number;
  if (inserted.length) id = inserted[0].id;
  else {
    const { rows } = await db.query<any>('SELECT id, status FROM webhook_events WHERE event_key=$1', [key]);
    if (rows[0].status === 'processed' || rows[0].status === 'ignored') return { status: 200, body: { ok: true, duplicate: true } };
    id = rows[0].id; // previously failed or interrupted ⇒ try again
  }
  return processStoredEvent(db, id);
}

export async function processStoredEvent(db: Db, id: number): Promise<{ status: number; body: any }> {
  const { rows } = await db.query<any>('UPDATE webhook_events SET attempts=attempts+1 WHERE id=$1 RETURNING payload', [id]);
  const event = rows[0].payload;
  try {
    const result = await processEvent(db, event);
    await db.query(`UPDATE webhook_events SET status=$2, processed_at=now(), last_error=NULL WHERE id=$1`, [id, result === 'ignored' ? 'ignored' : 'processed']);
    return { status: 200, body: { ok: true, result } };
  } catch (e: any) {
    console.error('[webhook] processing failed', event?.event, e?.message);
    await db.query(`UPDATE webhook_events SET status='failed', last_error=$2 WHERE id=$1`, [id, String(e?.message || e).slice(0, 500)]);
    return { status: 500, body: { error: 'Temporary processing error' } };
  }
}

async function processEvent(db: Db, event: any): Promise<string> {
  const d = event.data || {};
  switch (event.event) {
    case 'charge.success': {
      if (!d.reference) return 'ignored';
      const r = await confirmPayment(db, String(d.reference), 'webhook+verify_api');
      return r.outcome === 'unknown_reference' ? 'ignored' : r.outcome; // renewals are handled via invoice.update
    }
    case 'subscription.create': return subscriptionCreated(db, d);
    case 'invoice.update':
    case 'invoice.create': {
      if (event.event === 'invoice.update' && d.paid && d.status === 'success' && d.transaction?.reference) return renewalPaid(db, d);
      return 'ignored';
    }
    case 'invoice.payment_failed': return subscriptionStatus(db, d.subscription?.subscription_code, 'attention', d);
    case 'subscription.not_renew': return subscriptionStatus(db, d.subscription_code, 'non-renewing', d);
    case 'subscription.disable': return subscriptionStatus(db, d.subscription_code, d.status === 'complete' ? 'completed' : 'cancelled', d);
    default: return 'ignored';
  }
}

async function subscriptionCreated(db: Db, d: any) {
  const email = String(d.customer?.email || '').toLowerCase();
  const code = d.subscription_code, plan = d.plan?.plan_code;
  if (!code || !email) return 'ignored';
  const { rows: exists } = await db.query('SELECT id FROM subscriptions WHERE paystack_subscription_code=$1', [code]);
  if (exists.length) return 'already_linked';
  const { rows } = await db.query<any>(
    `UPDATE subscriptions s SET paystack_subscription_code=$1, paystack_email_token=$2, next_payment_date=$3,
        status=CASE WHEN s.status='pending' THEN 'active' ELSE s.status END, updated_at=now()
      WHERE s.id = (SELECT s2.id FROM subscriptions s2 JOIN customers c ON c.id=s2.customer_id
                     WHERE c.email=$4 AND s2.plan_code=$5 AND s2.paystack_subscription_code IS NULL
                     ORDER BY s2.created_at DESC LIMIT 1)
      RETURNING id`, [code, d.email_token ?? null, d.next_payment_date ?? null, email, plan]);
  if (!rows.length) throw new Error('subscription.create: no matching pending subscription yet'); // retry later
  if (d.customer?.customer_code) await db.query('UPDATE customers SET paystack_customer_code=$2 WHERE email=$1', [email, d.customer.customer_code]);
  return 'linked';
}

async function subscriptionStatus(db: Db, code: string | undefined, status: string, d: any) {
  if (!code) return 'ignored';
  const { rows } = await db.query<any>(
    `UPDATE subscriptions SET status=$2, next_payment_date=COALESCE($3, next_payment_date), updated_at=now()
      WHERE paystack_subscription_code=$1 RETURNING id, customer_id`, [code, status, d.next_payment_date ?? d.subscription?.next_payment_date ?? null]);
  if (!rows.length) throw new Error('Unknown subscription ' + code);
  const { rows: c } = await db.query<any>('SELECT email, full_name FROM customers WHERE id=$1', [rows[0].customer_id]);
  const s = await getSettings(db);
  if (status === 'attention') {
    await sendEmail(db, c[0].email, 'renewal_failed',
      templates.renewal_failed({ first_name: c[0].full_name.split(' ')[0], link: `${env.siteUrl}/account`, contact: s.support_contact }),
      `renewal_failed:${code}:${d.invoice_code || d.period_start || ''}`);
  }
  if (status === 'cancelled' || status === 'non-renewing') {
    await sendEmail(db, c[0].email, 'subscription_cancelled',
      templates.subscription_cancelled({ first_name: c[0].full_name.split(' ')[0], contact: s.support_contact }), `sub_cancelled:${code}`);
  }
  return status;
}

/** A successful monthly renewal ⇒ a new order for the currently featured collection. */
async function renewalPaid(db: Db, d: any) {
  const code = d.subscription?.subscription_code;
  const reference = String(d.transaction.reference);
  const { rows: existing } = await db.query('SELECT id FROM orders WHERE reference=$1', [reference]);
  if (existing.length) return 'already_processed';
  const { rows: subs } = await db.query<any>('SELECT * FROM subscriptions WHERE paystack_subscription_code=$1', [code]);
  const sub = subs[0];
  if (!sub) throw new Error('Renewal for unknown subscription ' + code);
  if (sub.initial_reference === reference) return 'initial_charge';

  const tx = await verifyTransaction(reference); // independent confirmation
  if (tx.status !== 'success' || tx.currency !== 'NGN' || Number(tx.amount) !== Number(sub.amount_kobo)) {
    throw new Error(`Renewal verification mismatch for ${reference}`);
  }
  const settings = await getSettings(db);
  const orderId = await db.tx(async q => {
    const { rows: cols } = await q.query<any>('SELECT * FROM collections WHERE number=$1 FOR UPDATE', [settings.featured_collection]);
    const col = cols[0];
    const { rows: addr } = await q.query<any>('SELECT a.*, c.full_name, c.phone FROM addresses a JOIN customers c ON c.id=a.customer_id WHERE a.customer_id=$1 AND a.is_default ORDER BY a.created_at DESC LIMIT 1', [sub.customer_id]);
    const a = addr[0];
    const stock = col ? await stockFor(q, col.id) : { available: 0 };
    const status = col && col.status === 'available' && stock.available > 0 && a ? 'paid' : 'needs_review';
    const { rows: seq } = await q.query<any>("SELECT nextval('order_number_seq') AS n");
    const { rows: ord } = await q.query<any>(
      `INSERT INTO orders(order_number, reference, customer_id, subscription_id, purchase_type, status, amount_kobo,
         ship_name, ship_phone, ship_line, ship_zone, ship_instructions, paid_at)
       VALUES ($1,$2,$3,$4,'renewal',$5,$6,$7,$8,$9,$10,$11, COALESCE($12::timestamptz, now())) RETURNING id`,
      ['DCM-' + seq[0].n, reference, sub.customer_id, sub.id, status, tx.amount, a?.full_name ?? '', a?.phone ?? '',
        a?.line ?? '(no address on file)', a?.zone_name ?? '', a?.instructions ?? '', tx.paid_at ?? null]);
    if (col) await q.query('INSERT INTO order_items(order_id, collection_id, unit_price_kobo) VALUES ($1,$2,$3)', [ord[0].id, col.id, col.price_kobo]);
    await q.query(`INSERT INTO payments(order_id, reference, paystack_transaction_id, amount_kobo, currency, status, channel, paid_at, verified_via)
                   VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'webhook+verify_api') ON CONFLICT (reference) DO NOTHING`,
      [ord[0].id, reference, tx.id ?? null, tx.amount, tx.currency, tx.status, tx.channel ?? null, tx.paid_at ?? null]);
    await q.query(`UPDATE subscriptions SET status='active', next_payment_date=COALESCE($2, next_payment_date), updated_at=now() WHERE id=$1`,
      [sub.id, d.subscription?.next_payment_date ?? null]);
    await logEvent(q, ord[0].id, null, status, 'webhook', status === 'paid' ? 'Monthly renewal paid & verified' : 'Renewal paid but featured edition unavailable — needs review');
    return status === 'paid' ? ord[0].id : null;
  });
  if (orderId) await sendOrderConfirmation(db, orderId);
  return 'renewal_recorded';
}
