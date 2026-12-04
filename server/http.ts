import { createHash, randomBytes } from 'node:crypto';
import { getDb } from './db';
import { env } from './env';

export class HttpError extends Error {
  constructor(public status: number, message: string, public code?: string) { super(message); }
}

export function json(status: number, data: unknown, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
}

/** Wraps a handler: converts HttpErrors to JSON, hides internal errors, enforces same-origin for writes. */
export function handler(fn: (req: Request, url: URL) => Promise<Response>) {
  return async (req: Request): Promise<Response> => {
    const url = new URL(req.url);
    try {
      if (req.method !== 'GET' && req.method !== 'HEAD' && !url.pathname.startsWith('/api/paystack/webhook')) {
        assertSameOrigin(req, url);
      }
      return await fn(req, url);
    } catch (e: any) {
      if (e instanceof HttpError) return json(e.status, { error: e.message, code: e.code, fields: (e as any).fields });
      console.error('[api error]', url.pathname, e?.message);
      return json(500, { error: 'Something went wrong on our side. Please try again in a moment.' });
    }
  };
}

/** Basic CSRF protection: browsers always send Origin on cross-site POSTs. */
function assertSameOrigin(req: Request, url: URL) {
  const origin = req.headers.get('origin');
  if (!origin) return; // non-browser clients (curl, tests) — cookies are SameSite=Lax anyway
  const allowed = new Set([url.origin, env.siteUrl]);
  if (!allowed.has(origin)) throw new HttpError(403, 'Cross-site request blocked');
}

export async function readJson<T = any>(req: Request, maxBytes = 8_000): Promise<T> {
  const text = await req.text();
  if (text.length > maxBytes) throw new HttpError(413, 'That request is too large.');
  try { return (text ? JSON.parse(text) : {}) as T; }
  catch { throw new HttpError(400, 'We could not read that request.'); }
}

export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
export const randomToken = (bytes = 32) => randomBytes(bytes).toString('base64url');

export function clientKey(req: Request): string {
  const ip = req.headers.get('x-nf-client-connection-ip')
    || req.headers.get('x-forwarded-for')?.split(',')[0].trim()
    || 'local';
  return sha256('ip:' + ip + (env.sessionSecret || 'dcm')).slice(0, 32);
}

/** Fixed-window rate limit stored in Postgres (works across serverless instances). */
export async function rateLimit(req: Request, name: string, limit: number, windowSeconds: number) {
  const db = await getDb();
  const now = Date.now();
  const windowStart = new Date(Math.floor(now / (windowSeconds * 1000)) * windowSeconds * 1000).toISOString();
  const bucket = `${name}:${clientKey(req)}`;
  const { rows } = await db.query<{ hits: number }>(
    `INSERT INTO rate_limits(bucket, window_start, hits) VALUES ($1,$2,1)
     ON CONFLICT (bucket, window_start) DO UPDATE SET hits = rate_limits.hits + 1
     RETURNING hits`, [bucket, windowStart]);
  if (rows[0].hits > limit) {
    throw new HttpError(429, 'You have tried that a few too many times. Please wait a little and try again.', 'rate_limited');
  }
  // occasional cleanup
  if (Math.random() < 0.02) await db.query(`DELETE FROM rate_limits WHERE window_start < now() - interval '1 day'`);
}

export function getCookie(req: Request, name: string): string | null {
  const raw = req.headers.get('cookie') || '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

export function cookieHeader(name: string, value: string, maxAgeSeconds: number) {
  const secure = env.siteUrl.startsWith('https://') ? '; Secure' : '';
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`;
}

// ── validation helpers ──────────────────────────────────────────────────────
export const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max + 1) : '');
export const isEmail = (e: string) => e.length <= 150 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
/** Nigerian phone numbers: 080…, +234…, 234… — returns E.164-ish or '' if invalid. */
export function normalisePhone(raw: string): string {
  // Spreadsheets often add a leading apostrophe; UK numbers are often written +44(0)7…
  const d = raw.trim().replace(/^'+/, '').replace(/\(0\)/g, '').replace(/[\s().-]/g, '');
  if (/^\+?234[789][01]\d{8}$/.test(d)) return '+' + d.replace(/^\+/, '');
  if (/^0[789][01]\d{8}$/.test(d)) return '+234' + d.slice(1);
  if (/^[789][01]\d{8}$/.test(d)) return '+234' + d; // Nigerian number typed without the leading 0
  if (/^\+\d{8,15}$/.test(d)) return d; // international WhatsApp numbers
  return '';
}
export const nairaToKobo = (n: number) => Math.round(n * 100);
export const koboToNaira = (k: number) => k / 100;
