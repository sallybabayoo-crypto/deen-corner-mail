import type { Config } from '@netlify/functions';
import { getDb } from '../../server/db';
import { handler, HttpError, json, rateLimit, readJson, str } from '../../server/http';
import { requireCustomer } from '../../server/auth';
import { paystack } from '../../server/paystack';
import { getSettings } from '../../server/settings';

export default handler(async (req, url) => {
  const db = await getDb();
  const { email } = await requireCustomer(db, req);
  const action = url.pathname.replace(/^\/api\/account\/?/, '');
  const { rows: cs } = await db.query<any>('SELECT * FROM customers WHERE email=$1', [email]);
  const customer = cs[0];

  if (action === '' && req.method === 'GET') {
    if (!customer) return json(200, { customer: null, orders: [], subscriptions: [], address: null, addressRequests: [] });
    const [orders, subs, addr, reqs, settings] = await Promise.all([
      db.query<any>(`SELECT o.order_number, o.reference, o.status, o.purchase_type, o.amount_kobo, o.created_at, o.paid_at, o.ship_zone,
                       col.title AS collection_title, col.number AS collection_number, col.colour_hex, d.dispatched_at, d.delivered_at
                     FROM orders o JOIN order_items oi ON oi.order_id=o.id JOIN collections col ON col.id=oi.collection_id
                     LEFT JOIN dispatches d ON d.order_id=o.id
                     WHERE o.customer_id=$1 AND o.status NOT IN ('expired') ORDER BY o.created_at DESC`, [customer.id]),
      db.query<any>(`SELECT id, status, amount_kobo, next_payment_date, created_at, paystack_subscription_code IS NOT NULL AS linked
                     FROM subscriptions WHERE customer_id=$1 AND status <> 'pending' ORDER BY created_at DESC`, [customer.id]),
      db.query<any>('SELECT line, zone_name, instructions FROM addresses WHERE customer_id=$1 AND is_default ORDER BY created_at DESC LIMIT 1', [customer.id]),
      db.query<any>(`SELECT new_line, new_zone_name, status, created_at FROM address_change_requests WHERE customer_id=$1 ORDER BY created_at DESC LIMIT 5`, [customer.id]),
      getSettings(db),
    ]);
    return json(200, {
      customer: { name: customer.full_name, email: customer.email, phone: customer.phone },
      orders: orders.rows, subscriptions: subs.rows, address: addr.rows[0] ?? null, addressRequests: reqs.rows,
      supportContact: settings.support_contact,
    });
  }
  if (!customer) throw new HttpError(404, 'We could not find any orders for this email yet.');

  if (action === 'address-change' && req.method === 'POST') {
    await rateLimit(req, 'address-change', 5, 3600);
    const b = await readJson(req, 1500);
    const line = str(b.line, 300), zone = str(b.zone, 60), note = str(b.note, 200);
    if (line.length < 10 || !zone) throw new HttpError(400, 'Please enter the full new address and area.');
    await db.query('INSERT INTO address_change_requests(customer_id, new_line, new_zone_name, note) VALUES ($1,$2,$3,$4)', [customer.id, line, zone, note]);
    return json(201, { ok: true });
  }

  const subMatch = action.match(/^subscriptions\/([0-9a-f-]{36})\/(manage|cancel)$/);
  if (subMatch && req.method === 'POST') {
    await rateLimit(req, 'sub-manage', 10, 3600);
    const { rows } = await db.query<any>('SELECT * FROM subscriptions WHERE id=$1 AND customer_id=$2', [subMatch[1], customer.id]);
    const sub = rows[0];
    if (!sub?.paystack_subscription_code) throw new HttpError(404, 'We could not find that subscription.');
    if (subMatch[2] === 'manage') {
      const data = await paystack<{ link: string }>(`/subscription/${encodeURIComponent(sub.paystack_subscription_code)}/manage/link`);
      return json(200, { url: data.link });
    }
    await paystack('/subscription/disable', { method: 'POST', body: { code: sub.paystack_subscription_code, token: sub.paystack_email_token } });
    await db.query(`UPDATE subscriptions SET status='cancelled', updated_at=now() WHERE id=$1`, [sub.id]);
    return json(200, { ok: true, status: 'cancelled' });
  }
  throw new HttpError(404, 'Not found');
});

export const config: Config = { path: ['/api/account', '/api/account/*'] };
