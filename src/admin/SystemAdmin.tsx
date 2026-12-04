import { api, fmtDateTime } from '../lib/api';
import type { AdminUser } from './Admin';
import { ErrorNote, PageTitle, Panel, Skeleton, btnGhost, useApi } from './ui';

const EMAIL_STATUS: Record<string, string> = { sent: 'Sent', failed: 'Failed', not_sent_no_provider: 'Not sent (no email provider)' };

export function SystemAdmin({ me }: { me: AdminUser }) {
  const emails = useApi<{ emails: any[] }>('/api/admin/emails');
  const hooks = useApi<{ events: any[] }>('/api/admin/webhooks');
  return (
    <>
      <PageTitle title="Emails & payments log" sub="A record of every email and every Paystack notification — useful when a customer asks “did it go through?”." />
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Emails">
          <ErrorNote error={emails.error} retry={emails.reload} />
          {!emails.data ? <Skeleton /> : emails.data.emails.length === 0 ? <p className="text-navy/60">No emails yet.</p> : (
            <ul className="divide-y divide-stone">
              {emails.data.emails.map(e => (
                <li key={e.id} className="flex items-start justify-between gap-3 py-2.5 text-[14px]">
                  <div className="min-w-0"><p className="truncate text-navy">{e.subject}</p><p className="truncate text-[12.5px] text-navy/50">{e.to_email} · {fmtDateTime(e.created_at)}</p>{e.error && <p className="text-[12.5px] text-[#A3405A]">{e.error}</p>}</div>
                  <div className="flex shrink-0 flex-col items-end gap-1"><span className={`rounded-full px-2 py-0.5 text-[11.5px] ${e.status === 'sent' ? 'bg-olive/15 text-olive-deep' : 'bg-[#FFF4D6] text-[#6B4E00]'}`}>{EMAIL_STATUS[e.status]}</span><a href={`/api/admin/emails/${e.id}`} target="_blank" rel="noreferrer" className="text-[12.5px] text-rose-deep">preview</a></div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Paystack notifications (webhooks)">
          <ErrorNote error={hooks.error} retry={hooks.reload} />
          {!hooks.data ? <Skeleton /> : hooks.data.events.length === 0 ? <p className="text-navy/60">No notifications received yet.</p> : (
            <ul className="divide-y divide-stone">
              {hooks.data.events.map(h => (
                <li key={h.id} className="flex items-start justify-between gap-3 py-2.5 text-[14px]">
                  <div className="min-w-0"><p className="text-navy">{h.event_type} {h.reference && <span className="text-navy/50">· {h.reference}</span>}</p><p className="text-[12.5px] text-navy/50">{fmtDateTime(h.received_at)} · {h.attempts} attempt{h.attempts === 1 ? '' : 's'}</p>{h.last_error && <p className="text-[12.5px] text-[#A3405A]">{h.last_error}</p>}</div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className={`rounded-full px-2 py-0.5 text-[11.5px] ${h.status === 'processed' ? 'bg-olive/15 text-olive-deep' : h.status === 'failed' ? 'bg-[#FBEFF2] text-[#8A3550]' : 'bg-paper text-navy/60'}`}>{h.status}</span>
                    {h.status === 'failed' && me.role === 'owner' && <button className="text-[12.5px] text-rose-deep underline" onClick={async () => { try { await api(`/api/admin/webhooks/${h.id}/retry`, { body: {} }); } catch { /* shown after reload */ } hooks.reload(); }}>retry</button>}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <button className={`${btnGhost} mt-3`} onClick={hooks.reload}>Refresh</button>
        </Panel>
      </div>
    </>
  );
}
