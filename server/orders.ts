import { randomBytes } from 'node:crypto';
import type { Db } from './db';
import { env } from './env';
import { HttpError, isEmail, normalisePhone, randomToken, sha256, str } from './http';
import { paystack, verifyTransaction, type PaystackTransaction } from './paystack';
import { commerceState, getSettings, type Settings } from './settings';
import { sendEmail, templates } from './email';

/** Statuses that consume a package from stock. */
export const COMMITTED = ['paid', 'preparing', 'packed', 'ready_for_dispatch', 'dispatched', 'delivered'] as const;
export const FULFILMENT_FLOW = ['paid', 'preparing', 'packed', 'ready_for_dispatch', 'dispatched', 'delivered'] as const;
export const ALL_STATUSES = ['pending_payment', 'payment_failed', 'expired', 'needs_review', ...FULFILMENT_FLOW, 'cancelled', 'refunded'] as const;
const COMMITTED_SQL = `('${COMMITTED.join("','")}')`;

export async function logEvent(db: Db, orderId: string, from: string | null, to: string | null, actor: string, note = '') {
  await db.query('INSERT INTO order_events(order_id, from_status, to_status, actor, note) VALUES ($1,$2,$3,$4,$5)', [orderId, from, to, actor, note]);
}

export async function expireReservations(db: Db) {
  const { rows } = await db.query<{ id: string }>(
    `UPDATE orders SET status='expired', updated_at=now()
      WHERE status='pending_payment' AND reservation_expires_at < now() RETURNING id`);
  for (const r of rows) await logEvent(db, r.id, 'pending_payment', 'expired', 'system', 'Reservation window ended without confirmed payment');
  return rows.length;
}

/** Stock picture for one collection. `excludeOrderId` lets a late payment check capacity without counting itself. */
export async function stockFor(db: Db, collectionId: number, excludeOrderId?: string) {
  const { rows } = await db.query<{ stock_limit: number; committed: string; reserved: string }>(
    `SELECT c.stock_limit,
       (SELECT count(*) FROM order_items oi JOIN orders o ON o.id=oi.order_id
         WHERE oi.collection_id=c.id AND o.status IN ${COMMITTED_SQL} AND o.id IS DISTINCT FROM $2) AS committed,
       (SELECT count(*) FROM order_items oi JOIN orders o ON o.id=oi.order_id
         WHERE oi.collection_id=c.id AND o.status='pending_payment' AND o.reservation_expires_at > now()
           AND o.id IS DISTINCT FROM $2) AS reserved
     FROM collections c WHERE c.id=$1`, [collectionId, excludeOrderId ?? null]);
  if (!rows.length) throw new HttpError(404, 'Collection not found');
  const r = rows[0];
  const committed = Number(r.committed), reserved = Number(r.reserved);
  return { limit: r.stock_limit, committed, reserved, available: Math.max(0, r.stock_limit - committed - reserved) };
}

export interface CheckoutInput {
  collectionSlug: string; purchaseType: 'one_time' | 'subscription';
  fullName: string; email: string; phone: string; addressLine: string; zoneId: number; instructions?: string;
  agreeTerms: boolean; agreeRecurring?: boolean; marketingConsent?: boolean; allowAnother?: boolean;
}

export function validateCheckout(body: any): CheckoutInput {
  const v: CheckoutInput = {
    collectionSlug: str(body.collectionSlug, 80),
    purchaseType: body.purchaseType === 'subscription' ? 'subscription' : 'one_time',
    fullName: str(body.fullName, 100),
    email: str(body.email, 150).toLowerCase(),
    phone: normalisePhone(str(body.phone, 30)),
    addressLine: str(body.addressLine, 300),
    zoneId: Number(body.zoneId),
    instructions: str(body.instructions, 200),
    agreeTerms: body.agreeTerms === true,
    agreeRecurring: body.agreeRecurring === true,
    marketingConsent: body.marketingConsent === true,
    allowAnother: body.allowAnother === true,
  };
  const errors: Record<string, string> = {};
  if (v.fullName.length < 2 || v.fullName.length > 100) errors.fullName = 'Please enter your full name.';
  if (!isEmail(v.email)) errors.email = 'Please enter a valid email address.';
  if (!v.phone) errors.phone = 'Please enter a valid WhatsApp or phone number (e.g. 0803 123 4567).';
  if (v.addressLine.length < 10 || v.addressLine.length > 300) errors.addressLine = 'Please enter your full delivery address, including a landmark.';
  if (!Number.isInteger(v.zoneId) || v.zoneId <= 0) errors.zoneId = 'Please choose your area in Abuja.';
  if ((v.instructions || '').length > 200) errors.instructions = 'Please keep delivery notes under 200 characters.';
  if (!v.agreeTerms) errors.agreeTerms = 'Please agree to the order terms to continue.';
  if (v.purchaseType === 'subscription' && !v.agreeRecurring) errors.agreeRecurring = 'Please confirm you agree to monthly recurring billing.';
  if (Object.keys(errors).length) {
    throw Object.assign(new HttpError(400, 'Please check the highlighted fields.', 'validation'), { fields: errors });
  }
  return v;
}

/**
 * The Paystack monthly plan for the club. Uses the plan code set in Website controls if there is
 * one; otherwise creates a monthly NGN plan in Paystack once (per key mode and amount) and remembers it.
 */
async function ensurePlanCode(db: Db, settings: Settings, keyMode: string, input: CheckoutInput): Promise<string> {
  if (settings.paystack_plan_code) return settings.paystack_plan_code;
  const { rows } = await db.query<any>(
    `SELECT c.price_kobo + CASE WHEN z.delivery_included THEN 0 ELSE z.extra_fee_kobo END AS amount
       FROM collections c, delivery_zones z WHERE c.slug=$1 AND z.id=$2 AND z.active`, [input.collectionSlug, input.zoneId]);
  if (!rows[0]) return ''; // the checkout below reports the real problem (edition / area)
  const amount = Number(rows[0].amount);
  const key = `auto_plan_${keyMode}_${amount}`;
  const saved = await db.query<any>('SELECT value FROM site_settings WHERE key=$1', [key]);
  if (saved.rows[0]?.value) return saved.rows[0].value as string;
  const plan = await paystack<{ plan_code: string }>('/plan', {
    method: 'POST',
    body: { name: `Deen Corner Mail Monthly Club (${amount / 100} NGN)`, interval: 'monthly', amount, currency: 'NGN' },
  });
  if (!plan?.plan_code) throw new HttpError(502, 'We could not set up monthly billing just now. Please try again.', 'plan_failed');
  await db.query(`INSERT INTO site_settings(key, value) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING`, [key, JSON.stringify(plan.plan_code)]);
  const again = await db.query<any>('SELECT value FROM site_settings WHERE key=$1', [key]);
  return (again.rows[0]?.value as string) || plan.plan_code;
}

/**
 * Creates a pending order with a time-limited stock reservation, then opens a Paystack checkout.
 * Price comes from the database — never from the browser.
 */
export async function startCheckout(db: Db, input: CheckoutInput) {
  const settings = await getSettings(db);
  const state = commerceState(settings);
  if (!state.oneTime) throw new HttpError(403, 'Ordering is paused for a moment. Please try again shortly.', 'sales_closed');
  if (input.purchaseType === 'subscription' && !state.recurring) throw new HttpError(403, 'The monthly club is paused for a moment. You can buy this edition once instead.', 'recurring_closed');
  const planCode = input.purchaseType === 'subscription' ? await ensurePlanCode(db, settings, state.keyMode, input) : '';

  await expireReservations(db);

  const result = await db.tx(async q => {
    const { rows: cols } = await q.query<any>('SELECT * FROM collections WHERE slug=$1 FOR UPDATE', [input.collectionSlug]);
    const col = cols[0];
    if (!col || col.status !== 'available') throw new HttpError(409, 'This edition is not available to order.', 'not_available');

    const { rows: zones } = await q.query<any>('SELECT * FROM delivery_zones WHERE id=$1', [input.zoneId]);
    const zone = zones[0];
    if (!zone || !zone.active) throw new HttpError(422, "We don't deliver to that area yet, so we can't take payment for it. Please choose one of the listed areas.", 'zone_unsupported');

    // existing customer?
    const { rows: existing } = await q.query<any>('SELECT * FROM customers WHERE email=$1', [input.email]);
    let customer = existing[0];

    if (customer) {
      // Duplicate checkout attempt: reuse a still-valid pending order rather than reserving twice.
      const { rows: pend } = await q.query<any>(
        `SELECT o.* FROM orders o JOIN order_items oi ON oi.order_id=o.id
          WHERE o.customer_id=$1 AND oi.collection_id=$2 AND o.status='pending_payment'
            AND o.reservation_expires_at > now() + interval '3 minutes' AND o.checkout_url IS NOT NULL
            AND o.purchase_type=$3
          ORDER BY o.created_at DESC LIMIT 1`, [customer.id, col.id, input.purchaseType]);
      if (pend[0]) return { reuse: true as const, order: pend[0] };

      if (!input.allowAnother) {
        const { rows: paid } = await q.query<any>(
          `SELECT o.order_number FROM orders o JOIN order_items oi ON oi.order_id=o.id
            WHERE o.customer_id=$1 AND oi.collection_id=$2 AND o.status IN ${COMMITTED_SQL} LIMIT 1`, [customer.id, col.id]);
        if (paid[0]) throw new HttpError(409, `You already have a confirmed order (${paid[0].order_number}) for this edition. Would you like to order another one?`, 'already_ordered');
      }
    }

    const stock = await stockFor(q, col.id);
    if (stock.available <= 0) {
      throw new HttpError(409, stock.reserved > 0
        ? 'The last packages are being checked out right now. Please try again in a few minutes.'
        : 'This edition is sold out.', stock.reserved > 0 ? 'all_reserved' : 'sold_out');
    }

    if (customer) {
      const { rows } = await q.query<any>(
        `UPDATE customers SET full_name=$2, phone=$3, marketing_consent = marketing_consent OR $4, updated_at=now() WHERE id=$1 RETURNING *`,
        [customer.id, input.fullName, input.phone, !!input.marketingConsent]);
      customer = rows[0];
    } else {
      const { rows } = await q.query<any>(
        'INSERT INTO customers(email, full_name, phone, marketing_consent) VALUES ($1,$2,$3,$4) RETURNING *',
        [input.email, input.fullName, input.phone, !!input.marketingConsent]);
      customer = rows[0];
    }
    await q.query('UPDATE addresses SET is_default=false WHERE customer_id=$1', [customer.id]);
    await q.query('INSERT INTO addresses(customer_id, line, zone_id, zone_name, instructions) VALUES ($1,$2,$3,$4,$5)',
      [customer.id, input.addressLine, zone.id, zone.name, input.instructions || '']);

    const amount = col.price_kobo + (zone.delivery_included ? 0 : zone.extra_fee_kobo);
    const { rows: seq } = await q.query<{ n: string }>("SELECT nextval('order_number_seq') AS n");
    const orderNumber = 'DCM-' + seq[0].n;
    const reference = 'DCM' + Date.now().toString(36).toUpperCase() + randomBytes(6).toString('hex').toUpperCase();
    const accessToken = randomToken(24);

    let subscriptionId: string | null = null;
    if (input.purchaseType === 'subscription') {
      const { rows: sub } = await q.query<any>(
        `INSERT INTO subscriptions(customer_id, plan_code, amount_kobo, status, initial_reference) VALUES ($1,$2,$3,'pending',$4) RETURNING id`,
        [customer.id, planCode, amount, reference]);
      subscriptionId = sub[0].id;
    }

    const { rows: ord } = await q.query<any>(
      `INSERT INTO orders(order_number, reference, customer_id, subscription_id, purchase_type, amount_kobo,
         ship_name, ship_phone, ship_line, ship_zone, ship_instructions, reservation_expires_at, access_token_hash)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11, now() + ($12 || ' minutes')::interval, $13) RETURNING *`,
      [orderNumber, reference, customer.id, subscriptionId, input.purchaseType, amount, input.fullName, input.phone,
        input.addressLine, zone.name, input.instructions || '', String(settings.reservation_minutes), sha256(accessToken)]);
    await q.query('INSERT INTO order_items(order_id, collection_id, unit_price_kobo) VALUES ($1,$2,$3)', [ord[0].id, col.id, col.price_kobo]);
    await logEvent(q, ord[0].id, null, 'pending_payment', 'customer', `Checkout started (${input.purchaseType}); package reserved for ${settings.reservation_minutes} min`);
    return { reuse: false as const, order: ord[0], collection: col, accessToken, planCode };
  });

  if (result.reuse) {
    return { authorizationUrl: result.order.checkout_url as string, reference: result.order.reference as string, reused: true };
  }

  const { order, collection, accessToken } = result;
  try {
    const data = await paystack<{ authorization_url: string; reference: string }>('/transaction/initialize', {
      method: 'POST',
      body: {
        email: input.email,
        amount: order.amount_kobo,
        currency: 'NGN',
        reference: order.reference,
        callback_url: `${env.siteUrl}/order/${order.reference}?t=${accessToken}`,
        ...(input.purchaseType === 'subscription' ? { plan: planCode } : {}),
        metadata: {
          order_number: order.order_number,
          purchase_type: input.purchaseType,
          cancel_action: `${env.siteUrl}/checkout/${collection.slug}?cancelled=1`,
          custom_fields: [
            { display_name: 'Order', variable_name: 'order_number', value: order.order_number },
            { display_name: 'Edition', variable_name: 'edition', value: `Collection ${String(collection.number).padStart(3, '0')} — ${collection.title}` },
          ],
        },
      },
    });
    if (!data?.authorization_url) throw new Error('No authorization URL');
    await db.query('UPDATE orders SET checkout_url=$2 WHERE id=$1', [order.id, data.authorization_url]);
    return { authorizationUrl: data.authorization_url, reference: order.reference as string, reused: false };
  } catch (e: any) {
    // Release the reservation — no payment page was opened, so no money can have been taken.
    await db.query(`UPDATE orders SET status='payment_failed', reservation_expires_at=now(), updated_at=now() WHERE id=$1 AND status='pending_payment'`, [order.id]);
    await logEvent(db, order.id, 'pending_payment', 'payment_failed', 'system', 'Could not open Paystack checkout: ' + String(e.message).slice(0, 160));
    if (e instanceof HttpError) throw e;
    throw new HttpError(503, 'We could not open secure checkout just now. No payment was taken — please try again shortly.', 'paystack_unavailable');
  }
}

const planCodeOf = (t: PaystackTransaction) =>
  typeof t.plan === 'string' ? t.plan : (t.plan as any)?.plan_code || t.plan_object?.plan_code || '';

/**
 * The ONLY path that marks an order paid. Always asks Paystack directly (verify API) — a browser redirect
 * or webhook payload alone is never trusted. Safe to call any number of times for the same reference.
 */
export async function confirmPayment(db: Db, reference: string, via: 'verify_api' | 'webhook+verify_api') {
  const { rows } = await db.query<any>('SELECT * FROM orders WHERE reference=$1', [reference]);
  const order = rows[0];
  if (!order) return { outcome: 'unknown_reference' as const };
  if (order.status !== 'pending_payment' && order.status !== 'expired' && order.status !== 'payment_failed') {
    return { outcome: 'already_processed' as const, status: order.status as string };
  }

  const tx = await verifyTransaction(reference);
  if (tx.reference !== reference) throw new Error('Verify returned a different reference');

  if (tx.status !== 'success') {
    if (tx.status === 'failed' || tx.status === 'reversed') {
      const { rows: upd } = await db.query<any>(
        `UPDATE orders SET status='payment_failed', reservation_expires_at=now(), updated_at=now()
          WHERE id=$1 AND status='pending_payment' RETURNING id`, [order.id]);
      if (upd.length) await logEvent(db, order.id, 'pending_payment', 'payment_failed', via === 'verify_api' ? 'system' : 'webhook', `Paystack reported ${tx.status}`);
      return { outcome: 'failed' as const, status: 'payment_failed' };
    }
    return { outcome: 'pending' as const, status: order.status as string, paystackStatus: tx.status };
  }

  const problems: string[] = [];
  if (Number(tx.amount) !== Number(order.amount_kobo)) problems.push(`amount ${tx.amount} ≠ expected ${order.amount_kobo}`);
  if (tx.currency !== 'NGN') problems.push(`currency ${tx.currency}`);
  if (order.purchase_type === 'subscription') {
    const { rows: s } = await db.query<any>('SELECT plan_code FROM subscriptions WHERE id=$1', [order.subscription_id]);
    if (planCodeOf(tx) && s[0] && planCodeOf(tx) !== s[0].plan_code) problems.push('plan mismatch');
  }

  const final = await db.tx(async q => {
    const { rows: locked } = await q.query<any>('SELECT * FROM orders WHERE id=$1 FOR UPDATE', [order.id]);
    const o = locked[0];
    if (!['pending_payment', 'expired', 'payment_failed'].includes(o.status)) return { status: o.status as string, changed: false };
    await q.query(
      `INSERT INTO payments(order_id, reference, paystack_transaction_id, amount_kobo, currency, status, channel, paid_at, verified_via)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT (reference) DO NOTHING`,
      [o.id, reference, tx.id ?? null, tx.amount, tx.currency, tx.status, tx.channel ?? null, tx.paid_at ?? null, via]);

    let next = 'paid', note = 'Payment verified with Paystack';
    if (problems.length) { next = 'needs_review'; note = 'Paid, but verification mismatch: ' + problems.join('; '); }
    else {
      const { rows: items } = await q.query<any>('SELECT collection_id FROM order_items WHERE order_id=$1', [o.id]);
      await q.query('SELECT id FROM collections WHERE id=$1 FOR UPDATE', [items[0].collection_id]);
      const reservationValid = o.status === 'pending_payment' && new Date(o.reservation_expires_at) > new Date();
      if (!reservationValid) {
        const stock = await stockFor(q, items[0].collection_id, o.id);
        if (stock.available <= 0) { next = 'needs_review'; note = 'Paid after reservation expired and the edition is now full — contact customer (refund or next edition)'; }
        else note = 'Payment verified after reservation window; stock was still available';
      }
    }
    await q.query(`UPDATE orders SET status=$2, paid_at=COALESCE($3::timestamptz, now()), reservation_expires_at=NULL, updated_at=now() WHERE id=$1`,
      [o.id, next, tx.paid_at ?? null]);
    if (o.subscription_id && next === 'paid') {
      await q.query(`UPDATE subscriptions SET status=CASE WHEN status='pending' THEN 'active' ELSE status END, updated_at=now() WHERE id=$1`, [o.subscription_id]);
    }
    await logEvent(q, o.id, o.status, next, via === 'verify_api' ? 'system' : 'webhook', note);
    return { status: next, changed: true };
  });

  if (final.changed && final.status === 'paid') await sendOrderConfirmation(db, order.id);
  return { outcome: final.changed ? ('confirmed' as const) : ('already_processed' as const), status: final.status };
}

export async function orderSummary(db: Db, orderId: string) {
  const { rows } = await db.query<any>(
    `SELECT o.*, c.email, c.full_name, col.title AS collection_title, col.number AS collection_number, col.slug AS collection_slug
       FROM orders o JOIN customers c ON c.id=o.customer_id
       JOIN order_items oi ON oi.order_id=o.id JOIN collections col ON col.id=oi.collection_id
      WHERE o.id=$1`, [orderId]);
  return rows[0];
}

export async function sendOrderConfirmation(db: Db, orderId: string) {
  const o = await orderSummary(db, orderId);
  const s = await getSettings(db);
  const tpl = o.purchase_type === 'renewal' ? templates.renewal_confirmed : templates.order_confirmed;
  const msg = tpl({
    order_number: o.order_number, collection_title: `Collection ${String(o.collection_number).padStart(3, '0')} — ${o.collection_title}`,
    amount_kobo: o.amount_kobo, ship_zone: o.ship_zone, ship_line: o.ship_line, purchase_type: o.purchase_type,
    first_name: o.full_name.split(' ')[0], link: `${env.siteUrl}/account`, dispatch_info: s.dispatch_info, contact: s.support_contact,
  });
  const r = await sendEmail(db, o.email, o.purchase_type === 'renewal' ? 'renewal_confirmed' : 'order_confirmed', msg, `order_confirmed:${orderId}`);
  if (r.status === 'sent') await db.query('UPDATE orders SET confirmation_sent_at=now() WHERE id=$1', [orderId]);
}

/** Public view of an order, for the confirmation page. Requires the order's private access token or a signed-in owner. */
export function publicOrder(o: any) {
  return {
    orderNumber: o.order_number, reference: o.reference, status: o.status, purchaseType: o.purchase_type,
    amountKobo: o.amount_kobo, collectionTitle: o.collection_title, collectionNumber: o.collection_number,
    collectionSlug: o.collection_slug, shipZone: o.ship_zone, firstName: (o.full_name || '').split(' ')[0],
    paidAt: o.paid_at, createdAt: o.created_at, reservationExpiresAt: o.reservation_expires_at,
    confirmationEmailSent: !!o.confirmation_sent_at,
  };
}
