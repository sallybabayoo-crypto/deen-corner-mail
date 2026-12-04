/**
 * Create the ₦15,000 monthly Paystack plan used for Mode 3 (subscription club).
 * Only needed once per Paystack mode (test and live plans are separate).
 *
 *   netlify dev:exec npm run paystack:create-plan
 *
 * Prints a plan code (PLN_…). Paste it into Admin → Website controls → Paystack plan code.
 * You can equally create the plan in the Paystack dashboard (Products → Plans):
 * Monthly, ₦15,000, NGN.
 */
import { env, paystackKeyMode } from '../server/env.ts';
import { paystack } from '../server/paystack.ts';

const mode = paystackKeyMode();
if (mode === 'missing') { console.error('PAYSTACK_SECRET_KEY is not set.'); process.exit(1); }
if (mode === 'live' && !env.allowLiveKeys) {
  console.error('That is a LIVE key and ALLOW_LIVE_PAYSTACK_KEYS is not "true". Use your test key first.');
  process.exit(1);
}

const existing = await paystack<{ data: any[] }>('/plan?perPage=100');
const match = existing.data.find(p => p.amount === 1500000 && p.interval === 'monthly' && p.currency === 'NGN' && !p.is_deleted && !p.is_archived);
if (match) {
  console.log(`A matching plan already exists (${mode} mode): ${match.name} → ${match.plan_code}`);
  process.exit(0);
}
const r = await paystack<{ data: { plan_code: string; name: string } }>('/plan', {
  method: 'POST',
  body: { name: 'Deen Corner Mail — Monthly', interval: 'monthly', amount: 1500000, currency: 'NGN', description: 'One Deen Corner Mail edition each month, delivered in Abuja.', send_invoices: true, send_sms: false },
});
console.log(`Created (${mode} mode): ${r.data.name} → ${r.data.plan_code}`);
console.log('Paste this code into Admin → Website controls → Paystack plan code.');
process.exit(0);
