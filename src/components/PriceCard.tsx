import { Link } from 'react-router-dom';
import { useFeatured, useSite } from '../lib/site';
import { naira } from '../lib/api';
import { WaxSeal } from './Envelope';

export function PriceCard() {
  const { config } = useSite();
  const c = useFeatured();
  const price = c?.priceKobo ?? 1_500_000;
  return (
    <div className="card-paper relative overflow-hidden p-7 sm:p-9">
      <div className="absolute right-6 top-6"><WaxSeal size={54} /></div>
      <p className="eyebrow">Per monthly edition</p>
      <p className="mt-3 font-serif text-[56px] leading-none text-navy">{naira(price)}</p>
      <p className="mt-2 text-[15px] text-navy/70">Includes delivery within our approved Abuja delivery areas.</p>
      <div className="rule my-6" />
      <dl className="grid gap-4 text-[15px]">
        <div className="flex items-start justify-between gap-4">
          <dt className="text-navy"><span className="font-medium">One-time edition</span><br /><span className="text-navy/60">Pay once. No automatic renewal.</span></dt>
          <dd className="shrink-0"><span className="pill border-olive/40 bg-olive/10 text-olive-deep">Open</span></dd>
        </div>
        <div className="flex items-start justify-between gap-4">
          <dt className="text-navy"><span className="font-medium">Monthly club</span><br /><span className="text-navy/60">Charged monthly only if you choose it. Cancel renewals anytime.</span></dt>
          <dd className="shrink-0">{config?.recurringOpen !== false ? <span className="pill border-olive/40 bg-olive/10 text-olive-deep">Open</span> : null}</dd>
        </div>
      </dl>
      <div className="mt-7">
        <Link to="/join" className="btn btn-primary w-full">Join the Mail Club</Link>
        <p className="mt-3 text-center text-[13px] text-navy/55">Secure payment with Paystack · card, bank transfer or USSD</p>
      </div>
    </div>
  );
}
