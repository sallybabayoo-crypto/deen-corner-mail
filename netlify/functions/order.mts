import type { Config } from '@netlify/functions';
import { getDb } from '../../server/db';
import { handler, HttpError, json, rateLimit, sha256 } from '../../server/http';
import { confirmPayment, orderSummary, publicOrder } from '../../server/orders';
import { getSession } from '../../server/auth';

// Order status for the confirmation page. Requires the private token from the Paystack callback link
// (or a signed-in owner). If still pending, asks Paystack directly — never trusts the browser.
export default handler(async (req, url) => {
  if (req.method !== 'GET') throw new HttpError(405, 'Method not allowed');
  const db = await getDb();
  await rateLimit(req, 'order-status', 60, 600);
  const ref = decodeURIComponent(url.pathname.split('/').pop() || '');
  if (!/^DCM[A-Z0-9]{10,40}$/.test(ref)) throw new HttpError(400, 'That order reference does not look right.');
  const { rows } = await db.query<any>('SELECT o.id, o.access_token_hash, c.email FROM orders o JOIN customers c ON c.id=o.customer_id WHERE o.reference=$1', [ref]);
  const row = rows[0];
  const token = url.searchParams.get('t') || '';
  const session = await getSession(db, req, 'account');
  const allowed = row && ((token && row.access_token_hash === sha256(token)) || (session && session.email === row.email));
  if (!allowed) throw new HttpError(404, 'We could not find that order. Please use the link from your confirmation email, or sign in.');

  let verification: string | undefined;
  try {
    const r = await confirmPayment(db, ref, 'verify_api');
    verification = r.outcome;
  } catch (e: any) {
    if (e instanceof HttpError) verification = 'unavailable';
    else { console.error('[order] verify failed', e?.message); verification = 'unavailable'; }
  }
  return json(200, { order: publicOrder(await orderSummary(db, row.id)), verification });
});

export const config: Config = { path: '/api/orders/:reference' };
