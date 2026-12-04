import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, fmtDate, fmtDateTime, naira, pad3 } from '../lib/api';
import { ErrorNote, Notice, PageTitle, Panel, Skeleton, StatusPill, STATUS_LABEL, btnGhost, btnPrimary, inputCls, useApi } from './ui';

const FILTERS: [string, string][] = [['active', 'All active'], ['to_fulfil', 'To fulfil'], ['needs_review', 'Needs review'], ['pending_payment', 'Pending payment'], ['dispatched', 'Dispatched'], ['delivered', 'Delivered'], ['', 'Everything']];

export function Orders() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? 'active';
  const [q, setQ] = useState(params.get('q') ?? '');
  const zone = params.get('zone') ?? '';
  const qs = new URLSearchParams({ status, q: params.get('q') ?? '', zone }).toString();
  const { data, error, reload } = useApi<{ orders: any[] }>(`/api/admin/orders?${qs}`);
  const { data: zones } = useApi<{ zones: any[] }>('/api/admin/zones');
  const set = (k: string, v: string) => { const p = new URLSearchParams(params); v ? p.set(k, v) : p.delete(k); if (k === 'status' && !v) p.set('status', ''); setParams(p); };
  return (
    <>
      <PageTitle title="Orders" sub="Every order, with its payment and delivery status." actions={<a className={btnGhost} href="/api/admin/export/fulfilment">⬇ Fulfilment CSV</a>} />
      <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
        {FILTERS.map(([v, l]) => <button key={v} onClick={() => set('status', v)} className={`shrink-0 rounded-full px-3.5 py-2 text-[13.5px] ${status === v ? 'bg-navy text-ivory' : 'border border-stone bg-white text-navy/75'}`}>{l}</button>)}
      </div>
      <form className="mb-4 flex flex-col gap-2 sm:flex-row" onSubmit={e => { e.preventDefault(); set('q', q.trim()); }}>
        <input className={inputCls} placeholder="Search name, email, phone or order number" value={q} onChange={e => setQ(e.target.value)} aria-label="Search orders" />
        <select className={`${inputCls} sm:w-56`} value={zone} onChange={e => set('zone', e.target.value)} aria-label="Filter by area"><option value="">All areas</option>{zones?.zones.map(z => <option key={z.id}>{z.name}</option>)}</select>
        <button className={btnPrimary}>Search</button>
      </form>
      <ErrorNote error={error} retry={reload} />
      {!data ? <Skeleton /> : data.orders.length === 0 ? <Panel><p className="py-8 text-center text-navy/60">No orders match. {status !== '' && 'Try “Everything”.'}</p></Panel> : (
        <>
          {/* mobile: cards */}
          <div className="space-y-2 md:hidden">
            {data.orders.map(o => (
              <Link key={o.id} to={`/admin/orders/${o.id}`} className="block rounded-2xl border border-stone bg-white p-4 no-underline">
                <div className="flex items-center justify-between gap-2"><span className="font-medium text-navy">{o.full_name}</span><StatusPill s={o.status} /></div>
                <p className="mt-1 text-[13px] text-navy/60">{o.order_number} · No. {pad3(o.collection_number)} · {o.ship_zone} · {naira(o.amount_kobo)}</p>
              </Link>
            ))}
          </div>
          {/* desktop: table */}
          <div className="hidden overflow-hidden rounded-2xl border border-stone bg-white md:block">
            <table className="w-full text-[14px]">
              <thead className="bg-paper text-left text-[12px] uppercase tracking-wider text-navy/55"><tr><th className="p-3">Order</th><th>Customer</th><th>Edition</th><th>Area</th><th>Amount</th><th>Status</th><th>Created</th></tr></thead>
              <tbody className="divide-y divide-stone">
                {data.orders.map(o => (
                  <tr key={o.id} className="cursor-pointer hover:bg-paper/60" onClick={() => (location.href = `/admin/orders/${o.id}`)}>
                    <td className="p-3"><Link to={`/admin/orders/${o.id}`} className="font-medium text-navy">{o.order_number}</Link>{o.purchase_type !== 'one_time' && <span className="ml-1 text-[11px] text-navy/50">{o.purchase_type === 'renewal' ? 'renewal' : 'subscr.'}</span>}</td>
                    <td>{o.full_name}<br /><span className="text-[12.5px] text-navy/50">{o.email}</span></td>
                    <td><span className="mr-1.5 inline-block h-2.5 w-3.5 rounded-sm" style={{ background: o.colour_hex }} />No. {pad3(o.collection_number)}</td>
                    <td>{o.ship_zone}</td><td>{naira(o.amount_kobo)}</td><td><StatusPill s={o.status} /></td><td className="text-navy/60">{fmtDate(o.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[12.5px] text-navy/50">{data.orders.length} order{data.orders.length === 1 ? '' : 's'}</p>
        </>
      )}
    </>
  );
}

const NEXT_HELP: Record<string, string> = {
  preparing: 'Customer is emailed that their mail is being prepared.', packed: 'Internal step — no email.', ready_for_dispatch: 'Internal step — no email.',
  dispatched: 'Customer is emailed that it is on its way.', delivered: 'Customer is emailed that it has arrived.',
  cancelled: 'Stops fulfilment. If they paid, also refund them in your Paystack dashboard, then mark Refunded.',
  refunded: 'Only after you have issued the refund in the Paystack dashboard.', paid: 'Accept this order (uses one package from stock).',
};

export function OrderDetail() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const { data, error, reload } = useApi<any>(`/api/admin/orders/${id}`);
  const [to, setTo] = useState('');
  const [note, setNote] = useState('');
  const [notify, setNotify] = useState(true);
  const [method, setMethod] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: 'ok' | 'err'; m: string } | null>(null);
  const [adminNote, setAdminNote] = useState('');
  useEffect(() => { if (data) { setTo(data.allowedNext[0] ?? ''); setAdminNote(data.order.admin_note ?? ''); } }, [data]);
  if (error) return <ErrorNote error={error} retry={reload} />;
  if (!data) return <Skeleton />;
  const o = data.order;
  async function update(override = false) {
    if (['cancelled', 'refunded'].includes(to) && !confirm(`Mark ${o.order_number} as ${STATUS_LABEL[to]}?`)) return;
    setBusy(true); setMsg(null);
    try { await api(`/api/admin/orders/${id}/status`, { body: { status: to, note, notify, method, overrideStock: override } }); setNote(''); setMsg({ t: 'ok', m: `Updated to ${STATUS_LABEL[to]}.` }); reload(); }
    catch (e: any) { setMsg({ t: 'err', m: e.message }); } finally { setBusy(false); }
  }
  return (
    <>
      <button onClick={() => nav(-1)} className="mb-3 text-[14px] text-navy/60">← Back</button>
      <PageTitle title={o.order_number} sub={<>{fmtDateTime(o.created_at)} · {o.purchase_type.replace('_', ' ')} · <StatusPill s={o.status} /></>} />
      <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
        <div className="space-y-6">
          <Panel title="Delivery">
            <dl className="grid gap-2 text-[15px] sm:grid-cols-[140px_1fr]">
              <dt className="text-navy/55">Name</dt><dd>{o.ship_name}</dd>
              <dt className="text-navy/55">Phone</dt><dd><a href={`tel:${o.ship_phone}`}>{o.ship_phone}</a> · <a href={`https://wa.me/${o.ship_phone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer">WhatsApp</a></dd>
              <dt className="text-navy/55">Address</dt><dd>{o.ship_line}<br />{o.ship_zone}, Abuja</dd>
              {o.ship_instructions && <><dt className="text-navy/55">Note</dt><dd>{o.ship_instructions}</dd></>}
              <dt className="text-navy/55">Email</dt><dd>{o.email}</dd>
              <dt className="text-navy/55">Edition</dt><dd><span className="mr-1.5 inline-block h-2.5 w-3.5 rounded-sm" style={{ background: o.colour_hex }} />Collection {pad3(o.collection_number)} — {o.collection_title}</dd>
              <dt className="text-navy/55">Amount</dt><dd>{naira(o.amount_kobo)}</dd>
              {o.dispatched_at && <><dt className="text-navy/55">Dispatched</dt><dd>{fmtDateTime(o.dispatched_at)} {o.dispatch_method && `· ${o.dispatch_method}`}</dd></>}
              {o.delivered_at && <><dt className="text-navy/55">Delivered</dt><dd>{fmtDateTime(o.delivered_at)}</dd></>}
            </dl>
            <Link to={`/admin/customers/${o.customer_id}`} className="mt-4 inline-block text-[14px] text-rose-deep">View customer & history →</Link>
          </Panel>
          <Panel title="Update status">
            {data.allowedNext.length === 0 ? <p className="text-navy/60">{o.status === 'pending_payment' ? 'Waiting for payment — this updates automatically once Paystack confirms it.' : 'No further changes for this order.'}</p> : (
              <div className="space-y-3">
                {o.status === 'needs_review' && <Notice tone="warn">Paid, but needs your decision. Check the history below. Either accept it (if you can make one more package — raise the stock limit first), or refund it in Paystack and mark Refunded.</Notice>}
                <select className={inputCls} value={to} onChange={e => setTo(e.target.value)} aria-label="New status">{data.allowedNext.map((s: string) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select>
                {to && <p className="text-[13px] text-navy/60">{NEXT_HELP[to]}</p>}
                {to === 'dispatched' && <input className={inputCls} placeholder="Delivery method / rider (optional)" value={method} onChange={e => setMethod(e.target.value)} />}
                <input className={inputCls} placeholder="Note for the history (optional)" value={note} onChange={e => setNote(e.target.value)} />
                {['preparing', 'dispatched', 'delivered'].includes(to) && <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" checked={notify} onChange={e => setNotify(e.target.checked)} />Email the customer</label>}
                {msg && <Notice tone={msg.t === 'ok' ? 'ok' : 'warn'}>{msg.m}{msg.m.includes('override') && <button className="ml-2 underline" onClick={() => update(true)}>Override and accept anyway</button>}</Notice>}
                <button className={btnPrimary} disabled={busy || !to} onClick={() => update()}>{busy ? 'Saving…' : `Mark as ${STATUS_LABEL[to] ?? ''}`}</button>
              </div>
            )}
          </Panel>
          <Panel title="Private note">
            <textarea className={inputCls} rows={3} value={adminNote} onChange={e => setAdminNote(e.target.value)} placeholder="Only visible to admins" />
            <button className={`${btnGhost} mt-2`} onClick={async () => { await api(`/api/admin/orders/${id}/note`, { body: { note: adminNote } }); reload(); }}>Save note</button>
          </Panel>
        </div>
        <div className="space-y-6">
          <Panel title="Payment">
            {data.payments.length === 0 ? <p className="text-navy/60">No verified payment yet.</p> : data.payments.map((p: any) => (
              <dl key={p.reference} className="grid grid-cols-[120px_1fr] gap-1.5 text-[14px]">
                <dt className="text-navy/55">Reference</dt><dd className="break-all">{p.reference}</dd>
                <dt className="text-navy/55">Amount</dt><dd>{naira(p.amount_kobo)} {p.currency}</dd>
                <dt className="text-navy/55">Status</dt><dd>{p.status} · {p.channel}</dd>
                <dt className="text-navy/55">Paid</dt><dd>{fmtDateTime(p.paid_at)}</dd>
                <dt className="text-navy/55">Verified via</dt><dd>{p.verified_via === 'verify_api' ? 'Paystack verify API' : 'Webhook + verify API'}</dd>
              </dl>
            ))}
            <p className="mt-3 text-[12.5px] text-navy/50">Paystack reference: {o.reference}</p>
          </Panel>
          <Panel title="History">
            <ol className="space-y-3 border-l border-stone pl-4">
              {data.events.map((e: any, i: number) => (
                <li key={i} className="relative text-[14px]">
                  <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-rose" />
                  <p className="text-navy">{e.to_status ? <>{e.from_status ? `${STATUS_LABEL[e.from_status] ?? e.from_status} → ` : ''}<strong>{STATUS_LABEL[e.to_status] ?? e.to_status}</strong></> : e.note}</p>
                  {e.to_status && e.note && <p className="text-navy/65">{e.note}</p>}
                  <p className="text-[12px] text-navy/45">{fmtDateTime(e.created_at)} · {e.actor}</p>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>
    </>
  );
}
