import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, naira, pad3 } from '../lib/api';
import type { AdminUser } from './Admin';
import { ErrorNote, Notice, PageTitle, Panel, Skeleton, Stat, btnGhost, btnPrimary, inputCls, useApi } from './ui';

const MODE: Record<string, string> = { pre_launch: 'Mode 1 · Pre-launch', founding: 'Mode 2 · Founding edition', subscription_club: 'Mode 3 · Monthly club' };

/** This month's edition: how many places to sell, and a one-tap sold-out switch. */
function ThisMonth({ f, canEdit, onChange }: { f: any; canEdit: boolean; onChange: () => void }) {
  const [places, setPlaces] = useState(String(f.stock.limit));
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => setPlaces(String(f.stock.limit)), [f.stock.limit]);
  const soldOut = f.status === 'sold_out' || (f.status === 'available' && f.stock.limit > 0 && f.stock.available <= 0 && f.stock.reserved === 0);
  async function save(body: Record<string, unknown>, ok: string) {
    setBusy(true); setMsg(null);
    try { await api(`/api/admin/collections/${f.id}`, { method: 'PUT', body }); setMsg({ ok: true, text: ok }); onChange(); }
    catch (e: any) { setMsg({ ok: false, text: e.message }); } finally { setBusy(false); }
  }
  const n = Number(places);
  const valid = Number.isInteger(n) && n >= 0 && places.trim() !== '';
  return (
    <Panel className="mb-6" title={<span className="flex items-center gap-2"><span className="inline-block h-4 w-5 rounded-sm" style={{ background: f.colourHex }} />This month · No. {pad3(f.number)} {f.title}</span>}>
      <div className="grid gap-5 lg:grid-cols-[1fr_auto] lg:items-end">
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-xl bg-stone/40 px-2 py-3"><p className="font-serif text-[30px] leading-none text-navy">{f.stock.committed}</p><p className="mt-1 text-[12.5px] text-navy/60">sisters paid</p></div>
          <div className="rounded-xl bg-stone/40 px-2 py-3"><p className="font-serif text-[30px] leading-none text-navy">{f.stock.reserved}</p><p className="mt-1 text-[12.5px] text-navy/60">paying right now</p></div>
          <div className="rounded-xl bg-stone/40 px-2 py-3"><p className="font-serif text-[30px] leading-none text-navy">{f.status === 'sold_out' ? 0 : f.stock.available}</p><p className="mt-1 text-[12.5px] text-navy/60">places left</p></div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[14px] text-navy/70">
          {f.status === 'sold_out' ? <span className="rounded-full bg-[#FBE3E3] px-3 py-1 font-medium text-[#8A2B2B]">Showing as SOLD OUT</span>
            : f.status === 'available' ? <span className="rounded-full bg-olive/15 px-3 py-1 font-medium text-olive-deep">{soldOut ? 'Full — showing as sold out' : 'Open for orders'}</span>
            : <span className="rounded-full bg-stone px-3 py-1">Not on sale</span>}
        </div>
      </div>
      {canEdit && (
        <div className="mt-5 grid gap-4 border-t border-stone pt-5 sm:grid-cols-[1fr_auto]">
          <form className="flex flex-wrap items-end gap-2" onSubmit={e => { e.preventDefault(); if (valid) save({ stock_limit: n }, `Saved: ${n} places this month.`); }}>
            <label className="block min-w-[200px] flex-1"><span className="mb-1 block text-[13.5px] font-medium text-navy">How many sisters can join this month?</span>
              <input type="number" min={0} inputMode="numeric" className={inputCls} value={places} onChange={e => setPlaces(e.target.value)} /></label>
            <button className={btnPrimary} disabled={busy || !valid || n === f.stock.limit}>Save number</button>
          </form>
          <div className="flex items-end">
            {f.status === 'sold_out'
              ? <button className={btnPrimary} disabled={busy} onClick={() => save({ status: 'available' }, 'Re-opened for orders.')}>Re-open for orders</button>
              : <button className={btnGhost} disabled={busy} onClick={() => { if (confirm('Show this edition as SOLD OUT? Nobody new can order until you re-open it.')) save({ status: 'sold_out' }, 'Now showing as sold out.'); }}>Mark as sold out</button>}
          </div>
          <p className="text-[12.5px] text-navy/55 sm:col-span-2">The number is private: customers only see “available” or “sold out”. When this many have paid, the site shows sold out by itself. You can't set it lower than the number already paid.</p>
          {msg && <div className="sm:col-span-2"><Notice tone={msg.ok ? 'ok' : 'warn'}>{msg.text}</Notice></div>}
        </div>
      )}
    </Panel>
  );
}

export function Overview({ me }: { me: AdminUser }) {
  const { data: d, error, reload } = useApi<any>('/api/admin/overview');
  const { data: inv } = useApi<{ inventory: any[] }>('/api/admin/inventory');
  if (error) return <ErrorNote error={error} retry={reload} />;
  if (!d) return <Skeleton />;
  const f = d.featured;
  return (
    <>
      <PageTitle title={`Assalamu alaikum${me.role === 'owner' ? ', Salma' : ''}`} sub={<>Website is in <strong>{MODE[d.launchMode]}</strong>. {d.commerce.oneTime ? <>Orders are <strong className="text-olive-deep">open</strong>{d.commerce.testMode ? ' (Paystack TEST mode)' : ' (LIVE payments)'}.</> : <>Orders are <strong>closed</strong>.</>}</>} />
      <div className="mb-6 space-y-2">
        {d.needsReview > 0 && <Notice tone="warn"><strong>{d.needsReview} order{d.needsReview > 1 ? 's' : ''} need your review</strong> — usually a payment that arrived after stock ran out, or an amount mismatch. <Link to="/admin/orders?status=needs_review" className="underline">Review now</Link></Notice>}
        {d.failedWebhooks > 0 && <Notice tone="warn">{d.failedWebhooks} payment notification{d.failedWebhooks > 1 ? 's' : ''} failed to process. <Link to="/admin/system" className="underline">Open the payments log</Link></Notice>}
        {d.openAddressRequests > 0 && <Notice>{d.openAddressRequests} address change request{d.openAddressRequests > 1 ? 's' : ''} waiting. <Link to="/admin/customers" className="underline">View</Link></Notice>}
      </div>
      {f && <ThisMonth f={f} canEdit={me.role === 'owner'} onChange={reload} />}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Revenue collected" value={naira(d.revenueKobo)} hint="Verified Paystack payments, excl. refunds" />
        <Stat label="Paid orders" value={d.paidOrders} hint={`${d.pendingOrders} awaiting payment`} />
        <Stat label="Customers" value={d.customers} hint="With at least one paid order" />
        <Stat label="Waitlist" value={d.waitlist} hint={`${d.waitlistUninvited} not yet invited`} />
        <Stat label="To dispatch" value={d.upcomingDispatches} hint="Paid → ready for dispatch" tone={d.upcomingDispatches ? 'warn' : undefined} />
        {f && <Stat label={`No. ${pad3(f.number)} sold`} value={f.stock.committed} hint={`${f.title}`} />}
        {f && <Stat label="Available now" value={f.stock.limit === 0 ? '—' : f.stock.available} hint={f.stock.limit === 0 ? 'Set a stock limit in Collections' : `of ${f.stock.limit} · ${f.stock.reserved} held in checkout`} />}
        <Stat label="Needs review" value={d.needsReview} tone={d.needsReview ? 'warn' : undefined} />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <Panel title="Inventory by collection" actions={<Link to="/admin/collections" className="text-[14px] text-rose-deep">Edit stock →</Link>}>
          <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table className="w-full min-w-[560px] text-[14px]">
              <thead className="text-left text-[12px] uppercase tracking-wider text-navy/50"><tr><th className="py-2">Collection</th><th>Limit</th><th>Held</th><th>Paid</th><th>Packed</th><th>Sent</th><th>Delivered</th><th>Left</th></tr></thead>
              <tbody className="divide-y divide-stone">
                {inv?.inventory.map(r => (
                  <tr key={r.id}>
                    <td className="py-2.5"><span className="mr-2 inline-block h-3 w-4 rounded-sm align-middle" style={{ background: r.colour_hex }} />No. {pad3(r.number)} <span className="text-navy/50">{r.status.replace('_', ' ')}</span></td>
                    <td>{r.stock_limit}</td><td>{r.reserved}</td><td>{r.paid}</td><td>{r.packed}</td><td>{r.dispatched}</td><td>{r.delivered}</td><td className="font-medium">{r.available}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[12.5px] text-navy/50">“Held” = in someone's checkout right now (released automatically after the reservation time). Figures come straight from the database.</p>
        </Panel>
        <Panel title="Quick actions">
          <div className="grid gap-2">
            <Link className="rounded-xl border border-stone px-4 py-3 no-underline hover:border-navy/30" to="/admin/orders?status=to_fulfil">📦 Orders to prepare & dispatch</Link>
            <a className="rounded-xl border border-stone px-4 py-3 no-underline hover:border-navy/30" href="/api/admin/export/fulfilment">⬇ Download fulfilment list (CSV)</a>
            <Link className="rounded-xl border border-stone px-4 py-3 no-underline hover:border-navy/30" to="/admin/waitlist">✉ Waitlist & invitations</Link>
            {me.role === 'owner' && <Link className="rounded-xl border border-stone px-4 py-3 no-underline hover:border-navy/30" to="/admin/settings">⚙ Launch mode & website controls</Link>}
          </div>
        </Panel>
      </div>
    </>
  );
}
