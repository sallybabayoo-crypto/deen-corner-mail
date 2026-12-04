import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, fmtDate, naira } from '../lib/api';
import { ErrorNote, Notice, PageTitle, Panel, Skeleton, StatusPill, btnGhost, btnPrimary, inputCls, useApi } from './ui';

export function Customers() {
  const [q, setQ] = useState(''); const [query, setQuery] = useState(''); const [zone, setZone] = useState('');
  const { data, error, reload } = useApi<{ customers: any[] }>(`/api/admin/customers?q=${encodeURIComponent(query)}&zone=${encodeURIComponent(zone)}`);
  const { data: zones } = useApi<{ zones: any[] }>('/api/admin/zones');
  const { data: reqs, reload: reloadReqs } = useApi<{ requests: any[] }>('/api/admin/address-requests');
  const open = reqs?.requests.filter(r => r.status === 'open') ?? [];
  async function decide(id: string, decision: 'apply' | 'decline') {
    try { await api(`/api/admin/address-requests/${id}`, { body: { decision } }); reloadReqs(); } catch (e: any) { alert(e.message); }
  }
  return (
    <>
      <PageTitle title="Customers" sub="Everyone who has started or completed an order." actions={<a className={btnGhost} href="/api/admin/export/customers">⬇ Export CSV</a>} />
      {open.length > 0 && (
        <Panel title="Address change requests" className="mb-6">
          <ul className="divide-y divide-stone">
            {open.map(r => (
              <li key={r.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-[14.5px]"><strong>{r.full_name}</strong> <span className="text-navy/50">{r.email}</span><br />→ {r.new_line}, {r.new_zone_name}{r.note && <span className="text-navy/60"> · “{r.note}”</span>}</div>
                <div className="flex gap-2"><button className={btnPrimary} onClick={() => decide(r.id, 'apply')}>Apply</button><button className={btnGhost} onClick={() => decide(r.id, 'decline')}>Decline</button></div>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[12.5px] text-navy/50">Applying updates the saved address and any orders not yet packed for dispatch. Please let the customer know.</p>
        </Panel>
      )}
      <form className="mb-4 flex flex-col gap-2 sm:flex-row" onSubmit={e => { e.preventDefault(); setQuery(q.trim()); }}>
        <input className={inputCls} placeholder="Search name, email or phone" value={q} onChange={e => setQ(e.target.value)} aria-label="Search customers" />
        <select className={`${inputCls} sm:w-56`} value={zone} onChange={e => setZone(e.target.value)} aria-label="Filter by area"><option value="">All areas</option>{zones?.zones.map(z => <option key={z.id}>{z.name}</option>)}</select>
        <button className={btnPrimary}>Search</button>
      </form>
      <ErrorNote error={error} retry={reload} />
      {!data ? <Skeleton /> : data.customers.length === 0 ? <Panel><p className="py-8 text-center text-navy/60">No customers yet.</p></Panel> : (
        <div className="space-y-2">
          {data.customers.map(c => (
            <Link key={c.id} to={`/admin/customers/${c.id}`} className="flex flex-col gap-1 rounded-2xl border border-stone bg-white p-4 no-underline hover:border-navy/30 sm:flex-row sm:items-center sm:justify-between">
              <div><p className="font-medium text-navy">{c.full_name} {c.possible_duplicates > 0 && <span className="ml-1 rounded-full bg-[#FFF4D6] px-2 py-0.5 text-[11.5px] text-[#6B4E00]">possible duplicate</span>}{c.on_waitlist && <span className="ml-1 rounded-full bg-blush/50 px-2 py-0.5 text-[11.5px] text-rose-deep">founding sister</span>}</p><p className="text-[13px] text-navy/55">{c.email} · {c.phone} · {c.zone_name ?? '—'}</p></div>
              <p className="text-[13.5px]"><span className="text-olive-deep">{c.paid_orders} paid</span>{c.unpaid_orders > 0 && <span className="text-navy/50"> · {c.unpaid_orders} unpaid</span>}</p>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}

export function CustomerDetail() {
  const { id = '' } = useParams();
  const { data, error, reload } = useApi<any>(`/api/admin/customers/${id}`);
  if (error) return <ErrorNote error={error} retry={reload} />;
  if (!data) return <Skeleton />;
  const c = data.customer;
  return (
    <>
      <Link to="/admin/customers" className="mb-3 inline-block text-[14px] text-navy/60">← Customers</Link>
      <PageTitle title={c.full_name} sub={<>{c.email} · {c.phone} · customer since {fmtDate(c.created_at)} · marketing emails: {c.marketing_consent ? 'yes' : 'no'}</>} />
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Orders">
          {data.orders.length === 0 ? <p className="text-navy/60">No orders.</p> : (
            <ul className="divide-y divide-stone">{data.orders.map((o: any) => (
              <li key={o.id}><Link to={`/admin/orders/${o.id}`} className="flex items-center justify-between gap-3 py-3 no-underline"><span>{o.order_number} · {o.collection_title}<br /><span className="text-[12.5px] text-navy/50">{fmtDate(o.created_at)} · {naira(o.amount_kobo)}</span></span><StatusPill s={o.status} /></Link></li>
            ))}</ul>
          )}
        </Panel>
        <div className="space-y-6">
          <Panel title="Addresses">{data.addresses.map((a: any, i: number) => <p key={i} className={`py-1.5 text-[14.5px] ${a.is_default ? '' : 'text-navy/45 line-through'}`}>{a.line}, {a.zone_name}{a.instructions && ` (${a.instructions})`}</p>)}</Panel>
          {data.subscriptions.length > 0 && <Panel title="Subscriptions">{data.subscriptions.map((s: any, i: number) => <p key={i} className="text-[14.5px]">{s.status} · {naira(s.amount_kobo)}/month · next {fmtDate(s.next_payment_date)} <span className="text-navy/45">{s.paystack_subscription_code}</span></p>)}</Panel>}
          <Notice>To protect privacy, share delivery details only with the rider or courier who needs them.</Notice>
        </div>
      </div>
    </>
  );
}
