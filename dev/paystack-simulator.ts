import type { IncomingMessage, ServerResponse } from 'node:http';
import { signWebhook } from '../server/paystack';

// ─────────────────────────────────────────────────────────────────────────────
// LOCAL PREVIEW ONLY — a stand-in for Paystack so the full checkout journey can be
// clicked through before real Paystack test keys are added. It is only mounted by the
// Vite dev server when PAYSTACK_SIMULATOR=true and is never part of a Netlify build.
// It exercises the SAME server code paths: initialize → hosted page → callback →
// verify API → signed webhook. It cannot move money.
// ─────────────────────────────────────────────────────────────────────────────

interface SimTx { reference: string; amount: number; email: string; callback_url: string; cancel?: string; plan?: string; status: string; id: number; paid_at?: string }
const txs = new Map<string, SimTx>();
let nextId = 5_000_000;

const page = (tx: SimTx) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Paystack simulator</title>
<style>body{font-family:system-ui;background:#0f2b3c;color:#fff;margin:0;min-height:100vh;display:grid;place-items:center;padding:16px}
*{box-sizing:border-box}.c{background:#fff;color:#111;border-radius:14px;max-width:420px;width:100%;padding:24px}.w{background:#fff4d6;border:1px solid #e3b341;color:#6b4e00;padding:10px;border-radius:8px;font-size:13px}
button{display:block;width:100%;margin:8px 0;padding:13px;border-radius:9px;border:0;font-size:15px;cursor:pointer}
.ok{background:#0ba360;color:#fff}.bad{background:#e5484d;color:#fff}.alt{background:#eef1f4}</style></head><body><div class="c">
<div class="w"><b>SIMULATED PAYSTACK — LOCAL PREVIEW ONLY.</b> No real money moves. Real test-mode checkout appears here once your Paystack test key is added.</div>
<p style="margin:16px 0 4px;color:#666">${tx.email}</p><h2 style="margin:0 0 4px">NGN ${(tx.amount / 100).toLocaleString()}</h2>
<p style="color:#666;margin:0 0 16px">${tx.plan ? 'Monthly plan ' + tx.plan : 'One-time payment'} · ref ${tx.reference}</p>
<form method="post"><button class="ok" name="a" value="success">Pay — success</button>
<button class="alt" name="a" value="success_no_redirect">Success, but browser loses connection (webhook only)</button>
<button class="alt" name="a" value="success_no_webhook">Success, webhook delayed (redirect only)</button>
<button class="alt" name="a" value="wrong_amount">Success with WRONG amount (tamper test)</button>
<button class="bad" name="a" value="failed">Card declined</button>
<button class="alt" name="a" value="cancel">Cancel checkout</button></form></div></body></html>`;

function body(req: IncomingMessage): Promise<string> {
  return new Promise(r => { let s = ''; req.on('data', c => (s += c)); req.on('end', () => r(s)); });
}
const send = (res: ServerResponse, status: number, data: any) => { res.statusCode = status; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(data)); };

async function webhook(origin: string, event: string, data: any) {
  const raw = JSON.stringify({ event, data });
  const r = await fetch(origin + '/api/paystack/webhook', { method: 'POST', headers: { 'Content-Type': 'application/json', ...signWebhook(raw, { webhookSecret: 'whsec_local_simulator' }) }, body: raw });
  console.log(`[paystack-sim] webhook ${event} → ${r.status}`);
}
const txData = (t: SimTx) => ({ id: t.id, reference: t.reference, status: t.status, amount: t.amount, currency: 'NGN', channel: 'card', paid_at: t.paid_at ?? null, customer: { email: t.email, customer_code: 'CUS_sim' + t.email.length }, plan: t.plan ?? null });

export function paystackSimulator(origin: string) {
  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (!req.url?.startsWith('/__paystack-sim/')) return next();
    const url = new URL(req.url, origin);
    const p = url.pathname.replace('/__paystack-sim', '');

    if (p === '/api/transaction/initialize' && req.method === 'POST') {
      const b = JSON.parse(await body(req));
      if (txs.has(b.reference)) return send(res, 400, { status: false, message: 'Duplicate Transaction Reference' });
      txs.set(b.reference, { reference: b.reference, amount: Number(b.amount), email: b.email, callback_url: b.callback_url, cancel: b.metadata?.cancel_action, plan: b.plan, status: 'abandoned', id: nextId++ });
      return send(res, 200, { status: true, data: { authorization_url: `${origin}/__paystack-sim/pay/${b.reference}`, reference: b.reference, access_code: 'sim' } });
    }
    const v = p.match(/^\/api\/transaction\/verify\/(.+)$/);
    if (v) {
      const t = txs.get(decodeURIComponent(v[1]));
      return t ? send(res, 200, { status: true, data: txData(t) }) : send(res, 400, { status: false, message: 'Transaction reference not found' });
    }
    if (/^\/api\/subscription\/.+\/manage\/link$/.test(p)) return send(res, 200, { status: true, data: { link: `${origin}/__paystack-sim/manage` } });
    if (p === '/api/plan' && req.method === 'POST') {
      const b = JSON.parse(await body(req) || '{}');
      return send(res, 200, { status: true, message: 'Plan created', data: { plan_code: 'PLN_sim' + Math.random().toString(36).slice(2, 10), name: b.name, amount: b.amount, interval: b.interval, currency: b.currency } });
    }
    if (p === '/api/subscription/disable') return send(res, 200, { status: true, message: 'Subscription disabled successfully' });
    if (p === '/manage') { res.setHeader('Content-Type', 'text/html'); return res.end('<p style="font-family:system-ui;padding:20px">Simulated Paystack subscription management page (local preview).</p>'); }

    const pay = p.match(/^\/pay\/(.+)$/);
    if (pay) {
      const t = txs.get(pay[1]);
      if (!t) { res.statusCode = 404; return res.end('Unknown reference'); }
      if (req.method === 'GET') { res.setHeader('Content-Type', 'text/html'); return res.end(page(t)); }
      const a = new URLSearchParams(await body(req)).get('a');
      const redirect = (to: string) => { res.statusCode = 303; res.setHeader('Location', to); res.end(); };
      if (a === 'cancel') return redirect(t.cancel || origin);
      if (a === 'failed') { t.status = 'failed'; return redirect(t.callback_url); }
      t.status = 'success'; t.paid_at = new Date().toISOString();
      if (a === 'wrong_amount') t.amount = Math.round(t.amount / 10);
      if (a !== 'success_no_webhook') {
        const data = txData(t);
        setTimeout(async () => {
          await webhook(origin, 'charge.success', data);
          if (t.plan) await webhook(origin, 'subscription.create', {
            subscription_code: 'SUB_sim' + t.id, email_token: 'tok' + t.id, status: 'active',
            next_payment_date: new Date(Date.now() + 30 * 86400e3).toISOString(),
            customer: { email: t.email, customer_code: 'CUS_sim' + t.email.length }, plan: { plan_code: t.plan },
          });
        }, 400);
      }
      if (a === 'success_no_redirect') { res.setHeader('Content-Type', 'text/html'); return res.end('<p style="font-family:system-ui;padding:20px">Simulated: payment succeeded but the browser lost connection before returning to Deen Corner Mail. The webhook still confirms the order — check the admin dashboard.</p>'); }
      return redirect(t.callback_url);
    }
    res.statusCode = 404; res.end('not found');
  };
}
