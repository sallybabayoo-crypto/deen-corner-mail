import { AnimatedHeading, PrimaryCta, Reveal } from '../components/Layout';
import { Envelope, Stamp } from '../components/Envelope';
import { PaperCard, Ribbon, Sprig, Sparkle } from '../components/Art';
import { STEPS } from '../content';
import { useMeta } from '../lib/site';
import { Link } from 'react-router-dom';

const VISUALS = [
  <div key={0} className="w-[60%]"><Envelope color="#E9C3CB" width="100%" /></div>,
  <div key={1} className="relative h-[150px] w-[70%]"><PaperCard className="absolute left-0 top-4 h-28 w-24 rotate-[-8deg]" tint="#F6E3E7" /><PaperCard className="absolute left-[30%] top-0 h-32 w-24 rotate-[3deg] p-3" ><div className="h-[2px] w-full bg-navy/15" /><div className="mt-2 h-[2px] w-3/4 bg-navy/15" /></PaperCard><Ribbon className="absolute bottom-0 right-0 h-12 w-20 text-rose" /></div>,
  <div key={2} className="relative w-[64%]"><Envelope color="#C7D3BF" width="100%" stamp={<Stamp color="#C7D3BF" size={34} />} /><Sparkle className="float-a absolute -right-3 -top-3 h-6 w-6 text-olive" /></div>,
  <div key={3} className="w-[64%]"><Envelope headroom color="#D5CBE3" width="100%" open letter={<p className="hand text-center text-[16px]">open, reflect, keep</p>} /></div>,
];

export default function HowItWorks() {
  useMeta('How It Works', 'Join the club, we prepare your mail, happy mail arrives in Abuja — then open, reflect and keep. How Deen Corner Mail works.');
  return (
    <>
      <section className="container-page pt-10 text-center sm:pt-16">
        <p className="eyebrow">How it works</p>
        <AnimatedHeading text="Simple, from one sister to another." accent="another." className="display mx-auto mt-5 max-w-3xl !text-[clamp(2.4rem,8vw,4.6rem)]" />
      </section>
      <section className="container-page mt-12 space-y-5 sm:space-y-8">
        {STEPS.map((s, i) => (
          <Reveal key={s.n}>
            <div className={`card-paper grid items-center gap-6 p-6 sm:grid-cols-[1fr_1fr] sm:p-10 ${i % 2 ? 'sm:[&>*:first-child]:order-2' : ''}`}>
              <div className="grid min-h-[170px] place-items-center">{VISUALS[i]}</div>
              <div>
                <p className="font-serif text-[46px] leading-none text-rose-deep/80">{s.n}</p>
                <h2 className="mt-3 text-[clamp(1.9rem,6vw,2.6rem)]">Step {i + 1} — {s.title}</h2>
                <p className="mt-3 text-[17px] text-navy/75">{s.body}</p>
              </div>
            </div>
          </Reveal>
        ))}
      </section>
      <section className="container-page mt-16 grid gap-5 sm:grid-cols-3">
        {[
          ['Abuja only, for now', "We only take orders for areas we've confirmed we can deliver to."],
          ['No account needed', 'Check out as a guest. Sign in later with just your email to track your mail.'],
          ['Your choice of billing', 'Buy one edition at a time, or — when it opens — subscribe monthly and cancel anytime.'],
        ].map(([t, b]) => (
          <Reveal key={t}><div className="h-full rounded-[22px] bg-paper p-6"><h3 className="text-[23px]">{t}</h3><p className="mt-2 text-[15.5px] text-navy/70">{b}</p></div></Reveal>
        ))}
      </section>
      <section className="container-page mt-16 text-center">
        <Sprig className="mx-auto h-16 w-auto text-olive/60" />
        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row"><PrimaryCta /><Link to="/faq" className="btn btn-ghost">Read the FAQ</Link></div>
      </section>
    </>
  );
}
