import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Collection } from '../lib/types';
import { pad3 } from '../lib/api';
import { Address, Envelope, Stamp, shade } from './Envelope';
import { Crescent } from './Art';

export function AvailabilityPill({ c }: { c: Collection }) {
  const map: Record<string, [string, string]> = {
    available: ['Available now', 'border-olive/40 bg-olive/10 text-olive-deep'],
    all_reserved: ['All reserved right now', 'border-rose/40 bg-rose/10 text-rose-deep'],
    sold_out: ['Sold out', 'border-navy/20 bg-navy/5 text-navy/70'],
    coming_soon: ['Future edition', 'border-navy/15 bg-white/70 text-navy/70'],
  };
  const [label, cls] = map[c.availability] ?? map.coming_soon;
  return <span className={`pill ${cls}`}>{c.availability === 'available' && <span className="h-1.5 w-1.5 rounded-full bg-olive" />}{label}</span>;
}

/** Interactive envelope gallery: select an envelope → it opens, the theme appears and the backdrop warms to its colour. */
export function CollectionGallery({ collections, compact = false }: { collections: Collection[]; compact?: boolean }) {
  const [sel, setSel] = useState(0);
  const [opened, setOpened] = useState(false);
  const reduce = useReducedMotion();
  useEffect(() => {
    setOpened(false);
    const t = setTimeout(() => setOpened(true), reduce ? 0 : 420);
    return () => clearTimeout(t);
  }, [sel, reduce]);
  const c = collections[sel];
  if (!c) return null;
  const revealed = !!c.theme;
  return (
    <div className="relative">
      <motion.div
        aria-hidden className="pointer-events-none absolute -inset-x-[50vw] -inset-y-10 -z-10"
        animate={{ backgroundColor: shade(c.colourHex, 0.62) }} transition={{ duration: reduce ? 0 : 0.8 }}
      />
      {/* selector */}
      <div role="tablist" aria-label="Monthly collections" className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-3 pt-2 sm:mx-0 sm:justify-center sm:overflow-visible sm:px-0 [scrollbar-width:none]">
        {collections.map((col, i) => (
          <button
            key={col.number} role="tab" aria-selected={i === sel} aria-controls="collection-panel" onClick={() => setSel(i)}
            className={`group shrink-0 snap-center rounded-2xl px-2 pb-2 pt-3 text-center transition-[background-color,transform] duration-300 ${i === sel ? 'bg-white/80 shadow-[var(--shadow-paper)]' : 'hover:-translate-y-1 hover:bg-white/40'}`}
          >
            <span className="mx-auto block w-[74px] sm:w-[88px]">
              <span className="block aspect-[1.48] rounded-[4px] transition-transform duration-500 group-hover:-rotate-3" style={{ background: `linear-gradient(160deg, ${shade(col.colourHex, 0.08)}, ${shade(col.colourHex, -0.06)})`, boxShadow: '0 6px 14px -8px rgba(38,52,76,.45)', clipPath: 'none', position: 'relative' }}>
                <span className="absolute inset-x-0 top-0 h-[58%]" style={{ background: shade(col.colourHex, -0.08), clipPath: 'polygon(0 0,100% 0,50% 100%)' }} />
              </span>
            </span>
            <span className="mt-2 block font-serif text-[15px] text-navy">{col.theme ? `No. ${pad3(col.number)}` : 'Surprise'}</span>
            <span className="block text-[11.5px] text-navy/60">{col.theme ? col.colourName : 'a future month'}</span>
          </button>
        ))}
      </div>

      <div id="collection-panel" role="tabpanel" className={`mt-2 grid items-center gap-10 ${compact ? 'lg:grid-cols-[1fr_1fr]' : 'lg:grid-cols-[1.1fr_1fr]'} lg:gap-16`}>
        <div className="relative mx-auto w-full max-w-[300px] sm:max-w-[440px]">
          <Envelope
            headroom color={c.colourHex} open={opened} width="100%"
            label={<Address to="Dear Sister," line={revealed ? `Collection ${pad3(c.number)} · ${c.colourName}` : 'a future month · with love'} />}
            stamp={<Stamp color={c.colourHex} label={revealed ? pad3(c.number) : '?'} size={40} />}
            letter={
              <div className="text-center">
                <Crescent className="mx-auto h-5 w-5 text-rose" />
                <p className="mt-1 font-serif text-[clamp(15px,4.2vw,22px)] leading-tight">{revealed ? c.title : 'Something lovely is on its way'}</p>
                <p className="hand mt-1 text-[clamp(11px,3vw,15px)]">{revealed ? 'a little letter for you' : 'colour & theme revealed on release'}</p>
              </div>
            }
          />
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={c.number} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: reduce ? 0 : 0.45 }}>
            <div className="flex flex-wrap items-center gap-3">
              <span className="eyebrow">{revealed ? `Collection ${pad3(c.number)} · ${c.colourName}` : 'A future month'}</span>
              {revealed && <AvailabilityPill c={c} />}
            </div>
            <h3 className="mt-4 text-[clamp(2rem,7vw,3rem)]">{revealed ? c.title : <>To be <em className="text-rose-deep">revealed</em></>}</h3>
            {revealed ? (
              <>
                <p className="mt-4 text-[17px] text-navy-soft"><span className="font-medium text-navy">Theme:</span> {c.theme}</p>
                {!compact && c.description && <p className="mt-3 text-[16px] text-navy/75">{c.description}</p>}
                <Link to={`/collections/${c.slug}`} className="btn btn-primary mt-7">Open this collection</Link>
              </>
            ) : (
              <p className="mt-4 max-w-md text-[16.5px] text-navy/75">Every month comes in a different colour, with a new reminder. These are a few of the colours we love, in no particular order — each month's colour and theme are revealed when it's ready.</p>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
