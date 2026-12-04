import type { Config } from '@netlify/functions';
import { getDb } from '../../server/db';
import { handler, HttpError, json, rateLimit, readJson } from '../../server/http';
import { startCheckout, validateCheckout } from '../../server/orders';

export default handler(async (req) => {
  if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed');
  const db = await getDb();
  await rateLimit(req, 'checkout', 12, 3600);
  const input = validateCheckout(await readJson(req, 4000));
  const r = await startCheckout(db, input);
  return json(200, r);
});

export const config: Config = { path: '/api/checkout' };
