import type { Config } from '@netlify/functions';
import { getDb } from '../../server/db';
import { json } from '../../server/http';
import { handlePaystackWebhook } from '../../server/webhooks';

export default async (req: Request) => {
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' });
  const raw = Buffer.from(await req.arrayBuffer()); // raw bytes — never re-serialised JSON
  if (raw.length > 200_000) return json(413, { error: 'Too large' });
  try {
    const db = await getDb();
    const r = await handlePaystackWebhook(db, raw, req.headers);
    return json(r.status, r.body);
  } catch (e: any) {
    console.error('[webhook] fatal', e?.message);
    return json(500, { error: 'Temporary error' });
  }
};

export const config: Config = { path: '/api/paystack/webhook' };
