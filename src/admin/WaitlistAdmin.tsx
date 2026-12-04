import { useMemo, useState } from 'react';
import { api, fmtDate } from '../lib/api';
import type { AdminUser } from './Admin';
import { ErrorNote, Notice, PageTitle, Panel, Skeleton, btnGhost, btnPrimary, inputCls, useApi } from './ui';

export function WaitlistAdmin({ me }: { me: AdminUser }) {
  const [q, setQ] = useState(''); const [query, setQuery] = useState('');
  const { data, error, reload } = useApi<{ waitlist: any[] }>(`/api/admin/waitlist?q=${encodeURIComponent(query)}`);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState<{ t: 'ok' | 'warn'; m: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const rows = data?.waitlist ?? [];
  const uninvited = useMemo(() => rows.filter(r => !r.invited_at && !r.has_ordered), [rows]);
  const toggle = (id: string) => setSel(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  async function invite() {
    if (!confirm(`Send the "founding registration is open" email to ${sel.size} sister${sel.size > 1 ? 's' : ''}?`)) return;
    setBusy(true); setMsg(null);
    try {
      const r = await api<any>('/api/admin/waitlist/invite', { body: { ids: [...sel] } });
      setMsg({ t: r.notSent ? 'warn' : 'ok', m: `${r.sent} invitation${r.sent === 1 ? '' : 's'} sent.${r.notSent ? ` ${r.notSent} could not be sent — check Emails & payments log (is the email provider set up?).` : ''}${r.skippedAlreadyInvited ? ` ${r.skippedAlreadyInvited} were already invited.` : ''}` });
      setSel(new Set()); reload();
    } catch (e: any) { setMsg({ t: 'warn', m: e.message }); } finally { setBusy(false); }
  }

  return (
    <>
      <PageTitle title="Founding Sisters waitlist" sub={data ? `${rows.length} sister${rows.length === 1 ? '' : 's'} · ${uninvited.length} not yet invited` : undefined}
        actions={me.role === 'owner' && <a className={btnGhost} href="/api/admin/export/waitlist">⬇ Export CSV</a>} />
      {me.role === 'owner' && <ImportPanel onDone={reload} />}
      <form className="my-4 flex gap-2" onSubmit={e => { e.preventDefault(); setQuery(q.trim()); }}>
        <input className={inputCls} placeholder="Search name, email or WhatsApp" value={q} onChange={e => setQ(e.target.value)} aria-label="Search waitlist" /><button className={btnPrimary}>Search</button>
      </form>
      {me.role === 'owner' && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <button className={btnGhost} onClick={() => setSel(new Set(uninvited.map(r => r.id)))}>Select all not yet invited ({uninvited.length})</button>
          {sel.size > 0 && <><button className={btnPrimary} disabled={busy} onClick={invite}>{busy ? 'Sending…' : `Invite ${sel.size} selected`}</button><button className="text-[14px] text-navy/60" onClick={() => setSel(new Set())}>Clear</button></>}
        </div>
      )}
      {msg && <div className="mb-3"><Notice tone={msg.t}>{msg.m}</Notice></div>}
      <ErrorNote error={error} retry={reload} />
      {!data ? <Skeleton /> : rows.length === 0 ? <Panel><p className="py-8 text-center text-navy/60">No one yet. Import your existing Netlify Forms list above.</p></Panel> : (
        <div className="overflow-hidden rounded-2xl border border-stone bg-white">
          <ul className="divide-y divide-stone">
            {rows.map(r => (
              <li key={r.id} className="flex items-start gap-3 p-3 sm:items-center">
                {me.role === 'owner' && <input type="checkbox" className="mt-1 h-5 w-5 sm:mt-0" checked={sel.has(r.id)} onChange={() => toggle(r.id)} disabled={!!r.invited_at} aria-label={`Select ${r.name}`} />}
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-navy">{r.name} {r.has_ordered && <span className="ml-1 rounded-full bg-olive/15 px-2 py-0.5 text-[11.5px] text-olive-deep">has ordered</span>}{r.invited_at && <span className="ml-1 rounded-full bg-paper px-2 py-0.5 text-[11.5px] text-navy/60">invited {fmtDate(r.invited_at)}</span>}</p>
                  <p className="truncate text-[13px] text-navy/55">{r.email} · {r.whatsapp} · joined {fmtDate(r.joined_at)} · {r.source === 'netlify_forms_import' ? 'imported from old site' : r.source}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

function ImportPanel({ onDone }: { onDone: () => void }) {
  const [csv, setCsv] = useState(''); const [name, setName] = useState('');
  const [preview, setPreview] = useState<any>(null); const [result, setResult] = useState<any>(null); const [err, setErr] = useState('');
  async function run(dryRun: boolean) {
    setErr('');
    try { const r = await api<any>('/api/admin/waitlist/import', { body: { csv, dryRun } }); dryRun ? setPreview(r) : (setResult(r), setPreview(null), onDone()); }
    catch (e: any) { setErr(e.message); }
  }
  return (
    <Panel title="Import existing waitlist (from Netlify Forms)">
      <ol className="mb-4 list-decimal space-y-1 pl-5 text-[14px] text-navy/70">
        <li>In Netlify: your site → <strong>Forms</strong> → <strong>founding-waitlist</strong> → <strong>Download as CSV</strong>.</li>
        <li>Choose that file below and press <strong>Check file</strong>. Nothing is saved yet.</li>
        <li>If the numbers look right, press <strong>Import</strong>. Existing sisters are never overwritten or duplicated.</li>
      </ol>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <input type="file" accept=".csv,text/csv" className="text-[14px]" onChange={async e => { const f = e.target.files?.[0]; if (f) { setName(f.name); setCsv(await f.text()); setPreview(null); setResult(null); } }} />
        <button className={btnGhost} disabled={!csv} onClick={() => run(true)}>Check file</button>
        {preview && <button className={btnPrimary} onClick={() => run(false)}>Import {preview.inserted} new</button>}
      </div>
      {err && <p className="mt-3 text-[14px] text-[#A3405A]">{err}</p>}
      {preview && <div className="mt-3"><Notice>{name}: {preview.total} rows → <strong>{preview.inserted} new</strong>, {preview.duplicates} already on the list (skipped), {preview.invalid} invalid. {preview.problems?.length ? <span className="block text-[12.5px]">{preview.problems.join(' · ')}</span> : null}</Notice></div>}
      {result && <div className="mt-3"><Notice tone="ok">Imported {result.inserted} sisters. {result.duplicates} duplicates skipped. {result.invalid} invalid rows skipped.</Notice></div>}
    </Panel>
  );
}
