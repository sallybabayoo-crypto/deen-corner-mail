import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from './env';
import { HttpError } from './http';

// Paystack REST client — server-side only. Docs checked 3 Dec 2026:
//   POST /transaction/initialize, GET /transaction/verify/:reference,
//   POST /plan, GET /subscription/:code/manage/link, POST /subscription/disable
export async function paystack<T = any>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  if (!env.paystackSecret) throw new HttpError(503, 'Secure checkout is not configured yet.', 'paystack_missing');
  const res = await fetch(env.paystackApiBase + path, {
    method: init.method || 'GET',
    headers: { Authorization: `Bearer ${env.paystackSecret}`, 'Content-Type': 'application/json' },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(15_000),
  });
  let payload: any = null;
  try { payload = await res.json(); } catch { /* non-JSON */ }
  if (!res.ok || !payload?.status) {
    const err: any = new Error(payload?.message || `Paystack request failed (${res.status})`);
    err.paystackStatus = res.status;
    throw err;
  }
  return payload.data as T;
}

export interface PaystackTransaction {
  id: number;
  reference: string;
  status: 'success' | 'failed' | 'abandoned' | 'ongoing' | 'pending' | 'processing' | 'queued' | 'reversed' | string;
  amount: number;
  currency: string;
  channel?: string;
  paid_at?: string | null;
  customer?: { email?: string; customer_code?: string };
  plan?: string | { plan_code?: string } | null;
  plan_object?: { plan_code?: string } | null;
  metadata?: any;
}

export const verifyTransaction = (reference: string) =>
  paystack<PaystackTransaction>(`/transaction/verify/${encodeURIComponent(reference)}`);

// ── Webhook signature verification ──────────────────────────────────────────
// Preferred: `Paystack-Signature: t=<unix>,v1=<kid>:<hex>[,v1=…]` — HMAC-SHA512 of `${t}.${rawBody}`
//            keyed with the whsec_… signing secret, 300 s tolerance, any v1 may match.
// Legacy:    `x-paystack-signature: <hex>` — HMAC-SHA512 of rawBody keyed with the secret key.
// If a signing secret is configured we REQUIRE the new header (no downgrade to legacy).
const TOLERANCE_SECONDS = 300;

export function verifyWebhookSignature(
  raw: Buffer,
  headers: Headers,
  opts: { webhookSecret?: string; secretKey?: string; now?: number } = {},
): { ok: boolean; scheme?: 'v1' | 'legacy'; reason?: string } {
  const webhookSecret = opts.webhookSecret ?? env.paystackWebhookSecret;
  const secretKey = opts.secretKey ?? env.paystackSecret;
  const now = opts.now ?? Math.floor(Date.now() / 1000);

  const header = headers.get('paystack-signature');
  if (webhookSecret) {
    if (!header) return { ok: false, reason: 'missing Paystack-Signature' };
    let t: number | null = null;
    const sigs: string[] = [];
    for (const part of header.split(',')) {
      const i = part.indexOf('=');
      if (i === -1) continue;
      const k = part.slice(0, i).trim(), v = part.slice(i + 1).trim();
      if (k === 't') { if (t !== null || !/^\d+$/.test(v)) return { ok: false, reason: 'bad t' }; t = Number(v); }
      else if (k === 'v1') { const j = v.indexOf(':'); if (j !== -1) sigs.push(v.slice(j + 1)); }
    }
    if (t === null || !sigs.length) return { ok: false, reason: 'malformed header' };
    if (Math.abs(now - t) > TOLERANCE_SECONDS) return { ok: false, reason: 'stale timestamp' };
    const expected = createHmac('sha512', webhookSecret).update(t + '.').update(raw).digest();
    for (const hex of sigs) {
      if (/^[0-9a-f]{128}$/.test(hex) && timingSafeEqual(expected, Buffer.from(hex, 'hex'))) return { ok: true, scheme: 'v1' };
    }
    return { ok: false, reason: 'no matching v1 signature' };
  }

  const legacy = headers.get('x-paystack-signature') || '';
  if (!secretKey) return { ok: false, reason: 'no secret configured' };
  if (!/^[0-9a-f]{128}$/i.test(legacy)) return { ok: false, reason: 'missing x-paystack-signature' };
  const expected = createHmac('sha512', secretKey).update(raw).digest();
  return timingSafeEqual(expected, Buffer.from(legacy, 'hex')) ? { ok: true, scheme: 'legacy' } : { ok: false, reason: 'mismatch' };
}

/** Signs a body the way Paystack does — used by tests and the local preview simulator only. */
export function signWebhook(raw: string, opts: { webhookSecret?: string; secretKey?: string; t?: number }): Record<string, string> {
  if (opts.webhookSecret) {
    const t = opts.t ?? Math.floor(Date.now() / 1000);
    const hex = createHmac('sha512', opts.webhookSecret).update(t + '.').update(raw).digest('hex');
    return { 'paystack-signature': `t=${t},v1=whk_local:${hex}` };
  }
  return { 'x-paystack-signature': createHmac('sha512', opts.secretKey || '').update(raw).digest('hex') };
}
