import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api, fmtDate, naira, pad3 } from '../lib/api';
import { useMeta, useSite } from '../lib/site';
import { Envelope, shade } from '../components/Envelope';
import { Field } from '../components/Field';

interface AccountData {
  customer: { name: string; email: string; phone: string } | null;
  orders: any[]; subscriptions: any[]; address: { line: string; zone_name: string; instructions: string } | null;
  addressRequests: any[]; supportContact?: string;
}
const STATUS: Record<string, [string, string]> = {
  pending_payment: ['Awaiting payment', 'bg-[#FFF4D6] text-[#6B4E00]'], payment_failed: ['Payment failed', 'bg-stone text-navy/70'],
  needs_review: ['Being checked by us', 'bg-[#FBEFF2] text-rose-deep'], paid: ['Paid', 'bg-olive/15 text-olive-deep'],
  preparing: ['Being prepared', 'bg-olive/15 text-olive-deep'], packed: ['Packed', 'bg-olive/15 text-olive-deep'],
  ready_for_dispatch: ['Ready for dispatch', 'bg-olive/15 text-olive-deep'], dispatched: ['On its way', 'bg-[#E7EFF6] text-navy'],
  delivered: ['Delivered', 'bg-navy text-ivory'], cancelled: ['Cancelled', 'bg-stone text-navy/70'], refunded: ['Refunded', 'bg-stone text-navy/70'],
};
const TRACK = ['paid', 'preparing', 'packed', 'dispatched', 'delivered'];

export default function Account() {
  useMeta('My account');
  const [me, setMe] = useState<{ account: { email: string } | null } | null>(null);
  const [data, setData] = useState<AccountData | null>(null);
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    try {
      const m = await api<{ account: { email: string } | null }>('/api/auth/me'); setMe(m);
      if (m.account) setData(await api<AccountData>('/api/account'));
    } catch (e: any) { setErr(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (err) return <section className="container-page max-w-md py-20 text-center"><p className="lede">{err}</p><button className="btn btn-ghost mt-6" onClick={() => { setErr(''); load(); }}>Try again</button></section>;
  if (!me) return <div className="container-page py-20"><div className="skeleton mx-auto h-64 max-w-xl" /></div>;
  if (!me.account) return <SignIn purpose="account" />;
  if (!data) return <div className="container-page py-20"><div className="skeleton mx-auto h-64 max-w-3xl" /></div>;
  return <Dashboard data={data} email={me.account.email} reload={load} />;
}

export function SignIn({ purpose }: { purpose: 'account' | 'admin' }) {
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');
  const [devLink, setDevLink] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get('email') || '');
    setError(''); setState('sending');
    try {
      const r = await api<{ devLink?: string }>('/api/auth/request', { body: { email, purpose } });
      setDevLink(r.devLink || ''); setState('sent');
    } catch (err: any) { setError(err.message); setState('idle'); }
  }
  return (
    <section className={`container-page max-w-md ${purpose === 'admin' ? 'py-16' : 'py-14 sm:py-20'}`}>
      <div className="mx-auto w-40"><Envelope headroom color={purpose === 'admin' ? '#C6D8E8' : '#E9C3CB'} width="100%" open={state === 'sent'} letter={<p className="hand pt-1 text-center text-[13px]">check your inbox</p>} /></div>
      <div className="card-paper mt-10 p-7 text-center">
        {state === 'sent' ? (
          <div role="status">
            <h1 className="text-[32px]">Check your email</h1>
            <p className="mt-3 text-[15.5px] text-navy/70">If that email {purpose === 'admin' ? 'has admin access' : 'is linked to Deen Corner Mail'}, we've sent a secure sign-in link. It works once and expires in 20 minutes.</p>
            {devLink && <div className="mt-5 rounded-xl border border-[#E3B341] bg-[#FFF4D6] p-3 text-left text-[13px] text-[#6B4E00]"><strong>Local preview only:</strong> no email provider is configured, so here's the link. <a href={devLink} className="break-all underline">Sign in</a></div>}
            <button className="mt-5 text-[14px] text-rose-deep underline-offset-4 hover:underline" onClick={() => setState('idle')}>Use a different email</button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-5 text-left">
            <div className="text-center">
              <h1 className="text-[34px]">{purpose === 'admin' ? 'Admin sign in' : 'My account'}</h1>
              <p className="mt-2 text-[15px] text-navy/65">{purpose === 'admin' ? 'Enter your admin email to receive a sign-in link.' : 'Enter the email you ordered with. No password needed — we\'ll email you a secure link.'}</p>
            </div>
            <Field name="email" type="email" inputMode="email" autoComplete="email" label="Email address" required />
            {error && <p role="alert" className="field-error">{error}</p>}
            <button className="btn btn-primary w-full" disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : 'Email me a sign-in link'}</button>
          </form>
        )}
      </div>
    </section>
  );
}

function Dashboard({ data, email, reload }: { data: AccountData; email: string; reload: () => void }) {
  const { config } = useSite();
  const [addrOpen, setAddrOpen] = useState(false);
  const [msg, setMsg] = useState('');
  const current = data.orders.find(o => ['paid', 'preparing', 'packed', 'ready_for_dispatch', 'dispatched'].includes(o.status));
  async function signOut() { await api('/api/auth/signout', { body: { kind: 'account' } }); window.location.href = '/'; }
  async function subAction(id: string, action: 'manage' | 'cancel') {
    if (action === 'cancel' && !confirm('Cancel future monthly renewals? You will not be charged again. Packages already paid for will still be delivered.')) return;
    try {
      const r = await api<{ url?: string }>(`/api/account/subscriptions/${id}/${action}`, { body: {} });
      if (r.url) window.location.assign(r.url); else { setMsg('Your renewals have been cancelled. You won\'t be charged again.'); reload(); }
    } catch (e: any) { setMsg(e.message); }
  }
  return (
    <section className="container-page pb-6 pt-10 sm:pt-14">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="eyebrow">My account</p><h1 className="mt-3 text-[clamp(2.3rem,7vw,3.4rem)]">Assalamu alaikum{data.customer ? <>, <em className="text-rose-deep">{data.customer.name.split(' ')[0]}</em></> : ''}</h1><p className="mt-1 text-navy/60">{email}</p></div>
        <button onClick={signOut} className="btn btn-ghost self-start sm:self-auto">Sign out</button>
      </div>
      {msg && <p role="status" className="mt-6 rounded-xl bg-paper px-4 py-3 text-[14.5px]">{msg}</p>}
      {!data.customer ? (
        <div className="card-paper mt-10 p-8 text-center"><p className="lede">We don't have any orders for this email yet.</p><Link to="/collections" className="btn btn-primary mt-6">Explore the collections</Link></div>
      ) : (
        <div className="mt-10 grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
          <div className="space-y-6">
            {current && (
              <div className="card-paper p-6 sm:p-8">
                <p className="eyebrow">Your current mail</p>
                <h2 className="mt-2 text-[30px]">Collection {pad3(current.collection_number)} — {current.collection_title}</h2>
                <ol className="mt-6 grid grid-cols-5 gap-1" aria-label="Delivery progress">
                  {TRACK.map((s, i) => {
                    const idx = TRACK.indexOf(current.status === 'ready_for_dispatch' ? 'packed' : current.status);
                    return <li key={s} className="text-center"><div className={`h-1.5 rounded-full ${i <= idx ? 'bg-rose' : 'bg-stone'}`} /><span className={`mt-2 block text-[11.5px] sm:text-[13px] ${i <= idx ? 'text-navy' : 'text-navy/45'}`}>{STATUS[s][0]}</span></li>;
                  })}
                </ol>
              </div>
            )}
            <div className="card-paper p-6 sm:p-8">
              <h2 className="text-[28px]">Orders</h2>
              <ul className="mt-4 divide-y divide-stone">
                {data.orders.map(o => (
                  <li key={o.order_number} className="flex flex-wrap items-center gap-3 py-4">
                    <span className="h-9 w-12 shrink-0 rounded-[3px]" style={{ background: shade(o.colour_hex, 0.05), boxShadow: '0 3px 8px -4px rgba(38,52,76,.4)' }} />
                    <div className="min-w-0 flex-1"><p className="font-medium text-navy">{o.collection_title}</p><p className="text-[13.5px] text-navy/60">{o.order_number} · {fmtDate(o.created_at)} · {naira(o.amount_kobo)}{o.purchase_type !== 'one_time' ? ' · monthly' : ''}</p></div>
                    <span className={`pill border-transparent ${STATUS[o.status]?.[1] ?? ''}`}>{STATUS[o.status]?.[0] ?? o.status}</span>
                    {o.status === 'pending_payment' && <Link to={`/order/${o.reference}`} className="w-full text-[13.5px] text-rose-deep sm:w-auto">Check payment status →</Link>}
                  </li>
                ))}
              </ul>
            </div>
            {data.subscriptions.length > 0 && (
              <div className="card-paper p-6 sm:p-8">
                <h2 className="text-[28px]">Monthly club</h2>
                {data.subscriptions.map(s => (
                  <div key={s.id} className="mt-4 rounded-2xl bg-paper p-5">
                    <p className="text-navy"><strong>{naira(s.amount_kobo)} / month</strong> · <span className="capitalize">{s.status.replace('-', ' ')}</span></p>
                    {s.next_payment_date && ['active', 'attention'].includes(s.status) && <p className="text-[14px] text-navy/65">Next payment: {fmtDate(s.next_payment_date)}</p>}
                    {s.status === 'attention' && <p className="mt-2 text-[14px] text-rose-deep">Your last renewal didn't go through. Update your card to keep receiving mail.</p>}
                    {['active', 'attention'].includes(s.status) && s.linked && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button className="btn btn-ghost min-h-[42px] text-[14px]" onClick={() => subAction(s.id, 'manage')}>Update card</button>
                        <button className="btn min-h-[42px] border border-rose/40 text-[14px] text-rose-deep hover:bg-rose/10" onClick={() => subAction(s.id, 'cancel')}>Cancel renewals</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="space-y-6">
            <div className="card-paper p-6">
              <h2 className="text-[24px]">Delivery address</h2>
              {data.address ? <p className="mt-3 text-[15px] text-navy/80">{data.address.line}<br />{data.address.zone_name}, Abuja</p> : <p className="mt-3 text-navy/60">No address saved.</p>}
              {data.addressRequests.filter(r => r.status === 'open').map((r, i) => <p key={i} className="mt-3 rounded-xl bg-[#FFF4D6] px-3 py-2 text-[13.5px] text-[#6B4E00]">Change requested to: {r.new_line}, {r.new_zone_name} — we'll confirm soon.</p>)}
              {addrOpen ? <AddressForm onDone={() => { setAddrOpen(false); setMsg("Thank you — we've received your address change request and will confirm it."); reload(); }} /> : <button className="btn btn-ghost mt-4 min-h-[42px] w-full text-[14px]" onClick={() => setAddrOpen(true)}>Request an address change</button>}
            </div>
            <div className="card-paper p-6">
              <h2 className="text-[24px]">Need help?</h2>
              <p className="mt-2 text-[15px] text-navy/70">{data.supportContact || config?.supportContact ? <>Contact us at <strong>{data.supportContact || config?.supportContact}</strong>.</> : 'Reply to any email from us and a real person will answer.'}</p>
              <Link to="/faq" className="mt-3 inline-block text-[14px] text-rose-deep">Read the FAQ →</Link>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function AddressForm({ onDone }: { onDone: () => void }) {
  const [zones, setZones] = useState<{ id: number; name: string }[]>([]);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { api<{ zones: any[] }>('/api/zones').then(r => setZones(r.zones)).catch(() => {}); }, []);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget);
    setBusy(true); setErr('');
    try { await api('/api/account/address-change', { body: { line: f.get('line'), zone: f.get('zone'), note: f.get('note') } }); onDone(); }
    catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <form onSubmit={submit} className="mt-4 space-y-3">
      <label className="field-label" htmlFor="new-line">New address</label>
      <textarea id="new-line" name="line" rows={3} className="field" required minLength={10} maxLength={300} />
      <label className="field-label" htmlFor="new-zone">Area</label>
      <select id="new-zone" name="zone" className="field" required><option value="">Choose…</option>{zones.map(z => <option key={z.id}>{z.name}</option>)}</select>
      <Field name="note" label="Note (optional)" maxLength={200} />
      {err && <p className="field-error">{err}</p>}
      <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Sending…' : 'Send request'}</button>
    </form>
  );
}
