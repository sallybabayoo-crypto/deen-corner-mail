import { AnimatedHeading, InstagramLink, PrimaryCta, Reveal } from '../components/Layout';
import { Flourish, PaperCard, Sprig } from '../components/Art';
import { Envelope } from '../components/Envelope';
import { STORY } from '../content';
import { useMeta } from '../lib/site';

// To add Salma's photograph: save it as public/images/salma.jpg (unedited) and set FOUNDER_PHOTO below.
const FOUNDER_PHOTO: string | null = null;

export default function Story() {
  useMeta('Our Story', "Why Salma started Deen Corner Mail: a memory box of letters, a love of stationery, and a wish to remind Muslim sisters of Allah — one little letter at a time.");
  return (
    <>
      <section className="container-page pt-10 text-center sm:pt-16">
        <p className="eyebrow">Our story</p>
        <AnimatedHeading text={STORY.heading} accent="memory box." className="display mx-auto mt-5 max-w-3xl !text-[clamp(2.4rem,8vw,4.6rem)]" />
      </section>
      <section className="container-page mt-12 grid items-start gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <Reveal>
          <div className="relative mx-auto max-w-[380px]">
            {FOUNDER_PHOTO ? (
              <figure className="rotate-[-2deg] bg-white p-3 pb-12 shadow-[var(--shadow-lift)]">
                <img src={FOUNDER_PHOTO} alt="Salma, founder of Deen Corner Mail" className="w-full" loading="lazy" />
                <figcaption className="hand absolute bottom-3 left-0 right-0 text-center text-[19px]">Salma, founder</figcaption>
              </figure>
            ) : (
              <div className="relative aspect-[4/5]">
                {/* a memory box of letters */}
                <div className="absolute inset-x-[6%] bottom-0 h-[42%] rounded-[10px] bg-[#E8DFD6] shadow-[var(--shadow-lift)]" />
                <div className="float-a absolute left-[10%] top-[8%] w-[56%]" style={{ ['--r' as any]: '-8deg' }}><Envelope color="#E9C3CB" width="100%" seal={false} /></div>
                <div className="float-b absolute right-[6%] top-[20%] w-[50%]" style={{ ['--r' as any]: '7deg' }}><Envelope color="#C6D8E8" width="100%" seal={false} /></div>
                <PaperCard className="drift absolute left-[22%] top-[36%] w-[52%] p-4" style={{ ['--r' as any]: '3deg' }}><p className="hand text-[16px]">jazakillahu khayran for always…</p><div className="mt-2 h-[2px] w-3/4 bg-navy/10" /></PaperCard>
                <div className="absolute inset-x-[6%] bottom-0 grid h-[30%] place-items-center rounded-b-[10px] bg-[#DCCFC2]"><span className="hand text-[20px] text-navy/60">memory box</span></div>
              </div>
            )}
          </div>
        </Reveal>
        <div className="max-w-[640px]">
          {STORY.paragraphs.map((p, i) => (
            <Reveal key={i} delay={0.03 * i}>
              <p className={i === 0 ? 'font-serif text-[28px] text-navy' : 'mt-5 text-[18px] leading-[1.8] text-navy/80'}>{p}</p>
            </Reveal>
          ))}
          <Reveal><p className="hand mt-8 text-[28px]">{STORY.signoff}</p></Reveal>
          <Reveal><Flourish className="mt-8 h-3 w-40 text-rose/70" /></Reveal>
        </div>
      </section>
      <section className="container-page mt-20 text-center">
        <Sprig className="mx-auto h-16 w-auto text-olive/60" />
        <p className="lede mx-auto mt-4 max-w-xl">If this sounds like something your heart would love, we'd be honoured to write to you.</p>
        <PrimaryCta className="mt-6" />
        <p className="mt-6 text-[15px] text-navy/70">Say salaam on Instagram · <InstagramLink className="font-medium text-rose-deep hover:underline" /></p>
      </section>
    </>
  );
}
