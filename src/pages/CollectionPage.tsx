import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { api, naira, pad3 } from '../lib/api';
import type { Collection } from '../lib/types';
import { useMeta, useSite } from '../lib/site';
import { Reveal } from '../components/Layout';
import { Address, Envelope, Stamp, shade } from '../components/Envelope';
import { Crescent, Flourish, ItemIcon, Sparkle, Sprig } from '../components/Art';
import { AvailabilityPill } from '../components/Gallery';
import { ErrorBox } from './Collections';
import NotFound from './NotFound';

// Real product photos are added in Admin → Collections → Images. No placeholder imagery.
const FALLBACK_IMAGES: Record<string, { src: string; srcSet?: string; alt: string; kind: 'illustration' | 'photo' }[]> = {};

export default function CollectionPage() {
  const { slug = '' } = useParams();
  const { config } = useSite();
  const [c, setC] = useState<Collection | null>(null);
  const [err, setErr] = useState<{ status: number; message: string } | null>(null);
  const [n, setN] = useState(0);
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  useEffect(() => {
    setErr(null);
    api<{ collection: Collection }>(`/api/collections/${slug}`).then(r => setC(r.collection)).catch(e => setErr({ status: e.status, message: e.message }));
  }, [slug, n]);
  useEffect(() => { const t = setTimeout(() => setOpen(true), reduce ? 0 : 900); return () => clearTimeout(t); }, [reduce]);
  useMeta(c ? `Collection ${pad3(c.number)} — ${c.title}` : 'Collection', c ? `${c.title}: ${c.theme} A Deen Corner Mail edition for Muslim sisters in Abuja.` : undefined);

  if (err?.status === 404) return <NotFound />;
  if (err) return <div className="container-page py-20"><ErrorBox onRetry={() => setN(x => x + 1)} /></div>;
  if (!c) return <div className="container-page py-20"><div className="skeleton mx-auto h-[420px] max-w-4xl" /></div>;

  const images = c.images?.length ? c.images : FALLBACK_IMAGES[c.slug] ?? [];
  const tint = shade(c.colourHex, 0.6);
  const revealed = !!c.theme;
  const canBuy = config?.salesOpen && c.availability === 'available';

  return (
    <>
      <section className="relative overflow-hidden" style={{ background: `linear-gradient(180deg, ${tint}, var(--color-ivory))` }}>
        <Sprig className="absolute -left-4 top-10 hidden h-48 w-auto text-olive/30 sm:block" />
        <div className="container-page grid items-center gap-10 pb-16 pt-10 sm:pt-16 lg:grid-cols-[1fr_1fr]">
          <div>
            <Link to="/collections" className="text-[14px] text-navy/60 no-underline hover:text-navy">← All collections</Link>
            <div className="mt-6 flex flex-wrap items-center gap-3"><span className="eyebrow">Collection {pad3(c.number)} · Signature colour: {c.colourName}</span></div>
            <motion.h1 className="display mt-4 !text-[clamp(2.5rem,8.5vw,4.8rem)]" initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9 }}>
              {revealed ? c.title.split(', ').map((p, i, a) => <span key={i}>{i === a.length - 1 && a.length > 1 ? <em className="text-rose-deep">{p}</em> : p}{i < a.length - 1 ? ', ' : ''}</span>) : 'To be revealed'}
            </motion.h1>
            {revealed && <p className="lede mt-5 max-w-xl"><span className="font-medium text-navy">Theme · </span>{c.theme}</p>}
            <div className="mt-6"><AvailabilityPill c={c} /></div>
          </div>
          <div className="mx-auto w-full max-w-[300px] sm:max-w-[420px]">
            <Envelope headroom color={c.colourHex} open={open} width="100%"
              label={<Address to="Dear Sister," line={`Collection ${pad3(c.number)}`} />}
              stamp={<Stamp color={c.colourHex} label={pad3(c.number)} size={40} />}
              letter={<div className="text-center"><Crescent className="mx-auto h-5 w-5 text-rose" /><p className="mt-1 font-serif text-[clamp(15px,4vw,22px)] italic leading-tight">{revealed ? c.title : 'a future letter'}</p></div>} />
          </div>
        </div>
      </section>

      {revealed && (
        <>
          <section className="container-page grid gap-12 py-14 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
            <div>
              <Reveal><h2 className="h-section">The inspiration</h2></Reveal>
              <Reveal delay={0.05}><p className="lede mt-5">{c.description}</p></Reveal>
              {c.slug === 'dear-sister-begin-again' && (
                <Reveal delay={0.1}>
                  <blockquote className="relative mt-8 rounded-[22px] border border-stone bg-[#FFFDF9] p-7 sm:p-9">
                    <Flourish className="mb-4 h-3 w-28 text-rose" />
                    <p className="font-serif text-[21px] italic leading-snug text-navy sm:text-[24px]">
                      “Say, ‘O My servants who have transgressed against themselves, do not despair of the mercy of Allah. Indeed, Allah forgives all sins. Indeed, it is He who is the Forgiving, the Merciful.’”
                    </p>
                    <footer className="mt-4 text-[14px] text-navy/60">Qur'an, Surah az-Zumar 39:53 — Sahih International translation</footer>
                  </blockquote>
                </Reveal>
              )}

              {images.length > 0 && (
                <Reveal delay={0.1}>
                  <div className="mt-10 grid gap-4">
                    {images.map(img => (
                      <figure key={img.src}>
                        <div className="overflow-hidden rounded-[22px] shadow-[var(--shadow-lift)]">
                          <img src={img.src} srcSet={(img as any).srcSet} sizes="(min-width:1024px) 620px, 92vw" alt={img.alt} loading="lazy" className="w-full" />
                        </div>
                        <figcaption className="mt-2 text-center text-[12.5px] text-navy/55">{img.kind === 'photo' ? 'Product photograph.' : 'Illustrative concept — not product photography. Final items may differ.'}</figcaption>
                      </figure>
                    ))}
                  </div>
                </Reveal>
              )}
            </div>

            <aside className="lg:sticky lg:top-24 lg:self-start">
              <Reveal>
                <div className="card-paper p-7 sm:p-8">
                  <h2 className="text-[30px]">What's included</h2>
                  <ul className="mt-5 space-y-4">
                    {c.contents.map((it, i) => (
                      <li key={it.name} className="flex gap-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-navy" style={{ background: shade(c.colourHex, 0.35) }}><ItemIcon kind={it.name} className="h-4 w-4" /></span>
                        <div><p className="font-medium text-navy">{i + 1}. {it.name}</p>{it.detail && <p className="text-[14.5px] text-navy/65">{it.detail}</p>}</div>
                      </li>
                    ))}
                  </ul>
                  {c.productionNote && <p className="mt-5 rounded-xl bg-stone/50 px-4 py-3 text-[13.5px] text-navy/70">{c.productionNote}</p>}
                  <div className="rule my-6" />
                  <dl className="space-y-3 text-[15px]">
                    <div className="flex justify-between gap-4"><dt className="text-navy/60">Price</dt><dd className="font-serif text-[26px] leading-none text-navy">{naira(c.priceKobo)}</dd></div>
                    <div className="flex justify-between gap-4"><dt className="text-navy/60">Delivery</dt><dd className="text-right text-navy">Included within approved Abuja areas</dd></div>
                    <div className="flex justify-between gap-4"><dt className="text-navy/60">Dispatch</dt><dd className="text-right text-navy">{c.dispatchWindow || config?.dispatchInfo || 'To be confirmed — we\'ll share it before you pay'}</dd></div>
                  </dl>
                  <div className="mt-7">
                    {canBuy ? (
                      <>
                        <Link to={`/checkout/${c.slug}`} className="btn btn-primary w-full">Order this edition</Link>
                        <p className="mt-3 text-center text-[13px] text-navy/55">Secure payment with Paystack · no account needed</p>
                      </>
                    ) : c.availability === 'sold_out' || c.availability === 'all_reserved' ? (
                      <>
                        <p className="mb-3 text-center text-[15px] text-navy/75">{c.availability === 'sold_out' ? 'This edition is sold out — made in small batches.' : 'The last packages are being checked out right now. Please check back in a few minutes.'}</p>
                      </>
                    ) : <p className="text-center text-[14px] text-navy/60">Ordering is paused for a moment. Please try again shortly.</p>}
                  </div>
                </div>
              </Reveal>
              <p className="mt-4 flex items-center justify-center gap-2 text-[13px] text-navy/55"><Sparkle className="h-3.5 w-3.5 text-rose" />Made in small batches, with love</p>
            </aside>
          </section>
        </>
      )}
      {!revealed && (
        <section className="container-page py-16 text-center">
          <p className="lede mx-auto max-w-xl">This edition's theme will be shared closer to its release. Members of the monthly club receive it automatically.</p>
          <Link to="/join" className="btn btn-primary mt-6">Join the Mail Club</Link>
        </section>
      )}
    </>
  );
}
