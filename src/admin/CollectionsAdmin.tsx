import { useState } from 'react';
import { api, naira, pad3 } from '../lib/api';
import type { AdminUser } from './Admin';
import { ErrorNote, Notice, PageTitle, Panel, Skeleton, btnGhost, btnPrimary, inputCls, useApi } from './ui';

const STATUSES: [string, string][] = [['draft', 'Draft (hidden)'], ['coming_soon', 'Coming soon'], ['available', 'Available to order'], ['sold_out', 'Sold out'], ['archived', 'Archived (hidden)']];

export function CollectionsAdmin({ me }: { me: AdminUser }) {
  const { data, error, reload } = useApi<{ collections: any[] }>('/api/admin/collections');
  const { data: inv } = useApi<{ inventory: any[] }>('/api/admin/inventory');
  const [editing, setEditing] = useState<any | null>(null);
  if (error) return <ErrorNote error={error} retry={reload} />;
  if (!data) return <Skeleton />;
  if (editing) return <Editor initial={editing} isNew={!editing.id} onClose={() => { setEditing(null); reload(); }} readOnly={me.role !== 'owner'} />;
  const nextNo = Math.max(0, ...data.collections.map(c => c.number)) + 1;
  return (
    <>
      <PageTitle title="Collections & stock" sub="Each monthly edition: its colour, theme, contents, price and how many packages are available."
        actions={me.role === 'owner' && <button className={btnPrimary} onClick={() => setEditing({ number: nextNo, slug: `collection-${pad3(nextNo)}`, title: `Collection ${pad3(nextNo)}`, theme: '', colour_name: '', colour_hex: '#E8DFD6', description: '', contents: [], images: [], price_kobo: 1500000, stock_limit: 0, status: 'draft', dispatch_window: '', production_note: '' })}>+ New collection</button>} />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {data.collections.map(c => {
          const s = inv?.inventory.find(i => i.id === c.id);
          return (
            <button key={c.id} onClick={() => setEditing(c)} className="overflow-hidden rounded-2xl border border-stone bg-white text-left hover:border-navy/30">
              <div className="h-16" style={{ background: c.colour_hex }} />
              <div className="p-4">
                <p className="text-[12px] uppercase tracking-wider text-navy/50">No. {pad3(c.number)} · {c.colour_name} · {STATUSES.find(x => x[0] === c.status)?.[1]}</p>
                <p className="mt-1 font-serif text-[22px] text-navy">{c.title}</p>
                <p className="mt-1 text-[13.5px] text-navy/60">{naira(c.price_kobo)} · stock {c.stock_limit}{s && ` · ${s.paid} sold · ${s.available} left`}</p>
              </div>
            </button>
          );
        })}
      </div>
    </>
  );
}

// Defined outside Editor so inputs keep focus while typing.
const L = ({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) => <label className="block"><span className="mb-1 block text-[13.5px] font-medium text-navy">{label}</span>{children}{hint && <span className="mt-1 block text-[12.5px] text-navy/50">{hint}</span>}</label>;

function Editor({ initial, isNew, onClose, readOnly }: { initial: any; isNew: boolean; onClose: () => void; readOnly: boolean }) {
  const [c, setC] = useState({ ...initial, price_naira: String(initial.price_kobo / 100), contentsText: (initial.contents || []).map((x: any) => x.detail ? `${x.name} — ${x.detail}` : x.name).join('\n'), imagesText: (initial.images || []).map((x: any) => `${x.src} | ${x.alt} | ${x.kind}`).join('\n') });
  const [err, setErr] = useState(''); const [saved, setSaved] = useState(false); const [busy, setBusy] = useState(false);
  const set = (k: string, v: any) => { setC((p: any) => ({ ...p, [k]: v })); setSaved(false); };
  async function save() {
    setErr(''); setBusy(true);
    const price = Math.round(Number(c.price_naira) * 100);
    const body = {
      number: Number(c.number), slug: c.slug.trim(), title: c.title.trim(), theme: c.theme.trim(), colour_name: c.colour_name.trim(), colour_hex: c.colour_hex,
      description: c.description.trim(), price_kobo: price, stock_limit: Number(c.stock_limit), status: c.status, dispatch_window: c.dispatch_window.trim(), production_note: c.production_note.trim(),
      contents: c.contentsText.split('\n').map((l: string) => l.trim()).filter(Boolean).map((l: string) => { const [name, ...d] = l.split(' — '); return { name: name.trim(), detail: d.join(' — ').trim() }; }),
      images: c.imagesText.split('\n').map((l: string) => l.trim()).filter(Boolean).map((l: string) => { const [src, alt = '', kind = 'illustration'] = l.split('|').map(x => x.trim()); return { src, alt, kind }; }),
    };
    try {
      if (isNew) await api('/api/admin/collections', { body }); else await api(`/api/admin/collections/${initial.id}`, { method: 'PUT', body });
      setSaved(true); if (isNew) onClose();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <>
      <button onClick={onClose} className="mb-3 text-[14px] text-navy/60">← All collections</button>
      <PageTitle title={isNew ? 'New collection' : `Edit No. ${pad3(initial.number)}`} />
      {readOnly && <div className="mb-4"><Notice>Only the owner can edit collections.</Notice></div>}
      <fieldset disabled={readOnly} className="grid gap-6 xl:grid-cols-2">
        <Panel title="Identity">
          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-3"><L label="Collection number"><input type="number" min={1} className={inputCls} value={c.number} onChange={e => set('number', e.target.value)} /></L><L label="Web address" hint={`/collections/${c.slug}`}><input className={inputCls} value={c.slug} onChange={e => set('slug', e.target.value.toLowerCase())} /></L></div>
            <L label="Title"><input className={inputCls} value={c.title} onChange={e => set('title', e.target.value)} /></L>
            <L label="Spiritual theme" hint="Leave empty to show “Theme revealed soon”."><textarea rows={2} className={inputCls} value={c.theme} onChange={e => set('theme', e.target.value)} /></L>
            <div className="grid grid-cols-[1fr_auto] gap-3"><L label="Colour name"><input className={inputCls} value={c.colour_name} onChange={e => set('colour_name', e.target.value)} /></L><L label="Colour"><input type="color" className="h-[46px] w-16 rounded-xl border border-stone" value={c.colour_hex} onChange={e => set('colour_hex', e.target.value.toUpperCase())} /></L></div>
            <L label="Description"><textarea rows={4} className={inputCls} value={c.description} onChange={e => set('description', e.target.value)} /></L>
          </div>
        </Panel>
        <Panel title="Selling">
          <div className="grid gap-4">
            <L label="Availability"><select className={inputCls} value={c.status} onChange={e => set('status', e.target.value)}>{STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></L>
            <div className="grid grid-cols-2 gap-3">
              <L label="Price (₦)" hint="Includes delivery in approved areas."><input type="number" min={100} step={100} className={inputCls} value={c.price_naira} onChange={e => set('price_naira', e.target.value)} /></L>
              <L label="Places / packages available" hint="How many sisters can get this edition (e.g. 20). Never shown publicly."><input type="number" min={0} className={inputCls} value={c.stock_limit} onChange={e => set('stock_limit', e.target.value)} /></L>
            </div>
            <L label="Dispatch window" hint="Only fill in once confirmed, e.g. “Dispatching 10–15 January 2027”."><input className={inputCls} value={c.dispatch_window} onChange={e => set('dispatch_window', e.target.value)} /></L>
            <L label="Production note" hint="Shown under the contents list."><input className={inputCls} value={c.production_note} onChange={e => set('production_note', e.target.value)} /></L>
            {c.status === 'available' && Number(c.stock_limit) === 0 && <Notice tone="warn">Stock limit is 0, so this will show as sold out.</Notice>}
          </div>
        </Panel>
        <Panel title="What's included">
          <L label="One item per line" hint="Format: Item name — short description"><textarea rows={8} className={`${inputCls} font-mono text-[13px]`} value={c.contentsText} onChange={e => set('contentsText', e.target.value)} /></L>
        </Panel>
        <Panel title="Images">
          <L label="One image per line" hint="Format: /images/file.jpg | description for screen readers | photo or illustration. Upload images into the site's public/images folder (see the admin guide). Use “photo” only for real product photographs.">
            <textarea rows={5} className={`${inputCls} font-mono text-[13px]`} value={c.imagesText} onChange={e => set('imagesText', e.target.value)} />
          </L>
        </Panel>
      </fieldset>
      {!readOnly && (
        <div className="sticky bottom-0 mt-6 flex flex-wrap items-center gap-3 border-t border-stone bg-[#F6F2EC]/95 py-4 backdrop-blur">
          <button className={btnPrimary} onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save collection'}</button>
          <button className={btnGhost} onClick={onClose}>Close</button>
          {saved && <span className="text-[14px] text-olive-deep">Saved ✓ — live on the website now.</span>}
          {err && <span role="alert" className="text-[14px] text-[#A3405A]">{err}</span>}
        </div>
      )}
    </>
  );
}
