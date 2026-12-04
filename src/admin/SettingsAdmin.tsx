import { useEffect, useState } from 'react';
import { api, naira } from '../lib/api';
import type { AdminUser } from './Admin';
import { ErrorNote, Notice, PageTitle, Panel, Skeleton, Toggle, btnGhost, btnPrimary, inputCls, useApi } from './ui';

const MODES = [
  { v: 'pre_launch', t: 'Mode 1 · Pre-launch', d: 'Website visible, collections can be explored, waitlist open. No checkout, no payments.' },
  { v: 'founding', t: 'Mode 2 · Founding edition', d: 'One-time Paystack checkout for available collections, with stock limits. Waitlist members can be invited.' },
  { v: 'subscription_club', t: 'Mode 3 · Monthly subscription club', d: 'Adds optional monthly recurring billing (needs a Paystack plan code and the switch below).' },
];

export function SettingsAdmin({ me }: { me: AdminUser }) {
  const { data, error, reload, setData } = useApi<any>('/api/admin/settings');
  const [draft, setDraft] = useState<any>(null);
  const [msg, setMsg] = useState<{ t: 'ok' | 'warn'; m: string } | null>(null);
  useEffect(() => { if (data) setDraft(data.settings); }, [data]);
  if (error) return <ErrorNote error={error} retry={reload} />;
  if (!data || !draft) return <Skeleton />;
  const owner = me.role === 'owner';
  const env = data.env, commerce = data.commerce;
  const set = (k: string, v: any) => setDraft((d: any) => ({ ...d, [k]: v }));
  const changed = Object.keys(draft).filter(k => JSON.stringify(draft[k]) !== JSON.stringify(data.settings[k]));

  async function save() {
    const body: any = {}; for (const k of changed) body[k] = draft[k];
    const goingLive = (body.sales_open === true || body.launch_mode && body.launch_mode !== 'pre_launch');
    if (goingLive && !confirm(`This can open ordering on the public website${commerce.testMode ? ' (in Paystack TEST mode)' : ' with LIVE payments'}. Continue?`)) return;
    try { const r = await api<any>('/api/admin/settings', { method: 'PUT', body }); setData({ ...data, settings: r.settings, commerce: r.commerce }); setMsg({ t: 'ok', m: 'Saved — the website has been updated.' }); }
    catch (e: any) { setMsg({ t: 'warn', m: e.message }); }
  }

  const blockers: string[] = [];
  if (!env.paymentsEnabled) blockers.push('PAYMENTS_ENABLED is not "true" in Netlify environment variables (deploy-level safety switch).');
  if (commerce.keyMode === 'missing') blockers.push('No Paystack secret key is set in Netlify.');
  if (commerce.keyMode === 'live' && commerce.testMode === false && !env.paymentsEnabled) blockers.push('Live key present but payments are disabled.');
  if (!env.emailConfigured) blockers.push('No email provider configured — confirmation emails are logged but NOT sent.');
  if (!env.webhookSecretSet) blockers.push('PAYSTACK_WEBHOOK_SECRET (whsec_…) not set — using the older signature check.');

  return (
    <>
      <PageTitle title="Website controls" sub="Switch launch stages and features without touching code." />
      {!owner && <div className="mb-4"><Notice>Only the owner can change these settings.</Notice></div>}
      <fieldset disabled={!owner} className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
        <div className="space-y-6">
          <Panel title="Launch mode">
            <div className="grid gap-2">
              {MODES.map(m => (
                <label key={m.v} className={`cursor-pointer rounded-2xl border p-4 ${draft.launch_mode === m.v ? 'border-navy bg-paper' : 'border-stone'}`}>
                  <input type="radio" name="mode" className="sr-only" checked={draft.launch_mode === m.v} onChange={() => set('launch_mode', m.v)} />
                  <span className="block font-medium text-navy">{m.t}</span><span className="block text-[13.5px] text-navy/60">{m.d}</span>
                </label>
              ))}
            </div>
          </Panel>
          <Panel title="Switches">
            <div className="divide-y divide-stone">
              <Toggle label="Waitlist open" hint="Show the Founding Sisters waitlist form." checked={draft.waitlist_open} onChange={v => set('waitlist_open', v)} />
              <Toggle label="Sales open" hint="Allow checkout (also needs Mode 2 or 3 and the Netlify payment switch)." checked={draft.sales_open} onChange={v => set('sales_open', v)} />
              <Toggle label="Recurring subscriptions" hint="Offer the monthly club at checkout (Mode 3 + plan code required)." checked={draft.recurring_enabled} onChange={v => set('recurring_enabled', v)} />
              <Toggle label="Policies approved" hint="Removes the “draft” banner from policy pages. Only switch on once you've finalised them." checked={draft.policies_approved} onChange={v => set('policies_approved', v)} />
            </div>
          </Panel>
          <Panel title="Content">
            <div className="grid gap-4">
              <label><span className="mb-1 block text-[13.5px] font-medium">Featured collection number</span><input type="number" min={1} className={inputCls} value={draft.featured_collection} onChange={e => set('featured_collection', Number(e.target.value))} /></label>
              <label><span className="mb-1 block text-[13.5px] font-medium">Announcement bar</span><input className={inputCls} maxLength={280} value={draft.announcement} onChange={e => set('announcement', e.target.value)} placeholder="Leave empty to hide" /></label>
              <label><span className="mb-1 block text-[13.5px] font-medium">Dispatch information</span><input className={inputCls} maxLength={400} value={draft.dispatch_info} onChange={e => set('dispatch_info', e.target.value)} placeholder="Only once confirmed" /></label>
              <label><span className="mb-1 block text-[13.5px] font-medium">Customer support contact</span><input className={inputCls} maxLength={200} value={draft.support_contact} onChange={e => set('support_contact', e.target.value)} placeholder="e.g. hello@yourdomain · WhatsApp 0803…" /></label>
              <div className="grid grid-cols-2 gap-3">
                <label><span className="mb-1 block text-[13.5px] font-medium">Checkout hold (minutes)</span><input type="number" min={10} max={120} className={inputCls} value={draft.reservation_minutes} onChange={e => set('reservation_minutes', Number(e.target.value))} /></label>
                <label><span className="mb-1 block text-[13.5px] font-medium">Paystack plan code</span><input className={inputCls} value={draft.paystack_plan_code} onChange={e => set('paystack_plan_code', e.target.value.trim())} placeholder="PLN_…" /></label>
              </div>
            </div>
          </Panel>
        </div>
        <div className="space-y-6">
          <Panel title="Status right now">
            <ul className="space-y-2 text-[14.5px]">
              <li>One-time orders: <strong className={commerce.oneTime ? 'text-olive-deep' : ''}>{commerce.oneTime ? 'OPEN' : 'closed'}</strong></li>
              <li>Monthly subscriptions: <strong className={commerce.recurring ? 'text-olive-deep' : ''}>{commerce.recurring ? 'OPEN' : 'closed'}</strong></li>
              <li>Paystack key: <strong>{commerce.keyMode === 'missing' ? 'not set' : commerce.keyMode === 'live' ? 'LIVE' : 'test'}</strong></li>
              <li>Netlify payment switch: <strong>{env.paymentsEnabled ? 'on' : 'off'}</strong></li>
              <li>Email sending: <strong>{env.emailConfigured ? 'configured' : 'not configured'}</strong></li>
            </ul>
            {blockers.length > 0 && <div className="mt-4 space-y-1.5">{blockers.map(b => <Notice key={b} tone="warn">{b}</Notice>)}</div>}
          </Panel>
          <Zones />
          {owner && <Admins />}
        </div>
      </fieldset>
      {owner && (
        <div className="sticky bottom-0 mt-6 flex flex-wrap items-center gap-3 border-t border-stone bg-[#F6F2EC]/95 py-4 backdrop-blur">
          <button className={btnPrimary} disabled={!changed.length} onClick={save}>Save {changed.length ? `${changed.length} change${changed.length > 1 ? 's' : ''}` : ''}</button>
          {changed.length > 0 && <button className={btnGhost} onClick={() => setDraft(data.settings)}>Undo</button>}
          {msg && <span className={`text-[14px] ${msg.t === 'ok' ? 'text-olive-deep' : 'text-[#A3405A]'}`}>{msg.m}</span>}
        </div>
      )}
    </>
  );
}

function Zones() {
  const { data, reload } = useApi<{ zones: any[] }>('/api/admin/zones');
  const [name, setName] = useState(''); const [err, setErr] = useState('');
  async function update(z: any, patch: any) {
    try { await api(`/api/admin/zones/${z.id}`, { method: 'PUT', body: { active: z.active, deliveryIncluded: z.delivery_included, extraFeeKobo: z.extra_fee_kobo, notes: z.notes ?? '', ...patch } }); reload(); } catch (e: any) { setErr(e.message); }
  }
  return (
    <Panel title="Abuja delivery areas">
      <p className="mb-3 text-[13.5px] text-navy/60">Only switched-on areas can check out. Switch on an area only once you've confirmed delivery there.</p>
      {err && <p className="mb-2 text-[13px] text-[#A3405A]">{err}</p>}
      <ul className="divide-y divide-stone">
        {data?.zones.map(z => (
          <li key={z.id} className="flex items-center justify-between gap-3 py-2">
            <span className="text-[14.5px]">{z.name}{!z.delivery_included && z.extra_fee_kobo > 0 && <span className="text-navy/50"> · +{naira(z.extra_fee_kobo)}</span>}</span>
            <span className="flex items-center gap-2">
              <button type="button" className="text-[12.5px] text-navy/55 underline" onClick={() => { const v = prompt(`Extra delivery fee for ${z.name} in ₦ (0 = included in price)`, String(z.extra_fee_kobo / 100)); if (v !== null && !isNaN(Number(v))) update(z, { extraFeeKobo: Math.round(Number(v) * 100), deliveryIncluded: Number(v) === 0 }); }}>fee</button>
              <label className="relative inline-flex cursor-pointer"><input type="checkbox" className="peer sr-only" checked={z.active} onChange={e => update(z, { active: e.target.checked })} aria-label={`Deliver to ${z.name}`} /><span className="h-6 w-10 rounded-full bg-stone peer-checked:bg-olive" /><span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-4" /></label>
            </span>
          </li>
        ))}
      </ul>
      <form className="mt-3 flex gap-2" onSubmit={async e => { e.preventDefault(); setErr(''); try { await api('/api/admin/zones', { body: { name } }); setName(''); reload(); } catch (er: any) { setErr(er.message); } }}>
        <input className={inputCls} placeholder="Add an area" value={name} onChange={e => setName(e.target.value)} /><button className={btnGhost}>Add</button>
      </form>
    </Panel>
  );
}

function Admins() {
  const { data, reload } = useApi<{ admins: any[] }>('/api/admin/admins');
  const [email, setEmail] = useState(''); const [role, setRole] = useState('staff'); const [err, setErr] = useState('');
  return (
    <Panel title="Admin team">
      <ul className="divide-y divide-stone text-[14.5px]">
        {data?.admins.map(a => (
          <li key={a.id} className="flex items-center justify-between gap-2 py-2"><span className={a.active ? '' : 'text-navy/40 line-through'}>{a.email} <span className="text-navy/50">· {a.role}</span></span>
            <button type="button" className="text-[12.5px] text-navy/55 underline" onClick={async () => { await api('/api/admin/admins', { body: { email: a.email, role: a.role, active: !a.active } }); reload(); }}>{a.active ? 'remove access' : 'restore'}</button></li>
        ))}
      </ul>
      <form className="mt-3 flex flex-col gap-2 sm:flex-row" onSubmit={async e => { e.preventDefault(); setErr(''); try { await api('/api/admin/admins', { body: { email, role } }); setEmail(''); reload(); } catch (er: any) { setErr(er.message); } }}>
        <input className={inputCls} type="email" placeholder="email@example.com" value={email} onChange={e => setEmail(e.target.value)} />
        <select className={`${inputCls} sm:w-32`} value={role} onChange={e => setRole(e.target.value)}><option value="staff">Staff</option><option value="owner">Owner</option></select>
        <button className={btnGhost}>Add</button>
      </form>
      {err && <p className="mt-2 text-[13px] text-[#A3405A]">{err}</p>}
      <p className="mt-2 text-[12.5px] text-navy/50">Staff can manage orders and fulfilment. Owners can also change settings, collections and the waitlist.</p>
    </Panel>
  );
}
