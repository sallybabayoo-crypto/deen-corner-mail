import { AnimatedHeading, Reveal } from '../components/Layout';
import { CollectionGallery, AvailabilityPill } from '../components/Gallery';
import { useMeta, useSite } from '../lib/site';
import { Link } from 'react-router-dom';
import { pad3 } from '../lib/api';
import { shade } from '../components/Envelope';

export default function Collections() {
  useMeta('Our Monthly Collections', 'A different colour and theme every month. Explore the Deen Corner Mail envelope collections, starting with Collection 001 — Dear Sister, Begin Again.');
  const { collections, error, reload } = useSite();
  return (
    <>
      <section className="container-page pt-10 text-center sm:pt-16">
        <p className="eyebrow">Our monthly collections</p>
        <AnimatedHeading text="A new envelope, every month." accent="envelope," className="display mx-auto mt-5 max-w-3xl !text-[clamp(2.4rem,8vw,4.6rem)]" />
        <p className="lede mx-auto mt-6 max-w-2xl">Every month comes in a different colour, with its own spiritual theme and its own little letter. Tap an envelope to open it.</p>
      </section>
      <section className="relative mt-10 overflow-x-clip py-10">
        <div className="container-page">
          {error ? <ErrorBox onRetry={reload} /> : collections ? <CollectionGallery collections={collections} /> : <div className="skeleton mx-auto h-[420px] max-w-4xl" />}
        </div>
      </section>
      {collections && (
        <section className="container-page mt-14">
          <h2 className="sr-only">All collections</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {collections.map((c, i) => (
              <Reveal key={c.number} delay={0.05 * i}>
                <div className="card-paper h-full overflow-hidden">
                  <div className="h-24" style={{ background: `linear-gradient(135deg, ${shade(c.colourHex, 0.15)}, ${c.colourHex})` }} />
                  <div className="p-5">
                    <p className="eyebrow !tracking-[0.2em]">{c.theme ? `No. ${pad3(c.number)} · ${c.colourName}` : 'A future month'}</p>
                    <h3 className="mt-2 text-[22px]">{c.theme ? c.title : 'A surprise colour'}</h3>
                    {c.theme && <div className="mt-3"><AvailabilityPill c={c} /></div>}
                    {c.theme && <Link to={`/collections/${c.slug}`} className="mt-4 inline-block text-[14px] text-rose-deep underline-offset-4 hover:underline">View collection →</Link>}
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
          <p className="mt-6 text-center text-[13px] text-navy/55">A different colour every month, shown here in no particular order. Each month's colour and theme are revealed when it's ready.</p>
        </section>
      )}
    </>
  );
}

export function ErrorBox({ onRetry, message }: { onRetry?: () => void; message?: string }) {
  return (
    <div className="card-paper mx-auto max-w-md p-8 text-center">
      <p className="font-serif text-[24px] text-navy">We couldn't load this just now.</p>
      <p className="mt-2 text-[15px] text-navy/70">{message || 'Please check your connection and try again.'}</p>
      {onRetry && <button onClick={onRetry} className="btn btn-ghost mt-5">Try again</button>}
    </div>
  );
}
