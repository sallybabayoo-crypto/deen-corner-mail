import { AnimatedHeading, PrimaryCta, Reveal } from '../components/Layout';
import { FaqList } from './Home';
import { FAQ } from '../content';
import { useMeta, useSite } from '../lib/site';
import { Link } from 'react-router-dom';

export default function Faq() {
  useMeta('FAQ', 'Answers about Deen Corner Mail: what comes inside, pricing, Abuja delivery, one-time purchases, subscriptions, cancellations and address changes.');
  const { config } = useSite();
  const groups = [...new Set(FAQ.map(f => f.group))];
  return (
    <>
      <section className="container-page pt-10 text-center sm:pt-16">
        <p className="eyebrow">Frequently asked questions</p>
        <AnimatedHeading text="Little questions, honest answers." accent="honest" className="display mx-auto mt-5 max-w-3xl !text-[clamp(2.4rem,8vw,4.6rem)]" />
      </section>
      <section className="container-page mt-12 max-w-3xl space-y-12">
        {groups.map(g => (
          <Reveal key={g}><h2 className="eyebrow mb-4 !text-[12px]">{g}</h2><FaqList items={FAQ.filter(f => f.group === g)} /></Reveal>
        ))}
        <Reveal>
          <div className="rounded-[22px] bg-paper p-7 text-center">
            <h2 className="text-[28px]">Still wondering about something?</h2>
            <p className="mt-2 text-navy/70">{config?.supportContact ? <>Reach us at <strong>{config.supportContact}</strong>.</> : 'Reply to any email from us, and a real person will answer.'}</p>
            <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row"><PrimaryCta /><Link to="/policies/delivery" className="btn btn-ghost">Delivery policy</Link></div>
          </div>
        </Reveal>
      </section>
    </>
  );
}
