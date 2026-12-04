import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatedHeading, InstagramLink, PrimaryCta, Reveal, SectionHeading } from '../components/Layout';
import { Address, Envelope, Stamp } from '../components/Envelope';
import { Arch, Crescent, Flourish, ItemIcon, PaperCard, Ribbon, Sparkle, Sprig } from '../components/Art';
import { CollectionGallery, AvailabilityPill } from '../components/Gallery';
import { useFeatured, useFeaturedColour, useMeta, useSite } from '../lib/site';
import { pad3 } from '../lib/api';
import { FAQ, INSIDE, STEPS } from '../content';
import { PriceCard } from '../components/PriceCard';

function Hero() {
  const reduce = useReducedMotion();
  const colour = useFeaturedColour();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const yBack = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -60]);
  const yFront = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -120]);
  const [open, setOpen] = useState(false);
  useEffect(() => { const t = setTimeout(() => setOpen(true), reduce ? 0 : 1300); return () => clearTimeout(t); }, [reduce]);

  return (
    <section ref={ref} className="relative overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute left-1/2 top-[38%] h-[560px] w-[560px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(233,195,203,.45),transparent)] sm:left-[72%]" />
        <div className="absolute -left-40 top-10 h-[420px] w-[420px] rounded-full bg-[radial-gradient(closest-side,rgba(199,211,191,.35),transparent)]" />
      </div>
      <div className="container-page grid items-center gap-6 pb-14 pt-6 sm:pt-12 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:pb-24 lg:pt-16">
        <div className="relative z-10 text-center lg:text-left">
          <motion.p className="eyebrow" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }}>A monthly Islamic mail club · Abuja</motion.p>
          <AnimatedHeading text="A little letter, a lot of love." accent="love." className="display mt-5" />
          <motion.p
            className="lede mx-auto mt-6 max-w-[34rem] lg:mx-0"
            initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.75, duration: 0.8 }}
          >
            A monthly Islamic mail club bringing heartfelt letters, gentle reminders of Allah and little surprise goodies to Muslim sisters in Abuja.
          </motion.p>
          <motion.div
            className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start"
            initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.95, duration: 0.8 }}
          >
            <Link to="/join" className="btn btn-primary w-full sm:w-auto">Join the Mail Club</Link>
            <Link to="/whats-inside" className="btn btn-ghost w-full sm:w-auto">See What's Inside</Link>
          </motion.div>
          <HeroModeLine />
        </div>

        {/* Composition */}
        <div className="relative mx-auto aspect-[1/0.92] w-full max-w-[520px] lg:max-w-none" aria-hidden>
          <motion.div style={{ y: yBack }} className="absolute inset-0">
            <PaperCard className="drift absolute left-[2%] top-[14%] w-[30%] rotate-[-9deg] p-[3%]" style={{ ['--r' as any]: '-9deg' }} tint="#F7F1E7">
              <Arch className="mx-auto h-auto w-[55%] text-olive/70" />
              <div className="mx-auto mt-2 h-px w-2/3 bg-navy/15" /><div className="mx-auto mt-1.5 h-px w-1/2 bg-navy/10" />
            </PaperCard>
            <div className="float-b absolute right-[4%] top-[6%] w-[24%]" style={{ ['--r' as any]: '8deg' }}>
              <Envelope color="#C7D3BF" width="100%" seal={false} />
            </div>
            <div className="float-a absolute bottom-[6%] left-[6%] w-[22%]" style={{ ['--r' as any]: '-6deg', animationDelay: '-2s' }}>
              <Envelope color="#D5CBE3" width="100%" seal={false} />
            </div>
            <Sprig className="float-b absolute bottom-[10%] right-[6%] h-[22%] w-auto text-olive/70" style={{ ['--r' as any]: '12deg', animationDelay: '-4s' }} />
            <Sparkle className="float-a absolute left-[30%] top-[4%] h-6 w-6 text-rose/70" style={{ animationDelay: '-1s' }} />
            <Sparkle className="float-b absolute bottom-[28%] right-[2%] h-4 w-4 text-olive/70" />
            <Crescent className="float-a absolute right-[30%] top-[2%] h-7 w-7 text-navy/30" style={{ animationDelay: '-3s' }} />
          </motion.div>
          <motion.div style={{ y: yFront }} className="absolute inset-0 grid place-items-center">
            <motion.div
              className="w-[66%]"
              initial={reduce ? false : { opacity: 0, y: 40, rotate: -8 }} animate={{ opacity: 1, y: 0, rotate: 0 }}
              transition={{ duration: 1.2, delay: 0.25, ease: [0.22, 0.8, 0.26, 1] }}
            >
             <div className="float-a" style={{ ['--r' as any]: '-2deg' }}>
              <Envelope
                color={colour} open={open} width="100%"
                label={<Address to="Dear Sister," line="Abuja · with love" />}
                stamp={<Stamp color={colour} label="001" size={38} />}
                letter={
                  <div className="text-center">
                    <Flourish className="mx-auto h-2 w-16 text-rose" />
                    <p className="mt-2 font-serif text-[clamp(14px,3.8vw,21px)] italic leading-tight text-navy">Dear Sister,<br />begin again.</p>
                    <div className="mx-auto mt-2 h-px w-3/4 bg-navy/10" /><div className="mx-auto mt-1.5 h-px w-2/3 bg-navy/10" />
                  </div>
                }
              />
             </div>
            </motion.div>
          </motion.div>
          <Ribbon className="absolute bottom-[2%] left-1/2 h-10 w-16 -translate-x-1/2 text-rose/60" />
        </div>
      </div>
    </section>
  );
}

function HeroModeLine() {
  const { config } = useSite();
  if (!config) return <div className="mt-6 h-6" />;
  return (
    <p className="mt-6 text-[14px] text-navy/60">
      Now open · Collection 001, <Link to="/collections/dear-sister-begin-again" className="text-rose-deep underline-offset-4 hover:underline">Dear Sister, Begin Again</Link> · delivered across Abuja
    </p>
  );
}

function Intro() {
  return (
    <section className="container-page py-12 sm:py-24">
      <div className="mx-auto max-w-3xl text-center">
        <Reveal><Flourish className="mx-auto mb-8 h-3 w-40 text-rose/70" /></Reveal>
        <Reveal><p className="font-serif text-[clamp(1.6rem,5.2vw,2.6rem)] leading-[1.25] text-navy">
          Imagine receiving a letter from a Muslim friend — something personal, beautiful and <em className="text-rose-deep">carefully prepared</em>, just for you.
        </p></Reveal>
        <Reveal delay={0.1}><p className="lede mx-auto mt-6 max-w-2xl">That is what we make, every month. A little package to bring back the joy of real post — to help you pause, reflect, remember Allah, and keep something lovely.</p></Reveal>
        <Reveal delay={0.15}><p className="hand mt-6 text-[22px]">good things come in little envelopes</p></Reveal>
      </div>
    </section>
  );
}

function Inside() {
  return (
    <section className="relative bg-paper/70 py-12 sm:py-24">
      <div className="container-page">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <SectionHeading eyebrow="What's inside" title={<>Every month, a little <em className="text-rose-deep">something</em> for your heart</>} />
          <Reveal><Link to="/whats-inside" className="btn btn-ghost">See everything inside</Link></Reveal>
        </div>
        <div className="mt-10 grid gap-3 sm:grid-cols-3 sm:gap-5">
          {INSIDE.slice(0, 6).map((it, i) => (
            <Reveal key={it.name} delay={0.05 * i}>
              <div className="card-paper group h-full p-4 transition-transform duration-500 hover:-translate-y-1 sm:p-7">
                <div className="grid h-10 w-10 place-items-center rounded-full bg-stone/60 text-navy transition-colors duration-500 group-hover:bg-blush sm:h-12 sm:w-12"><ItemIcon kind={it.name} className="h-5 w-5 sm:h-6 sm:w-6" /></div>
                <h3 className="mt-4 text-[19px] leading-tight sm:text-[24px]">{it.name}</h3>
                <p className="mt-2 text-[13.5px] leading-snug text-navy/70 sm:text-[15.5px] sm:leading-relaxed">
                  <span className="sm:hidden">{it.short}</span><span className="hidden sm:inline">{it.detail}</span>
                </p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function Colours() {
  const { collections } = useSite();
  return (
    <section className="relative overflow-hidden py-12 sm:py-24">
      <div className="container-page">
        <SectionHeading center eyebrow="The monthly colour collection" title={<>A new envelope, a new <em className="text-rose-deep">colour</em>, every month</>}
          intro="A different colour every month, shown here in no particular order. Tap an envelope to open it." />
        <div className="mt-10">{collections ? <CollectionGallery collections={collections} compact /> : <div className="skeleton mx-auto h-[360px] max-w-3xl" />}</div>
      </div>
    </section>
  );
}

function How() {
  return (
    <section className="container-page py-12 sm:py-24">
      <SectionHeading eyebrow="How it works" title={<>Simple, <em className="text-rose-deep">gentle</em>, and made by hand</>} />
      <ol className="relative mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
        <div aria-hidden className="absolute left-[12%] right-[12%] top-[34px] hidden h-px border-t border-dashed border-navy/20 lg:block" />
        {STEPS.map((s, i) => (
          <Reveal key={s.n} delay={0.08 * i}>
            <li className="relative flex gap-4 lg:block">
              <span className="relative z-10 grid h-[68px] w-[68px] shrink-0 place-items-center rounded-full border border-stone bg-ivory font-serif text-[24px] text-rose-deep shadow-[var(--shadow-paper)]">{s.n}</span>
              <div className="lg:mt-5">
                <h3 className="text-[23px]">{s.title}</h3>
                <p className="mt-1.5 text-[15.5px] text-navy/70">{s.body}</p>
              </div>
            </li>
          </Reveal>
        ))}
      </ol>
    </section>
  );
}

function Featured() {
  const c = useFeatured();
  if (!c) return null;
  return (
    <section className="relative bg-[#F6EDEF] py-12 sm:py-24">
      <div className="container-page grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <Reveal>
          <div className="mx-auto w-full max-w-[420px] px-4">
            <Envelope color={c.colourHex} open headroom width="100%"
              letter={<div className="px-4 pt-3 text-center"><p className="hand text-[22px] leading-tight text-navy">Dear Sister,</p><p className="mt-1 text-[11px] uppercase tracking-[0.2em] text-navy/50">No. {pad3(c.number)}</p></div>} />
          </div>
        </Reveal>
        <div>
          <Reveal><div className="flex flex-wrap items-center gap-3"><span className="eyebrow">Featured edition · Collection {pad3(c.number)}</span><AvailabilityPill c={c} /></div></Reveal>
          <Reveal delay={0.05}><h2 className="h-section mt-4">{c.title}</h2></Reveal>
          <Reveal delay={0.1}><p className="lede mt-4">{c.theme}</p></Reveal>
          <Reveal delay={0.15}>
            <ul className="mt-6 grid gap-2 text-[15.5px] text-navy/80 sm:grid-cols-2">
              {c.contents.slice(0, 6).map(it => <li key={it.name} className="flex items-start gap-2"><Sparkle className="mt-1 h-3.5 w-3.5 shrink-0 text-rose" />{it.name}</li>)}
            </ul>
          </Reveal>
          <Reveal delay={0.2}>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to={`/collections/${c.slug}`} className="btn btn-primary">Discover Collection {pad3(c.number)}</Link>
              <PrimaryCtaIfDifferent />
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
function PrimaryCtaIfDifferent() {
  const { config } = useSite();
  return config ? <Link to="/join" className="btn btn-ghost">Join the Mail Club</Link> : null;
}

function Pricing() {
  return (
    <section className="container-page py-12 sm:py-24">
      <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
        <SectionHeading eyebrow="Joining the club" title={<>One little package, <em className="text-rose-deep">once a month</em></>}
          intro="Join the monthly club and receive every new colour, or order a single edition with no commitment. Made in small batches, with love." />
        <Reveal delay={0.1}><PriceCard /></Reveal>
      </div>
    </section>
  );
}

function StoryTeaser() {
  return (
    <section className="relative overflow-hidden bg-navy py-16 text-ivory sm:py-24">
      <Sprig className="absolute -right-6 bottom-0 h-64 w-auto text-ivory/10" />
      <div className="container-page grid items-center gap-10 lg:grid-cols-[1fr_1.2fr]">
        <Reveal>
          <div className="relative mx-auto w-full max-w-[340px] rotate-[-3deg]">
            <PaperCard className="p-7 text-navy" tint="#FBF7F0">
              <p className="hand text-[22px]">Dear Sister,</p>
              <p className="mt-3 font-serif text-[19px] italic leading-snug">"I keep letters from loved ones in a memory box — some almost ten years old."</p>
              <p className="hand mt-4 text-right text-[19px]">— Salma</p>
            </PaperCard>
          </div>
        </Reveal>
        <div>
          <Reveal><p className="eyebrow !text-blush/80">The story behind the mail club</p></Reveal>
          <Reveal delay={0.05}><h2 className="h-section mt-4 !text-ivory">From one sister <em className="text-blush">to another</em></h2></Reveal>
          <Reveal delay={0.1}><p className="mt-5 max-w-xl text-[17.5px] leading-relaxed text-ivory/80">Deen Corner Mail began with a love of handwritten letters, meaningful stationery and personal correspondence — and a wish for other Muslim sisters to feel the joy of receiving something made just for them.</p></Reveal>
          <Reveal delay={0.15}><Link to="/our-story" className="btn mt-8 border border-ivory/30 text-ivory hover:bg-ivory hover:text-navy">Read our story</Link></Reveal>
        </div>
      </div>
    </section>
  );
}

function FaqTeaser() {
  const items = [FAQ[0], FAQ[3], FAQ[6], FAQ[11]];
  return (
    <section className="container-page py-12 sm:py-24">
      <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <SectionHeading eyebrow="Questions" title={<>Little questions, <em className="text-rose-deep">honest</em> answers</>} />
          <Reveal><Link to="/faq" className="btn btn-ghost mt-8">All FAQs</Link></Reveal>
        </div>
        <Reveal><FaqList items={items} /></Reveal>
      </div>
    </section>
  );
}

export function FaqList({ items }: { items: { q: string; a: string }[] }) {
  return (
    <div className="divide-y divide-stone border-y border-stone">
      {items.map(f => (
        <details key={f.q} className="group py-1">
          <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 py-3 font-serif text-[21px] text-navy [&::-webkit-details-marker]:hidden">
            {f.q}
            <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-navy/15 font-sans text-[18px] text-navy/60 transition-transform duration-300 group-open:rotate-45">+</span>
          </summary>
          <p className="pb-5 pr-10 text-[16px] text-navy/75">{f.a}</p>
        </details>
      ))}
    </div>
  );
}

function FinalCta() {
  return (
    <section className="container-page pb-4 pt-8">
      <Reveal>
        <div className="relative overflow-hidden rounded-[28px] border border-stone bg-[linear-gradient(135deg,#F6E7EA,#F4EEE5_55%,#E9EEE4)] px-6 py-14 text-center sm:px-12 sm:py-20">
          <Sparkle className="float-a absolute left-[8%] top-[18%] h-6 w-6 text-rose/60" />
          <Crescent className="float-b absolute right-[9%] top-[14%] h-8 w-8 text-navy/25" />
          <Sprig className="absolute -bottom-4 left-[4%] h-32 w-auto text-olive/40" />
          <p className="hand text-[24px]">your next little letter awaits</p>
          <h2 className="h-section mx-auto mt-3 max-w-2xl">Something lovely for your heart, <em className="text-rose-deep">delivered with love</em>.</h2>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <PrimaryCta />
            <Link to="/collections" className="btn btn-ghost">Explore the collections</Link>
          </div>
          <p className="mt-8 text-[15px] text-navy/70">Follow along on Instagram · <InstagramLink className="font-medium text-rose-deep hover:underline" /></p>
        </div>
      </Reveal>
    </section>
  );
}

export default function Home() {
  useMeta('', 'Discover Deen Corner Mail, a monthly Islamic mail club for Muslim sisters in Abuja. Heartfelt letters, gentle reminders of Allah and little surprise goodies, delivered with love.');
  return (
    <>
      <Hero />
      <Intro />
      <Inside />
      <Colours />
      <How />
      <Featured />
      <Pricing />
      <StoryTeaser />
      <FaqTeaser />
      <FinalCta />
    </>
  );
}
