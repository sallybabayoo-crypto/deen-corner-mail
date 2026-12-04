import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Db } from '../server/db';
import * as publicFn from '../netlify/functions/public.mts';
import * as waitlistFn from '../netlify/functions/waitlist.mts';
import * as checkoutFn from '../netlify/functions/checkout.mts';
import * as orderFn from '../netlify/functions/order.mts';
import * as webhookFn from '../netlify/functions/paystack-webhook.mts';
import * as authFn from '../netlify/functions/auth.mts';
import * as accountFn from '../netlify/functions/account.mts';
import * as adminFn from '../netlify/functions/admin.mts';
import { verifyWebhookSignature } from '../server/paystack';
import { importWaitlistCsv } from '../server/waitlist-import';
import { baseEnv, call, checkoutBody, fakePaystack, freshDb, openSales, signed, zoneId } from './helpers';

let db: Db; let ps: ReturnType<typeof fakePaystack>;
beforeEach(async () => {
  baseEnv();
  db = await freshDb();
  ps = fakePaystack();
  vi.stubGlobal('fetch', ps.fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const status = async (ref: string) => (await db.query<any>('SELECT status FROM orders WHERE reference=$1', [ref])).rows[0]?.status;
const tokenOf = (url: string) => new URL(url).searchParams.get('t')!;

async function checkout(over: Record<string, any> = {}) {
  return call(checkoutFn, '/api/checkout', { body: checkoutBody(await zoneId(db), over) });
}

describe('official launch defaults (migration 003)', () => {
  it('a new database opens ordering: monthly club + one-time, waitlist closed, Collection 001 available', async () => {
    db = await freshDb({ launched: true });
    const r = await call(publicFn, '/api/config');
    expect(r.data).toMatchObject({ launchMode: 'subscription_club', waitlistOpen: false, salesOpen: true, recurringOpen: true });
    const c = await call(publicFn, '/api/collections/dear-sister-begin-again');
    expect(c.data.collection.availability).toBe('available');
    expect((await db.query<any>('SELECT stock_limit FROM collections WHERE number=1')).rows[0].stock_limit).toBe(25);
    const cols = (await db.query<any>('SELECT number, colour_name, colour_hex, contents FROM collections WHERE number IN (1,4) ORDER BY number')).rows;
    expect(cols[0]).toMatchObject({ colour_name: 'Butter yellow', colour_hex: '#F1E2B0' }); // edition 1 is yellow, not blush
    expect(JSON.stringify(cols[0].contents)).not.toMatch(/blush/i);
    expect(cols[0].contents.map((x: any) => x.name)).toEqual(['The Heart Letter', "Qur'anic Reminder Card", 'A few surprise goodies']);
    expect(cols[1]).toMatchObject({ colour_name: '', colour_hex: '#E8DFD6' }); // future colours not decided yet
    const pub = (await call(publicFn, '/api/collections')).data.collections;
    expect(pub.find((c: any) => c.number === 2)).toMatchObject({ colourName: '', colourHex: '#C7D3BF' }); // a palette colour, not a promise
    await db.query(`UPDATE collections SET colour_name='Lavender', colour_hex='#D5CBE3' WHERE number=2`);
    const pub2 = (await call(publicFn, '/api/collections')).data.collections;
    expect(pub2.find((c: any) => c.number === 2)).toMatchObject({ colourName: '', colourHex: '#C7D3BF' }); // still secret until its theme is set
    expect((await db.query<any>('SELECT count(*)::int AS n FROM delivery_zones WHERE NOT active')).rows[0].n).toBe(0);
  });
  it('a monthly-club checkout creates the Paystack plan once, then reuses it', async () => {
    db = await freshDb({ launched: true });
    const a = await checkout({ purchaseType: 'subscription', agreeRecurring: true });
    expect(a.status).toBe(200);
    const b = await checkout({ purchaseType: 'subscription', agreeRecurring: true, email: 'other@example.com' });
    expect(b.status).toBe(200);
    const plans = ps.calls.filter(c => c.path === '/plan');
    expect(plans).toHaveLength(1);
    expect(plans[0].body).toMatchObject({ interval: 'monthly', amount: 1_500_000, currency: 'NGN' });
    const inits = ps.calls.filter(c => c.path === '/transaction/initialize');
    expect(inits.map(c => c.body.plan)).toEqual(['PLN_auto1', 'PLN_auto1']);
    expect((await db.query<any>('SELECT plan_code FROM subscriptions')).rows.map(r => r.plan_code)).toEqual(['PLN_auto1', 'PLN_auto1']);
  });
  it('still refuses checkout when PAYMENTS_ENABLED is not set in Netlify', async () => {
    db = await freshDb({ launched: true });
    process.env.PAYMENTS_ENABLED = 'false';
    expect((await checkout()).status).toBe(403);
  });
});

describe('public config & launch modes', () => {
  it('starts in pre-launch: waitlist open, sales closed', async () => {
    const r = await call(publicFn, '/api/config');
    expect(r.data).toMatchObject({ launchMode: 'pre_launch', waitlistOpen: true, salesOpen: false, recurringOpen: false });
  });
  it('refuses checkout in pre-launch', async () => {
    const r = await checkout();
    expect(r.status).toBe(403);
    expect(r.data.code).toBe('sales_closed');
  });
  it('refuses checkout without the PAYMENTS_ENABLED deploy switch even if admin opened sales', async () => {
    await openSales(db);
    process.env.PAYMENTS_ENABLED = 'false';
    expect((await checkout()).status).toBe(403);
  });
  it('refuses LIVE Paystack keys unless explicitly allowed', async () => {
    await openSales(db);
    process.env.PAYSTACK_SECRET_KEY = 'sk_live_xxx';
    expect((await checkout()).status).toBe(403);
    expect((await call(publicFn, '/api/config')).data.salesOpen).toBe(false);
  });
  it('never exposes stock numbers publicly', async () => {
    await openSales(db, { stock: 25 });
    const r = await call(publicFn, '/api/collections/dear-sister-begin-again');
    expect(JSON.stringify(r.data)).not.toMatch(/stock_limit|25/);
    expect(r.data.collection.availability).toBe('available');
  });
});

describe('waitlist', () => {
  const body = { name: 'Maryam', email: 'Maryam@Example.com', whatsapp: '0803 111 2222', consent: true };
  it('accepts a valid signup and stores it once', async () => {
    const r = await call(waitlistFn, '/api/waitlist', { body });
    expect(r.status).toBe(201);
    expect(r.data.status).toBe('joined');
    const rows = (await db.query<any>('SELECT * FROM waitlist')).rows;
    expect(rows).toHaveLength(1);
    expect(rows[0].email).toBe('maryam@example.com');
    expect(rows[0].whatsapp).toBe('+2348031112222');
  });
  it('acknowledges a duplicate (any case) without creating a second row', async () => {
    await call(waitlistFn, '/api/waitlist', { body });
    const r = await call(waitlistFn, '/api/waitlist', { body: { ...body, email: 'MARYAM@example.com' } });
    expect(r.status).toBe(200);
    expect(r.data.status).toBe('already_joined');
    expect((await db.query('SELECT * FROM waitlist')).rows).toHaveLength(1);
  });
  it('rejects invalid email / incomplete info with field errors', async () => {
    const r = await call(waitlistFn, '/api/waitlist', { body: { name: '', email: 'nope', whatsapp: '12', consent: false } });
    expect(r.status).toBe(400);
    expect(Object.keys(r.data.fields).sort()).toEqual(['consent', 'email', 'name', 'whatsapp']);
    expect((await db.query('SELECT * FROM waitlist')).rows).toHaveLength(0);
  });
  it('silently drops honeypot bot submissions', async () => {
    const r = await call(waitlistFn, '/api/waitlist', { body: { ...body, company: 'spam inc' } });
    expect(r.status).toBe(200);
    expect((await db.query('SELECT * FROM waitlist')).rows).toHaveLength(0);
  });
  it('respects the waitlist on/off switch', async () => {
    await db.query(`UPDATE site_settings SET value='false' WHERE key='waitlist_open'`);
    expect((await call(waitlistFn, '/api/waitlist', { body })).status).toBe(403);
  });
  it('rate-limits repeated attempts', async () => {
    let last = 0;
    for (let i = 0; i < 10; i++) last = (await call(waitlistFn, '/api/waitlist', { body: { ...body, email: `x${i}@example.com` } })).status;
    expect(last).toBe(429);
  });
  it('imports a Netlify Forms CSV export with deduplication, never overwriting', async () => {
    await call(waitlistFn, '/api/waitlist', { body });
    const csv = 'name,email,whatsapp,consent,created_at,id\nMaryam,maryam@example.com,08031112222,yes,2026-11-01T10:00:00Z,a1\nKhadija,khadija@example.com,08099998888,yes,2026-11-02T10:00:00Z,a2\nKhadija again,KHADIJA@example.com,,yes,2026-11-03,a3\nBad,not-an-email,,yes,,a4\n';
    const dry = await importWaitlistCsv(db, csv, { dryRun: true });
    expect(dry).toMatchObject({ inserted: 1, duplicates: 2, invalid: 1 });
    expect((await db.query('SELECT * FROM waitlist')).rows).toHaveLength(1);
    const r = await importWaitlistCsv(db, csv);
    expect(r).toMatchObject({ inserted: 1, duplicates: 2, invalid: 1 });
    const again = await importWaitlistCsv(db, csv);
    expect(again.inserted).toBe(0);
    const rows = (await db.query<any>('SELECT * FROM waitlist ORDER BY email')).rows;
    expect(rows.map(r => r.email)).toEqual(['khadija@example.com', 'maryam@example.com']);
    expect(rows.find(r => r.email === 'maryam@example.com').source).toBe('website'); // original kept
  });
  it('imports the real Netlify export layout: keeps original sign-up dates (earliest wins) and cleans phone numbers', async () => {
    const csv = [
      '"Form","name","email","whatsapp","consent","ip","user_agent","referrer","Sent"',
      `"founding-waitlist","Amina","amina@example.com","0803 111 2222","yes","1.1.1.1","UA","","2026-11-27T10:00:00.000Z"`,
      `"founding-waitlist","Amina","amina@example.com","08031112222","yes","1.1.1.1","UA","","2026-11-25T09:00:00.000Z"`,
      `"founding-waitlist","Bisola","bisola@example.com","'+234 907 000 1111","yes","1.1.1.1","UA","","2026-11-26T09:00:00.000Z"`,
      `"founding-waitlist","Chioma","chioma@example.com","8115550000","yes","1.1.1.1","UA","","2026-11-26T10:00:00.000Z"`,
      `"founding-waitlist","Dana","dana@example.com","'+44(0)7510000000","yes","1.1.1.1","UA","","2026-11-26T11:00:00.000Z"`,
    ].join('\n');
    expect(await importWaitlistCsv(db, csv)).toMatchObject({ inserted: 4, duplicates: 1, invalid: 0 });
    const rows = (await db.query<any>('SELECT email, whatsapp, joined_at, consent FROM waitlist ORDER BY email')).rows;
    const by = Object.fromEntries(rows.map(r => [r.email, r]));
    expect(new Date(by['amina@example.com'].joined_at).toISOString()).toBe('2026-11-25T09:00:00.000Z');
    expect(by['amina@example.com'].whatsapp).toBe('+2348031112222');
    expect(by['bisola@example.com'].whatsapp).toBe('+2349070001111');
    expect(by['chioma@example.com'].whatsapp).toBe('+2348115550000');
    expect(by['dana@example.com'].whatsapp).toBe('+447510000000');
    expect(rows.every(r => r.consent === true)).toBe(true);
  });
});

describe('checkout & payment verification', () => {
  beforeEach(async () => openSales(db, { stock: 2 }));

  it('uses the server price (₦15,000 = 1,500,000 kobo), ignoring any amount sent by the browser', async () => {
    const r = await checkout({ amount: 100, priceKobo: 100 });
    expect(r.status).toBe(200);
    const init = ps.calls.find(c => c.path === '/transaction/initialize')!;
    expect(init.body.amount).toBe(1_500_000);
    expect(init.body.currency).toBe('NGN');
    expect(init.body.plan).toBeUndefined();
    expect(await status(r.data.reference)).toBe('pending_payment');
  });
  it('rejects unsupported delivery areas before any payment', async () => {
    const lugbe = await zoneId(db, 'Lugbe'); // seeded inactive
    const r = await call(checkoutFn, '/api/checkout', { body: checkoutBody(lugbe) });
    expect(r.status).toBe(422);
    expect(r.data.code).toBe('zone_unsupported');
    expect(ps.calls).toHaveLength(0);
  });
  it('validates required fields', async () => {
    const r = await checkout({ email: 'x', phone: '1', addressLine: 'short', agreeTerms: false });
    expect(r.status).toBe(400);
    expect(Object.keys(r.data.fields).sort()).toEqual(['addressLine', 'agreeTerms', 'email', 'phone']);
  });
  it('successful payment: verified via API, marked paid once, confirmation email logged', async () => {
    const r = await checkout();
    ps.pay(r.data.reference);
    const o = await call(orderFn, `/api/orders/${r.data.reference}?t=${tokenOf(ps.calls[0].body.callback_url)}`);
    expect(o.status).toBe(200);
    expect(o.data.order.status).toBe('paid');
    expect(o.data.order.orderNumber).toMatch(/^DCM-\d+$/);
    expect((await db.query('SELECT * FROM payments')).rows).toHaveLength(1);
    const emails = (await db.query<any>(`SELECT * FROM email_log WHERE template='order_confirmed'`)).rows;
    expect(emails).toHaveLength(1);
    expect(emails[0].status).toBe('not_sent_no_provider'); // honest: no provider configured
    expect(o.data.order.confirmationEmailSent).toBe(false); // so the order page won't claim an email was sent
  });
  it('order status page requires the private token', async () => {
    const r = await checkout();
    expect((await call(orderFn, `/api/orders/${r.data.reference}`)).status).toBe(404);
    expect((await call(orderFn, `/api/orders/${r.data.reference}?t=wrong`)).status).toBe(404);
  });
  it('pending payment stays pending (no false success)', async () => {
    const r = await checkout();
    const o = await call(orderFn, `/api/orders/${r.data.reference}?t=${tokenOf(ps.calls[0].body.callback_url)}`);
    expect(o.data.order.status).toBe('pending_payment');
    expect(o.data.verification).toBe('pending');
  });
  it('failed payment marks the order failed and releases stock', async () => {
    const r = await checkout();
    ps.txs.get(r.data.reference).status = 'failed';
    await call(orderFn, `/api/orders/${r.data.reference}?t=${tokenOf(ps.calls[0].body.callback_url)}`);
    expect(await status(r.data.reference)).toBe('payment_failed');
  });
  it('wrong amount is never marked paid — goes to needs_review', async () => {
    const r = await checkout();
    ps.pay(r.data.reference, { amount: 150_000 });
    await call(orderFn, `/api/orders/${r.data.reference}?t=${tokenOf(ps.calls[0].body.callback_url)}`);
    expect(await status(r.data.reference)).toBe('needs_review');
  });
  it('wrong currency is never marked paid', async () => {
    const r = await checkout();
    ps.pay(r.data.reference, { currency: 'USD' });
    await call(orderFn, `/api/orders/${r.data.reference}?t=${tokenOf(ps.calls[0].body.callback_url)}`);
    expect(await status(r.data.reference)).toBe('needs_review');
  });
  it('duplicate checkout attempt reuses the same pending order and payment page', async () => {
    const a = await checkout();
    const b = await checkout();
    expect(b.data.reused).toBe(true);
    expect(b.data.reference).toBe(a.data.reference);
    expect(ps.calls.filter(c => c.path === '/transaction/initialize')).toHaveLength(1);
    expect((await db.query('SELECT * FROM orders')).rows).toHaveLength(1);
  });
  it('prevents overselling: reservations count against stock', async () => {
    expect((await checkout({ email: 'a@example.com' })).status).toBe(200);
    expect((await checkout({ email: 'b@example.com' })).status).toBe(200);
    const c = await checkout({ email: 'c@example.com' });
    expect(c.status).toBe(409);
    expect(c.data.code).toBe('all_reserved');
    expect((await call(publicFn, '/api/collections/dear-sister-begin-again')).data.collection.availability).toBe('all_reserved');
  });
  it('concurrent checkouts for the last package cannot both reserve it', async () => {
    await db.query('UPDATE collections SET stock_limit=1 WHERE number=1');
    const zone = await zoneId(db);
    const results = await Promise.all(['p@example.com', 'q@example.com', 'r@example.com'].map(email =>
      call(checkoutFn, '/api/checkout', { body: checkoutBody(zone, { email }) })));
    expect(results.filter(r => r.status === 200)).toHaveLength(1);
  });
  it('expired reservations release stock; a late payment with no stock goes to needs_review', async () => {
    await db.query('UPDATE collections SET stock_limit=1 WHERE number=1');
    const a = await checkout({ email: 'a@example.com' });
    await db.query(`UPDATE orders SET reservation_expires_at = now() - interval '1 minute' WHERE reference=$1`, [a.data.reference]);
    const b = await checkout({ email: 'b@example.com' });
    expect(b.status).toBe(200);
    expect(await status(a.data.reference)).toBe('expired');
    ps.pay(b.data.reference); ps.pay(a.data.reference);
    await call(orderFn, `/api/orders/${b.data.reference}?t=${tokenOf(ps.calls[1].body.callback_url)}`);
    await call(orderFn, `/api/orders/${a.data.reference}?t=${tokenOf(ps.calls[0].body.callback_url)}`);
    expect(await status(b.data.reference)).toBe('paid');
    expect(await status(a.data.reference)).toBe('needs_review'); // paid late, no stock: flagged for refund/next edition
  });
  it('late payment when stock is still free is accepted', async () => {
    const a = await checkout();
    await db.query(`UPDATE orders SET reservation_expires_at = now() - interval '1 minute' WHERE reference=$1`, [a.data.reference]);
    ps.pay(a.data.reference);
    await call(orderFn, `/api/orders/${a.data.reference}?t=${tokenOf(ps.calls[0].body.callback_url)}`);
    expect(await status(a.data.reference)).toBe('paid');
  });
  it('out-of-stock: sold out when all packages are paid', async () => {
    await db.query('UPDATE collections SET stock_limit=1 WHERE number=1');
    const a = await checkout({ email: 'a@example.com' });
    ps.pay(a.data.reference);
    await call(orderFn, `/api/orders/${a.data.reference}?t=${tokenOf(ps.calls[0].body.callback_url)}`);
    const b = await checkout({ email: 'b@example.com' });
    expect(b.status).toBe(409);
    expect(b.data.code).toBe('sold_out');
  });
  it('Paystack outage releases the reservation and says no payment was taken', async () => {
    ps.failInitialize = true;
    const r = await checkout();
    expect(r.status).toBe(503);
    expect(r.data.error).toMatch(/No payment was taken/);
    expect((await db.query<any>('SELECT status FROM orders')).rows[0].status).toBe('payment_failed');
  });
  it('warns before a second order of the same edition by the same email', async () => {
    const a = await checkout();
    ps.pay(a.data.reference);
    await call(orderFn, `/api/orders/${a.data.reference}?t=${tokenOf(ps.calls[0].body.callback_url)}`);
    const b = await checkout();
    expect(b.status).toBe(409);
    expect(b.data.code).toBe('already_ordered');
    expect((await checkout({ allowAnother: true })).status).toBe(200);
  });
});

describe('webhooks', () => {
  beforeEach(async () => openSales(db, { stock: 5 }));

  it('rejects bad / stale / missing signatures', async () => {
    const good = signed('charge.success', { reference: 'X' });
    expect((await call(webhookFn, '/api/paystack/webhook', { raw: good.raw, headers: { 'paystack-signature': good.headers['paystack-signature']!.replace(/.$/, c => (c === '0' ? '1' : '0')) } })).status).toBe(401);
    const stale = signed('charge.success', { reference: 'X' }, { t: Math.floor(Date.now() / 1000) - 1000 });
    expect((await call(webhookFn, '/api/paystack/webhook', { raw: stale.raw, headers: stale.headers })).status).toBe(401);
    expect((await call(webhookFn, '/api/paystack/webhook', { raw: good.raw })).status).toBe(401);
    expect((await db.query('SELECT * FROM webhook_events')).rows).toHaveLength(0);
  });
  it('accepts any matching v1 during secret rotation', () => {
    const raw = Buffer.from('{"event":"x"}');
    const a = signed('x', {}, { secret: 'whsec_old' });
    const t = a.headers['paystack-signature']!.match(/t=(\d+)/)![1];
    const header = `t=${t},v1=whk_new:${'a'.repeat(128)},v1=whk_old:${a.headers['paystack-signature']!.split(':')[1]}`;
    expect(verifyWebhookSignature(Buffer.from(a.raw), new Headers({ 'paystack-signature': header }), { webhookSecret: 'whsec_old' }).ok).toBe(true);
    expect(verifyWebhookSignature(raw, new Headers({ 'paystack-signature': header }), { webhookSecret: 'whsec_other' }).ok).toBe(false);
  });
  it('supports the legacy x-paystack-signature when no signing secret is set', async () => {
    delete process.env.PAYSTACK_WEBHOOK_SECRET;
    const { createHmac } = await import('node:crypto');
    const raw = JSON.stringify({ event: 'ping', data: {} });
    const sig = createHmac('sha512', 'sk_test_unit').update(raw).digest('hex');
    expect((await call(webhookFn, '/api/paystack/webhook', { raw, headers: { 'x-paystack-signature': sig } })).status).toBe(200);
  });
  it('charge.success confirms the order even if the browser never returned (interrupted redirect)', async () => {
    const r = await checkout();
    const tx = ps.pay(r.data.reference);
    const w = signed('charge.success', tx);
    const res = await call(webhookFn, '/api/paystack/webhook', { raw: w.raw, headers: w.headers });
    expect(res.status).toBe(200);
    expect(await status(r.data.reference)).toBe('paid');
  });
  it('does not trust webhook payload: re-verifies with Paystack', async () => {
    const r = await checkout();
    const w = signed('charge.success', { reference: r.data.reference, status: 'success', amount: 1_500_000, currency: 'NGN' });
    await call(webhookFn, '/api/paystack/webhook', { raw: w.raw, headers: w.headers });
    expect(await status(r.data.reference)).toBe('pending_payment'); // Paystack says it's not paid
  });
  it('duplicate webhook deliveries are processed once', async () => {
    const r = await checkout();
    const w = signed('charge.success', ps.pay(r.data.reference));
    const a = await call(webhookFn, '/api/paystack/webhook', { raw: w.raw, headers: w.headers });
    const b = await call(webhookFn, '/api/paystack/webhook', { raw: w.raw, headers: w.headers });
    expect(a.status).toBe(200); expect(b.data.duplicate).toBe(true);
    expect((await db.query('SELECT * FROM payments')).rows).toHaveLength(1);
    expect((await db.query(`SELECT * FROM email_log WHERE template='order_confirmed'`)).rows).toHaveLength(1);
    const events = (await db.query<any>(`SELECT * FROM order_events WHERE to_status='paid'`)).rows;
    expect(events).toHaveLength(1);
  });
  it('delayed webhook after the redirect already confirmed is harmless', async () => {
    const r = await checkout();
    const tx = ps.pay(r.data.reference);
    await call(orderFn, `/api/orders/${r.data.reference}?t=${tokenOf(ps.calls[0].body.callback_url)}`);
    const w = signed('charge.success', tx);
    const res = await call(webhookFn, '/api/paystack/webhook', { raw: w.raw, headers: w.headers });
    expect(res.status).toBe(200);
    expect((await db.query('SELECT * FROM payments')).rows).toHaveLength(1);
  });
  it('temporary processing errors return 500 (Paystack retries) and recover on retry', async () => {
    const r = await checkout();
    const tx = ps.pay(r.data.reference);
    const w = signed('charge.success', tx);
    const orig = ps.fetchMock.getMockImplementation()!;
    ps.fetchMock.mockImplementationOnce(async () => { throw new Error('network blip'); });
    const first = await call(webhookFn, '/api/paystack/webhook', { raw: w.raw, headers: w.headers });
    expect(first.status).toBe(500);
    expect((await db.query<any>('SELECT status FROM webhook_events')).rows[0].status).toBe('failed');
    ps.fetchMock.mockImplementation(orig);
    const again = signed('charge.success', tx); // Paystack re-signs retries with a new t, same body
    expect((await call(webhookFn, '/api/paystack/webhook', { raw: again.raw, headers: again.headers })).status).toBe(200);
    expect(await status(r.data.reference)).toBe('paid');
  });
  it('unknown events are stored and ignored', async () => {
    const w = signed('transfer.success', { id: 1 });
    const r = await call(webhookFn, '/api/paystack/webhook', { raw: w.raw, headers: w.headers });
    expect(r.status).toBe(200);
    expect((await db.query<any>('SELECT status FROM webhook_events')).rows[0].status).toBe('ignored');
  });
});

describe('recurring subscriptions', () => {
  it('is refused unless the subscription club is switched on', async () => {
    await openSales(db);
    const r = await checkout({ purchaseType: 'subscription', agreeRecurring: true });
    expect(r.status).toBe(403);
    expect(r.data.code).toBe('recurring_closed');
  });
  it('requires explicit recurring consent', async () => {
    await openSales(db, { recurring: true });
    const r = await checkout({ purchaseType: 'subscription' });
    expect(r.status).toBe(400);
    expect(r.data.fields.agreeRecurring).toBeTruthy();
  });
  it('full lifecycle: create → renewal → failed renewal → cancellation, all idempotent', async () => {
    await openSales(db, { recurring: true, stock: 10 });
    const r = await checkout({ purchaseType: 'subscription', agreeRecurring: true });
    expect(r.status).toBe(200);
    expect(ps.calls[0].body.plan).toBe('PLN_unitplan');
    const tx = ps.pay(r.data.reference, {}); tx.plan = 'PLN_unitplan';
    const hook = async (event: string, data: any) => { const w = signed(event, data); return call(webhookFn, '/api/paystack/webhook', { raw: w.raw, headers: w.headers }); };
    expect((await hook('charge.success', tx)).status).toBe(200);
    expect((await hook('subscription.create', { subscription_code: 'SUB_1', email_token: 'tok', customer: { email: 'aisha@example.com', customer_code: 'CUS_1' }, plan: { plan_code: 'PLN_unitplan' }, next_payment_date: '2027-02-03T00:00:00Z' })).status).toBe(200);
    let sub = (await db.query<any>('SELECT * FROM subscriptions')).rows[0];
    expect(sub).toMatchObject({ status: 'active', paystack_subscription_code: 'SUB_1' });

    // renewal
    ps.addTx({ id: 99, reference: 'RENEW1', status: 'success', amount: 1_500_000, currency: 'NGN', paid_at: new Date().toISOString() });
    const inv = { paid: true, status: 'success', invoice_code: 'INV_1', subscription: { subscription_code: 'SUB_1', next_payment_date: '2027-03-03T00:00:00Z' }, transaction: { reference: 'RENEW1', status: 'success', amount: 1_500_000, currency: 'NGN' } };
    expect((await hook('invoice.update', inv)).status).toBe(200);
    expect((await hook('invoice.update', inv)).data.duplicate).toBe(true);
    const renewals = (await db.query<any>(`SELECT * FROM orders WHERE purchase_type='renewal'`)).rows;
    expect(renewals).toHaveLength(1);
    expect(renewals[0].status).toBe('paid');
    expect(renewals[0].ship_zone).toBe('Wuse');

    // failed renewal
    expect((await hook('invoice.payment_failed', { invoice_code: 'INV_2', subscription: { subscription_code: 'SUB_1' } })).status).toBe(200);
    sub = (await db.query<any>('SELECT * FROM subscriptions')).rows[0];
    expect(sub.status).toBe('attention');
    expect((await db.query(`SELECT * FROM email_log WHERE template='renewal_failed'`)).rows).toHaveLength(1);

    // cancellation from the customer account
    const link = await call(authFn, '/api/auth/request', { body: { email: 'aisha@example.com', purpose: 'account' } });
    const token = new URL(link.data.devLink).searchParams.get('token');
    const v = await call(authFn, '/api/auth/verify', { body: { token } });
    const cookie = v.headers.get('set-cookie')!.split(';')[0];
    const acc = await call(accountFn, '/api/account', { headers: { cookie } });
    expect(acc.data.orders).toHaveLength(2);
    const cancel = await call(accountFn, `/api/account/subscriptions/${sub.id}/cancel`, { method: 'POST', body: {}, headers: { cookie } });
    expect(cancel.status).toBe(200);
    expect(ps.calls.find(c => c.path === '/subscription/disable')!.body).toEqual({ code: 'SUB_1', token: 'tok' });
    expect((await hook('subscription.disable', { subscription_code: 'SUB_1', status: 'cancelled' })).status).toBe(200);
    expect((await db.query<any>('SELECT status FROM subscriptions')).rows[0].status).toBe('cancelled');
  });
});

describe('auth & admin', () => {
  async function adminCookie(email = 'owner@example.com') {
    const r = await call(authFn, '/api/auth/request', { body: { email, purpose: 'admin' } });
    if (!r.data.devLink) return null;
    const v = await call(authFn, '/api/auth/verify', { body: { token: new URL(r.data.devLink).searchParams.get('token') } });
    return v.headers.get('set-cookie')!.split(';')[0];
  }
  it('admin API requires sign-in', async () => {
    expect((await call(adminFn, '/api/admin/overview')).status).toBe(401);
  });
  it('non-admin emails get no admin link (and the response does not reveal that)', async () => {
    const r = await call(authFn, '/api/auth/request', { body: { email: 'random@example.com', purpose: 'admin' } });
    expect(r.status).toBe(200);
    expect(r.data).toEqual({ sent: true });
  });
  it('a customer session cannot reach the admin API', async () => {
    const r = await call(authFn, '/api/auth/request', { body: { email: 'owner@example.com', purpose: 'account' } });
    const v = await call(authFn, '/api/auth/verify', { body: { token: new URL(r.data.devLink).searchParams.get('token') } });
    expect((await call(adminFn, '/api/admin/overview', { headers: { cookie: v.headers.get('set-cookie')!.split(';')[0] } })).status).toBe(401);
  });
  it('sign-in links are single use', async () => {
    const r = await call(authFn, '/api/auth/request', { body: { email: 'owner@example.com', purpose: 'admin' } });
    const token = new URL(r.data.devLink).searchParams.get('token');
    expect((await call(authFn, '/api/auth/verify', { body: { token } })).status).toBe(200);
    expect((await call(authFn, '/api/auth/verify', { body: { token } })).status).toBe(400);
  });
  it('dev sign-in links are never returned on Netlify', async () => {
    process.env.NETLIFY = 'true';
    const r = await call(authFn, '/api/auth/request', { body: { email: 'owner@example.com', purpose: 'admin' } });
    expect(r.data.devLink).toBeUndefined();
  });
  it('blocks cross-site POSTs', async () => {
    const cookie = await adminCookie();
    const r = await call(adminFn, '/api/admin/settings', { method: 'PUT', body: { sales_open: true }, headers: { cookie: cookie!, origin: 'https://evil.example' } });
    expect(r.status).toBe(403);
  });
  it('overview figures come from real data; fulfilment flow with audit trail; staff limits', async () => {
    const cookie = (await adminCookie())!;
    let ov = await call(adminFn, '/api/admin/overview', { headers: { cookie } });
    expect(ov.data).toMatchObject({ customers: 0, paidOrders: 0, revenueKobo: 0, waitlist: 0 });

    await openSales(db, { stock: 4 });
    const r = await checkout();
    ps.pay(r.data.reference);
    await call(orderFn, `/api/orders/${r.data.reference}?t=${tokenOf(ps.calls[0].body.callback_url)}`);
    ov = await call(adminFn, '/api/admin/overview', { headers: { cookie } });
    expect(ov.data).toMatchObject({ customers: 1, paidOrders: 1, revenueKobo: 1_500_000, upcomingDispatches: 1 });
    expect(ov.data.featured.stock.available).toBe(3);

    const list = await call(adminFn, '/api/admin/orders?status=to_fulfil', { headers: { cookie } });
    const id = list.data.orders[0].id;
    for (const s of ['preparing', 'packed', 'ready_for_dispatch', 'dispatched', 'delivered']) {
      const u = await call(adminFn, `/api/admin/orders/${id}/status`, { body: { status: s }, headers: { cookie } });
      expect(u.status).toBe(200);
    }
    const bad = await call(adminFn, `/api/admin/orders/${id}/status`, { body: { status: 'pending_payment' }, headers: { cookie } });
    expect(bad.status).toBe(409);
    const detail = await call(adminFn, `/api/admin/orders/${id}`, { headers: { cookie } });
    expect(detail.data.events.map((e: any) => e.to_status)).toEqual(['pending_payment', 'paid', 'preparing', 'packed', 'ready_for_dispatch', 'dispatched', 'delivered']);
    expect(detail.data.order.access_token_hash).toBeUndefined();
    expect((await db.query(`SELECT * FROM email_log WHERE template IN ('order_preparing','order_dispatched','order_delivered')`)).rows).toHaveLength(3);

    const inv = await call(adminFn, '/api/admin/inventory', { headers: { cookie } });
    expect(inv.data.inventory[0]).toMatchObject({ stock_limit: 4, paid: 1, packed: 1, dispatched: 1, delivered: 1, available: 3 });

    // cannot reduce stock below paid count
    const col = (await db.query<any>('SELECT id FROM collections WHERE number=1')).rows[0];
    expect((await call(adminFn, `/api/admin/collections/${col.id}`, { method: 'PUT', body: { stock_limit: 0 }, headers: { cookie } })).status).toBe(409);

    // CSV export
    const csv = await call(adminFn, '/api/admin/export/customers', { headers: { cookie } });
    expect(csv.data).toContain('aisha@example.com');

    // staff cannot change settings
    await db.query(`INSERT INTO admin_users(email, role) VALUES ('staff@example.com','staff')`);
    const staff = (await adminCookie('staff@example.com'))!;
    expect((await call(adminFn, '/api/admin/settings', { method: 'PUT', body: { sales_open: false }, headers: { cookie: staff } })).status).toBe(403);
    expect((await call(adminFn, '/api/admin/orders', { headers: { cookie: staff } })).status).toBe(200);
  });
  it('settings are validated', async () => {
    const cookie = (await adminCookie())!;
    expect((await call(adminFn, '/api/admin/settings', { method: 'PUT', body: { launch_mode: 'yolo' }, headers: { cookie } })).status).toBe(400);
    expect((await call(adminFn, '/api/admin/settings', { method: 'PUT', body: { launch_mode: 'founding', sales_open: true }, headers: { cookie } })).status).toBe(200);
  });
});
