import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { api, ApiError, naira, pad3 } from '../lib/api';
import type { Collection } from '../lib/types';
import { useMeta, useSite } from '../lib/site';
import { Envelope, WaxSeal } from '../components/Envelope';
import { ErrorBox } from './Collections';
import { Field } from '../components/Field';

interface Zone { id: number; name: string; deliveryIncluded: boolean; extraFeeKobo: number }
type Form = { fullName: string; email: string; phone: string; addressLine: string; zoneId: string; instructions: string; purchaseType: 'one_time' | 'subscription'; agreeTerms: boolean; agreeRecurring: boolean; marketingConsent: boolean };
const EMPTY: Form = { fullName: '', email: '', phone: '', addressLine: '', zoneId: '', instructions: '', purchaseType: 'subscription', agreeTerms: false, agreeRecurring: false, marketingConsent: false };
const OUTSIDE = 'outside';

function nextBillingDate() {
  const d = new Date(); const day = Math.min(d.getDate(), 28);
  return new Date(d.getFullYear(), d.getMonth() + 1, day).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function Checkout() {
  const { slug = '' } = useParams();
  const [params] = useSearchParams();
  const { config } = useSite();
  const [c, setC] = useState<Collection | null>(null);
  const [zones, setZones] = useState<Zone[] | null>(null);
  const [loadErr, setLoadErr] = useState('');
  const [f, setF] = useState<Form>(() => {
    try { return { ...EMPTY, ...JSON.parse(sessionStorage.getItem('dcm-checkout') || '{}'), agreeTerms: false, agreeRecurring: false }; } catch { return EMPTY; }
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [step, setStep] = useState<'details' | 'review'>('details');
  const [busy, setBusy] = useState(false);
  const [serverErr, setServerErr] = useState<{ message: string; code?: string } | null>(null);
  const inFlight = useRef(false);
  useMeta(c ? `Checkout — ${c.title}` : 'Checkout');

  useEffect(() => {
    Promise.all([api<{ collection: Collection }>(`/api/collections/${slug}`), api<{ zones: Zone[] }>('/api/zones')])
      .then(([a, b]) => { setC(a.collection); setZones(b.zones); })
      .catch(e => setLoadErr(e.message));
  }, [slug]);
  useEffect(() => { // remember details (not consents) if the customer comes back from Paystack
    const { agreeTerms, agreeRecurring, ...rest } = f; sessionStorage.setItem('dcm-checkout', JSON.stringify(rest));
  }, [f]);

  useEffect(() => { // the monthly club is the default; fall back to one edition if it is switched off
    if (config && !config.recurringOpen && f.purchaseType === 'subscription') setF(p => ({ ...p, purchaseType: 'one_time' }));
  }, [config, f.purchaseType]);
  const zone = useMemo(() => zones?.find(z => String(z.id) === f.zoneId), [zones, f.zoneId]);
  const total = (c?.priceKobo ?? 0) + (zone && !zone.deliveryIncluded ? zone.extraFeeKobo : 0);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => { setF(p => ({ ...p, [k]: v })); setErrors(e => ({ ...e, [k]: '' })); };

  if (loadErr) return <div className="container-page py-20"><ErrorBox message={loadErr} /></div>;
  if (!c || !zones || !config) return <div className="container-page py-20"><div className="skeleton mx-auto h-[500px] max-w-4xl" /></div>;

  if (!config.salesOpen || c.availability !== 'available') {
    return (
      <section className="container-page max-w-xl py-20 text-center">
        <div className="mx-auto w-44"><Envelope color={c.colourHex} width="100%" /></div>
        <h1 className="mt-10 text-[40px]">{c.availability === 'sold_out' ? 'This edition is sold out' : c.availability === 'all_reserved' ? 'All packages are reserved right now' : 'Ordering is paused for a moment'}</h1>
        <p className="lede mt-4">{c.availability === 'all_reserved' ? 'Some sisters are checking out at this moment. If a reservation expires, a package will become available again — please check back in a few minutes.' : 'Please try again shortly.'}</p>
        <Link to="/collections" className="btn btn-ghost mt-8">See the collections</Link>
      </section>
    );
  }

  function validate() {
    const e: Record<string, string> = {};
    if (f.fullName.trim().length < 2) e.fullName = 'Please enter your full name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) e.email = 'Please enter a valid email address.';
    if (f.phone.replace(/\D/g, '').length < 10) e.phone = 'Please enter a valid WhatsApp or phone number.';
    if (!f.zoneId) e.zoneId = 'Please choose your area in Abuja.';
    else if (f.zoneId === OUTSIDE) e.zoneId = "We can't deliver outside our listed areas yet, so we can't take payment for this order.";
    if (f.addressLine.trim().length < 10) e.addressLine = 'Please enter your full address, with a landmark.';
    setErrors(e);
    return !Object.keys(e).length;
  }

  async function pay(allowAnother = false) {
    if (inFlight.current) return;
    const e: Record<string, string> = {};
    if (!f.agreeTerms) e.agreeTerms = 'Please agree to the order terms.';
    if (f.purchaseType === 'subscription' && !f.agreeRecurring) e.agreeRecurring = 'Please confirm you agree to monthly recurring billing.';
    setErrors(e); if (Object.keys(e).length) return;
    inFlight.current = true; setBusy(true); setServerErr(null);
    try {
      const r = await api<{ authorizationUrl: string }>('/api/checkout', { body: { ...f, zoneId: Number(f.zoneId), collectionSlug: c!.slug, allowAnother } });
      window.location.assign(r.authorizationUrl); // leave busy=true while navigating to Paystack
    } catch (err) {
      const ae = err as ApiError;
      inFlight.current = false; setBusy(false);
      if (ae.fields) { setErrors(ae.fields); if (Object.keys(ae.fields).some(k => !['agreeTerms', 'agreeRecurring'].includes(k))) setStep('details'); }
      setServerErr({ message: ae.code === 'network' ? "We couldn't reach our server. No payment was started — please check your connection and try again." : ae.message, code: ae.code });
    }
  }

  return (
    <section className="container-page pb-10 pt-8 sm:pt-12">
      {params.get('cancelled') && <div role="status" className="mb-6 rounded-2xl border border-stone bg-paper px-5 py-3 text-[14.5px] text-navy/80">You left the payment page — <strong>no payment was taken</strong>. Your details are still here whenever you're ready.</div>}
      {config.testMode && <div className="mb-6 rounded-2xl border border-[#E3B341] bg-[#FFF4D6] px-5 py-3 text-[14px] text-[#6B4E00]">Test mode: this checkout uses Paystack Test Mode. No real money will be charged.</div>}
      <div className="flex items-center gap-3 text-[13px] text-navy/60" aria-label="Checkout progress">
        <span className={step === 'details' ? 'font-medium text-navy' : ''}>1. Your details</span><span aria-hidden>—</span>
        <span className={step === 'review' ? 'font-medium text-navy' : ''}>2. Review</span><span aria-hidden>—</span><span>3. Pay securely</span>
      </div>
      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12">
        <div className="card-paper p-6 sm:p-9">
          <AnimatePresence mode="wait" initial={false}>
            {step === 'details' ? (
              <motion.form key="d" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} noValidate
                onSubmit={e => { e.preventDefault(); if (validate()) { setStep('review'); window.scrollTo({ top: 0, behavior: 'smooth' }); } }} className="space-y-5">
                <h1 className="text-[34px]">Where shall we send your letter?</h1>
                {config.recurringOpen && (
                  <fieldset>
                    <legend className="field-label">How would you like to receive it?</legend>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {([['subscription', 'Monthly club', `${naira(total || c.priceKobo)} a month, a new letter every month. Cancel anytime.`], ['one_time', 'Just this edition', 'Pay once. No automatic renewal.']] as const).map(([v, t, d]) => (
                        <label key={v} className={`cursor-pointer rounded-2xl border p-4 transition-colors ${f.purchaseType === v ? 'border-navy bg-white shadow-[var(--shadow-paper)]' : 'border-stone hover:border-navy/30'}`}>
                          <input type="radio" name="purchaseType" value={v} checked={f.purchaseType === v} onChange={() => set('purchaseType', v)} className="sr-only" />
                          <span className="block font-medium text-navy">{t}</span><span className="mt-1 block text-[13.5px] text-navy/65">{d}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )}
                <Field name="fullName" label="Full name" autoComplete="name" value={f.fullName} onChange={e => set('fullName', e.target.value)} error={errors.fullName} />
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field name="email" type="email" inputMode="email" label="Email address" autoComplete="email" value={f.email} onChange={e => set('email', e.target.value)} error={errors.email} hint="Your confirmation is sent here." />
                  <Field name="phone" type="tel" inputMode="tel" label="WhatsApp / phone" autoComplete="tel" placeholder="0803 123 4567" value={f.phone} onChange={e => set('phone', e.target.value)} error={errors.phone} hint="For the delivery rider." />
                </div>
                <div>
                  <label htmlFor="f-zone" className="field-label">Area in Abuja</label>
                  <select id="f-zone" className="field appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%228%22><path d=%22M1 1l5 5 5-5%22 fill=%22none%22 stroke=%22%2326344C%22/></svg>')] bg-[length:12px] bg-[right_16px_center] bg-no-repeat pr-10"
                    value={f.zoneId} onChange={e => set('zoneId', e.target.value)} aria-invalid={!!errors.zoneId} aria-describedby="e-zone">
                    <option value="">Choose your area…</option>
                    {zones.map(z => <option key={z.id} value={z.id}>{z.name}{!z.deliveryIncluded && z.extraFeeKobo ? ` (+${naira(z.extraFeeKobo)} delivery)` : ''}</option>)}
                    <option value={OUTSIDE}>My area isn't listed</option>
                  </select>
                  {f.zoneId === OUTSIDE ? (
                    <div id="e-zone" className="mt-3 rounded-xl bg-paper px-4 py-3 text-[14.5px] text-navy/80">
                      We're only delivering to the areas listed for now, so we can't take payment for your address yet.
                    </div>
                  ) : errors.zoneId && <p id="e-zone" className="field-error">{errors.zoneId}</p>}
                </div>
                <div>
                  <label htmlFor="f-address" className="field-label">Delivery address</label>
                  <textarea id="f-address" rows={3} className="field" autoComplete="street-address" placeholder="House number, street, estate, landmark" value={f.addressLine} onChange={e => set('addressLine', e.target.value)} aria-invalid={!!errors.addressLine} maxLength={300} />
                  {errors.addressLine && <p className="field-error">{errors.addressLine}</p>}
                </div>
                <Field name="instructions" label="Delivery note (optional)" placeholder="e.g. call on arrival, gate code" value={f.instructions} onChange={e => set('instructions', e.target.value)} maxLength={200} />
                <button type="submit" className="btn btn-primary w-full" disabled={f.zoneId === OUTSIDE}>Review my order</button>
              </motion.form>
            ) : (
              <motion.div key="r" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 12 }} className="space-y-6">
                <div className="flex items-start justify-between gap-4"><h1 className="text-[34px]">Review your order</h1><button className="text-[14px] text-rose-deep underline-offset-4 hover:underline" onClick={() => setStep('details')}>Edit details</button></div>
                <dl className="grid gap-3 rounded-2xl bg-paper p-5 text-[15px]">
                  <Row k="Sending to" v={<>{f.fullName}<br /><span className="text-navy/65">{f.addressLine}, {zone?.name}, Abuja</span></>} />
                  <Row k="Email" v={f.email} /><Row k="Phone" v={f.phone} />
                  {f.instructions && <Row k="Delivery note" v={f.instructions} />}
                </dl>
                {f.purchaseType === 'subscription' ? (
                  <div className="rounded-2xl border border-navy/20 bg-white p-5 text-[15px]">
                    <h2 className="text-[24px]">Monthly club — please read</h2>
                    <ul className="mt-3 list-disc space-y-1.5 pl-5 text-navy/80">
                      <li><strong>Today:</strong> you'll be charged <strong>{naira(total)}</strong> for {c.title}.</li>
                      <li><strong>Then:</strong> <strong>{naira(total)} every month</strong>, next around <strong>{nextBillingDate()}</strong> (same day each month; from the 29th–31st, on the 28th).</li>
                      <li>Each payment reserves that month's edition. Packages ship in each edition's dispatch window, which may not be your billing date.</li>
                      <li><strong>Cancel anytime</strong> in My Account — you won't be charged again.</li>
                      <li>If a monthly payment fails, no package is reserved that month and we'll ask you to update your card. Paystack does not retry failed charges.</li>
                    </ul>
                  </div>
                ) : <p className="rounded-2xl bg-paper px-5 py-4 text-[15px] text-navy/80">One-time payment of <strong>{naira(total)}</strong> for this edition only. <strong>No automatic renewal.</strong></p>}
                <div className="space-y-3">
                  <Consent checked={f.agreeTerms} onChange={v => set('agreeTerms', v)} error={errors.agreeTerms}>
                    I agree to the <Link to="/policies/terms" target="_blank" className="text-rose-deep">terms</Link>, <Link to="/policies/delivery" target="_blank" className="text-rose-deep">delivery</Link> and <Link to="/policies/refunds" target="_blank" className="text-rose-deep">refund policy</Link>, and to my details being used to fulfil this order.
                  </Consent>
                  {f.purchaseType === 'subscription' && (
                    <Consent checked={f.agreeRecurring} onChange={v => set('agreeRecurring', v)} error={errors.agreeRecurring}>
                      I agree to be charged <strong>{naira(total)} every month</strong> until I cancel.
                    </Consent>
                  )}
                  <Consent checked={f.marketingConsent} onChange={v => set('marketingConsent', v)}>Optional: send me occasional news about new collections.</Consent>
                </div>
                {serverErr && (
                  <div role="alert" className="rounded-xl border border-[#E7B8C3] bg-[#FBEFF2] px-4 py-3 text-[14.5px] text-[#8A3550]">
                    {serverErr.message}
                    {serverErr.code === 'already_ordered' && <button className="btn btn-ghost mt-3 w-full" onClick={() => pay(true)}>Yes, order another one</button>}
                  </div>
                )}
                <button className="btn btn-primary w-full" onClick={() => pay()} disabled={busy}>{busy ? 'Opening secure payment…' : `Pay ${naira(total)} securely`}</button>
                <p className="text-center text-[13px] text-navy/55">You'll be taken to Paystack to pay. Your package is held for you for {config.reservationMinutes} minutes while you pay.</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <aside className="lg:sticky lg:top-24">
          <div className="card-paper overflow-hidden">
            <div className="grid place-items-center px-6 pb-6 pt-4" style={{ background: `linear-gradient(180deg, ${c.colourHex}55, transparent)` }}>
              <div className="w-48"><Envelope headroom color={c.colourHex} width="100%" open={step === 'review'} letter={<p className="hand pt-1 text-center text-[14px]">for {f.fullName.split(' ')[0] || 'you'}</p>} /></div>
            </div>
            <div className="p-6">
              <p className="eyebrow">Collection {pad3(c.number)}</p>
              <h2 className="mt-2 text-[28px]">{c.title}</h2>
              <dl className="mt-5 space-y-2 text-[15px]">
                <div className="flex justify-between"><dt className="text-navy/65">Edition</dt><dd>{naira(c.priceKobo)}</dd></div>
                <div className="flex justify-between"><dt className="text-navy/65">Delivery</dt><dd>{zone && !zone.deliveryIncluded && zone.extraFeeKobo ? naira(zone.extraFeeKobo) : 'Included'}</dd></div>
                <div className="rule !my-3" />
                <div className="flex items-baseline justify-between"><dt className="font-medium">{f.purchaseType === 'subscription' ? 'Today, then monthly' : 'Total'}</dt><dd className="font-serif text-[30px] text-navy">{naira(total)}</dd></div>
              </dl>
              <p className="mt-4 text-[13px] text-navy/55">Dispatch: {c.dispatchWindow || config.dispatchInfo || "to be confirmed — we'll email you when it ships"}.</p>
              <div className="mt-5 flex items-center gap-2 text-[12.5px] text-navy/55"><WaxSeal size={22} />Payments by Paystack. We never see your card details.</div>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}

const Row = ({ k, v }: { k: string; v: React.ReactNode }) => <div className="grid grid-cols-[110px_1fr] gap-3"><dt className="text-navy/60">{k}</dt><dd className="text-navy">{v}</dd></div>;
function Consent({ checked, onChange, error, children }: { checked: boolean; onChange: (v: boolean) => void; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="flex items-start gap-3 text-[14.5px] text-navy/80"><input type="checkbox" className="check" checked={checked} onChange={e => onChange(e.target.checked)} aria-invalid={!!error} /><span>{children}</span></label>
      {error && <p className="field-error ml-8">{error}</p>}
    </div>
  );
}
