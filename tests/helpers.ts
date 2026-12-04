import { vi } from 'vitest';
import { createPgliteDb, setDb, type Db } from '../server/db';
import { signWebhook } from '../server/paystack';

export const ORIGIN = 'http://localhost:5173';

/** Fake Paystack API: records initialised transactions and lets tests decide their outcome. */
export function fakePaystack() {
  const txs = new Map<string, any>();
  const calls: { path: string; body?: any }[] = [];
  let failInitialize = false;
  const fetchMock = vi.fn(async (input: any, init?: any) => {
    const url = new URL(typeof input === 'string' ? input : input.url);
    if (!url.href.startsWith('https://api.paystack.co')) throw new Error('Unexpected fetch ' + url.href);
    const path = url.pathname;
    const body = init?.body ? JSON.parse(init.body) : undefined;
    calls.push({ path, body });
    const ok = (data: any) => new Response(JSON.stringify({ status: true, data }), { status: 200 });
    if (path === '/transaction/initialize') {
      if (failInitialize) return new Response(JSON.stringify({ status: false, message: 'down' }), { status: 500 });
      txs.set(body.reference, { id: txs.size + 1, reference: body.reference, amount: body.amount, currency: 'NGN', status: 'abandoned', customer: { email: body.email }, plan: body.plan ?? null });
      return ok({ authorization_url: 'https://checkout.paystack.com/' + body.reference, reference: body.reference });
    }
    const v = path.match(/^\/transaction\/verify\/(.+)$/);
    if (v) {
      const t = txs.get(decodeURIComponent(v[1]));
      return t ? ok(t) : new Response(JSON.stringify({ status: false, message: 'not found' }), { status: 400 });
    }
    if (path === '/plan') { const code = 'PLN_auto' + (calls.filter(c => c.path === '/plan').length); return ok({ plan_code: code, amount: body.amount, interval: body.interval }); }
    if (path === '/subscription/disable') return ok({});
    if (/\/manage\/link$/.test(path)) return ok({ link: 'https://paystack.com/manage/x' });
    return new Response('{}', { status: 404 });
  });
  return {
    txs, calls, fetchMock,
    set failInitialize(v: boolean) { failInitialize = v; },
    pay(reference: string, patch: Partial<{ status: string; amount: number; currency: string }> = {}) {
      const t = txs.get(reference); Object.assign(t, { status: 'success', paid_at: new Date().toISOString(), ...patch }); return t;
    },
    addTx(t: any) { txs.set(t.reference, t); },
  };
}

export async function freshDb(opts: { launched?: boolean } = {}): Promise<Db> {
  const db = await createPgliteDb(); // in-memory, migrated (including the 003 launch settings)
  setDb(db);
  if (!opts.launched) await preLaunch(db);
  return db;
}

/** Puts a database back to the pre-launch state, so each test opens exactly what it needs. */
export async function preLaunch(db: Db) {
  await db.query(`UPDATE site_settings SET value='"pre_launch"' WHERE key='launch_mode'`);
  await db.query(`UPDATE site_settings SET value='true' WHERE key='waitlist_open'`);
  await db.query(`UPDATE site_settings SET value='false' WHERE key IN ('sales_open','recurring_enabled')`);
  await db.query(`UPDATE collections SET status='coming_soon', stock_limit=0 WHERE number=1`);
  await db.query(`UPDATE delivery_zones SET active=false`);
}

export function baseEnv() {
  process.env.PAYSTACK_SECRET_KEY = 'sk_test_unit';
  process.env.PAYSTACK_WEBHOOK_SECRET = 'whsec_unit';
  process.env.PAYSTACK_API_BASE = 'https://api.paystack.co';
  process.env.PAYMENTS_ENABLED = 'true';
  process.env.PUBLIC_SITE_URL = ORIGIN;
  process.env.ADMIN_EMAILS = 'owner@example.com';
  process.env.DEV_LOGIN_LINKS = 'true';
  delete process.env.RESEND_API_KEY; delete process.env.DATABASE_URL; delete process.env.NETLIFY; delete process.env.CONTEXT;
}

export async function openSales(db: Db, opts: { stock?: number; zones?: string[]; recurring?: boolean } = {}) {
  await db.query(`UPDATE site_settings SET value='"founding"' WHERE key='launch_mode'`);
  await db.query(`UPDATE site_settings SET value='true' WHERE key='sales_open'`);
  await db.query(`UPDATE collections SET status='available', stock_limit=$1 WHERE number=1`, [opts.stock ?? 3]);
  await db.query(`UPDATE delivery_zones SET active=true WHERE name = ANY($1)`, [opts.zones ?? ['Wuse', 'Garki']]);
  if (opts.recurring) {
    await db.query(`UPDATE site_settings SET value='"subscription_club"' WHERE key='launch_mode'`);
    await db.query(`UPDATE site_settings SET value='true' WHERE key='recurring_enabled'`);
    await db.query(`UPDATE site_settings SET value='"PLN_unitplan"' WHERE key='paystack_plan_code'`);
  }
}

export async function call(mod: { default: (r: Request, c?: any) => Promise<Response> }, path: string, init: { method?: string; body?: any; headers?: Record<string, string>; raw?: string } = {}) {
  const req = new Request(ORIGIN + path, {
    method: init.method || (init.body || init.raw ? 'POST' : 'GET'),
    headers: { 'Content-Type': 'application/json', ...(init.headers || {}) },
    body: init.raw ?? (init.body !== undefined ? JSON.stringify(init.body) : undefined),
  });
  const res = await mod.default(req, {});
  const text = await res.text();
  let data: any; try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data, headers: res.headers };
}

export function signed(event: string, data: any, opts: { secret?: string; t?: number } = {}) {
  const raw = JSON.stringify({ event, data });
  return { raw, headers: signWebhook(raw, { webhookSecret: opts.secret ?? 'whsec_unit', t: opts.t }) };
}

export async function zoneId(db: Db, name = 'Wuse') {
  return (await db.query<any>('SELECT id FROM delivery_zones WHERE name=$1', [name])).rows[0].id as number;
}

export const checkoutBody = (zone: number, over: Record<string, any> = {}) => ({
  collectionSlug: 'dear-sister-begin-again', purchaseType: 'one_time', fullName: 'Aisha Bello', email: 'aisha@example.com',
  phone: '0803 123 4567', addressLine: '12 Example Crescent, near the mosque', zoneId: zone, agreeTerms: true, ...over,
});
