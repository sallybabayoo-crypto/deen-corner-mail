import { Link } from 'react-router-dom';
import { useFeaturedColour } from '../lib/site';
import { AnimatedHeading, PrimaryCta, Reveal } from '../components/Layout';
import { ItemIcon, PaperCard, Sparkle, Sprig, Crescent, Flourish, Arch } from '../components/Art';
import { WaxSeal } from '../components/Envelope';
import { INSIDE } from '../content';
import { useMeta } from '../lib/site';

const TINTS = ['#F6E3E7', '#EEF1E8', '#EEE9F4', '#FAF2D9', '#E7EFF6', '#F4EEE5'];

/** A small illustrative "mock-up" of each item, drawn in CSS/SVG — clearly not a product photo. */
function Mock({ i }: { i: number }) {
  const colour = useFeaturedColour();
  switch (i) {
    case 0: return (
      <PaperCard className="mx-auto w-[78%] rotate-[-3deg] p-5" tint="#FFFDF8">
        <p className="hand text-[18px]">Dear Sister,</p>
        {[90, 80, 86, 60, 75].map((w, k) => <div key={k} className="mt-2 h-[2px] rounded bg-navy/12" style={{ width: w + '%' }} />)}
        <p className="hand mt-3 text-right text-[15px]">with love</p>
      </PaperCard>);
    case 1: return (
      <PaperCard className="mx-auto w-[62%] rotate-[2deg] px-5 py-6 text-center" tint="#FFFDF8">
        <Arch className="mx-auto h-14 w-auto text-olive" />
        <div className="mx-auto mt-3 h-[2px] w-3/4 bg-navy/12" /><div className="mx-auto mt-2 h-[2px] w-2/3 bg-navy/12" />
        <p className="mt-3 text-[10px] uppercase tracking-[0.2em] text-navy/45">verified reference</p>
      </PaperCard>);
    case 2: return (
      <div className="relative mx-auto h-[170px] w-[64px] rotate-[6deg] rounded-[4px] p-2 shadow-[var(--shadow-paper)]" style={{ background: colour }}>
        <div className="h-full rounded-[3px] border border-white/60 p-1 text-center"><Crescent className="mx-auto mt-3 h-5 w-5 text-white" /><Sprig className="mx-auto mt-6 h-16 w-auto text-white/80" /></div>
        <div className="absolute -top-8 left-1/2 h-10 w-px bg-rose" />
      </div>);
    case 3: return (
      <PaperCard className="mx-auto w-[74%] rotate-[-2deg] p-5" tint="#FFFDF8">
        <p className="font-serif text-[17px] italic text-navy">Reflection moments</p>
        {[1, 2, 3].map(k => <div key={k} className="mt-3 flex items-center gap-2"><span className="grid h-5 w-5 place-items-center rounded-full border border-navy/20 text-[10px]">{k}</span><div className="h-[2px] flex-1 bg-navy/12" /></div>)}
      </PaperCard>);
    case 4: return (
      <div className="relative mx-auto h-[150px] w-[78%]">
        {[colour, '#C7D3BF', '#D5CBE3', '#C6D8E8'].map((c, k) => <div key={k} className="absolute h-14 w-14 rounded-full border-4 border-white shadow-md" style={{ background: c, left: `${8 + k * 20}%`, top: `${(k % 2) * 40 + 10}%` }} />)}
        <Sparkle className="absolute right-2 top-2 h-6 w-6 text-rose" />
      </div>);
    default: return <div className="grid place-items-center py-4"><WaxSeal size={86} /></div>;
  }
}

export default function Inside() {
  useMeta("What's Inside", "A heartfelt letter, a Qur'anic reminder card and a few surprise goodies — what's inside each Deen Corner Mail edition.");
  return (
    <>
      <section className="container-page pb-6 pt-10 text-center sm:pt-16">
        <p className="eyebrow">What's inside</p>
        <AnimatedHeading text="Opened, read, used and kept." accent="kept." className="display mx-auto mt-5 max-w-3xl !text-[clamp(2.4rem,8vw,4.6rem)]" />
        <p className="lede mx-auto mt-6 max-w-2xl">Every edition is designed around one theme, in its own colour: a heartfelt letter, a Qur'anic reminder and a few surprise goodies, made to be opened slowly and kept.</p>
        <Flourish className="mx-auto mt-8 h-3 w-40 text-rose/70" />
      </section>
      <section className="container-page mt-10 space-y-6 sm:space-y-10">
        {INSIDE.map((it, i) => (
          <Reveal key={it.name}>
            <article className={`grid items-center gap-6 overflow-hidden rounded-[26px] border border-stone p-6 sm:grid-cols-2 sm:p-10 ${i % 2 ? 'sm:[&>*:first-child]:order-2' : ''}`} style={{ background: TINTS[i] }}>
              <div className="grid min-h-[200px] place-items-center"><Mock i={i === 2 ? 4 : i} /></div>
              <div>
                <div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-full bg-white/70 text-navy"><ItemIcon kind={it.name} className="h-5 w-5" /></span><span className="eyebrow">{String(i + 1).padStart(2, '0')}</span></div>
                <h2 className="mt-4 text-[clamp(1.9rem,6vw,2.6rem)]">{it.name}</h2>
                <p className="mt-3 text-[17px] text-navy/75">{it.detail}</p>
                {i === 2 && <p className="mt-3 text-[14px] italic text-navy/60">Different every month, always a surprise.</p>}
              </div>
            </article>
          </Reveal>
        ))}
        <p className="text-center text-[13px] text-navy/55">Illustrations show the style of each item — they are not product photographs.</p>
      </section>
      <section className="container-page mt-16 text-center">
        <Reveal>
          <p className="hand text-[22px]">made with intention, delivered with love</p>
          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link to="/collections/dear-sister-begin-again" className="btn btn-primary">See Collection 001</Link>
            <PrimaryCta className="!bg-transparent !text-navy !shadow-none border border-navy/20" />
          </div>
        </Reveal>
      </section>
    </>
  );
}
