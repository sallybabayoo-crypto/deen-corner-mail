import { Link, useParams } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useMeta, useSite } from '../lib/site';
import NotFound from './NotFound';

// ⚠ DRAFTS FOR SALMA'S REVIEW. Items in [square brackets] need a decision.
// These are plain-language starting points, not legal advice. Have them reviewed
// (particularly the privacy notice against the Nigeria Data Protection Act 2023) before launch.

const Br = ({ children }: { children: ReactNode }) => <mark className="rounded bg-[#FFF4D6] px-1 text-[#6B4E00]">{children}</mark>;

const POLICIES: Record<string, { title: string; body: ReactNode }> = {
  privacy: {
    title: 'Privacy Policy',
    body: <>
      <p>Deen Corner Mail is run by Deen Corner Publishing, Abuja, Nigeria (“we”). This notice explains what personal information we collect, why, and your rights.</p>
      <h2>What we collect</h2>
      <ul>
        <li><strong>Founding Sisters list (earlier sign-ups):</strong> your name, email address and WhatsApp number.</li>
        <li><strong>Orders:</strong> your name, email, phone/WhatsApp number, delivery address and area, and any delivery notes you give us.</li>
        <li><strong>Payments:</strong> handled by Paystack. We never see or store your full card details. We receive a payment reference, amount, status and the last details Paystack shares with merchants.</li>
        <li><strong>Technical:</strong> a hashed (not readable) version of your IP address is used briefly to stop spam and abuse. Sign-in uses a secure cookie.</li>
      </ul>
      <h2>Why we use it</h2>
      <ul>
        <li>To let sisters who signed up early know that the club is open (you asked us to).</li>
        <li>To process, prepare and deliver your order, and send you order and delivery updates.</li>
        <li>To manage a subscription you chose, including renewal and cancellation notices.</li>
        <li>We only send marketing messages if you have opted in, and you can opt out anytime.</li>
      </ul>
      <h2>Who we share it with</h2>
      <p>Only with services that help us run the club: Paystack (payments), our website host and database provider, our email provider, and the delivery rider or courier who needs your name, phone and address to deliver your package. <Br>[List the exact providers you use, e.g. Netlify, Supabase, Resend, delivery company.]</Br> We never sell your information.</p>
      <h2>How long we keep it</h2>
      <p><Br>[Decide retention periods — e.g. order records for 6 years for accounting; early sign-up entries until you unsubscribe or 24 months of inactivity.]</Br></p>
      <h2>Your rights</h2>
      <p>Under the Nigeria Data Protection Act 2023 you may ask to access, correct or delete your personal information, object to processing, or withdraw consent. Contact us at <Br>[support email]</Br>. You may also complain to the Nigeria Data Protection Commission.</p>
      <h2>Security</h2>
      <p>Your data is stored in a private database that is not accessible from the public website. Payment secrets are kept on the server only. Access to customer data is limited to authorised staff.</p>
    </>,
  },
  terms: {
    title: 'Terms & Conditions',
    body: <>
      <p>These terms apply when you join the Mail Club or place an order with Deen Corner Mail.</p>
      <h2>Orders</h2>
      <ul>
        <li>Prices are in Nigerian Naira and are shown at checkout before you pay. The price includes delivery to the Abuja areas listed at checkout.</li>
        <li>Your order is confirmed only once our system has verified your payment with Paystack. You will receive an order number by email.</li>
        <li>Editions are made in small batches. Items shown in illustrations may differ slightly from the final product. Occasional surprise gifts are not guaranteed.</li>
      </ul>
      <h2>Monthly subscription (when available)</h2>
      <ul>
        <li>Only if you explicitly choose it: your card is charged the stated amount every month, on or around the date you first subscribed (from the 29th–31st, Paystack bills on the 28th).</li>
        <li>Each charge reserves that month's edition. Dispatch follows each edition's dispatch window, which may differ from your billing date.</li>
        <li>You can cancel future renewals anytime from My Account. Cancelling stops future charges; packages already paid for are still delivered.</li>
        <li>If a renewal payment fails, no package is reserved for that month and you'll be asked to update your card.</li>
      </ul>
      <h2>Contact</h2>
      <p><Br>[Support email / WhatsApp]</Br></p>
    </>,
  },
  delivery: {
    title: 'Delivery Policy',
    body: <>
      <h2>Where we deliver</h2>
      <p>We currently deliver only within the Abuja areas listed at checkout. We do not accept payment for addresses outside those areas. <Br>[Confirm the final list of areas and whether any area carries an extra fee.]</Br></p>
      <h2>When</h2>
      <p>Each edition has a dispatch window shown on its page and in your confirmation once confirmed. <Br>[Confirm typical delivery time after dispatch, e.g. 1–3 working days.]</Br> We'll email you when your package is dispatched.</p>
      <h2>Address changes</h2>
      <p>Request a change from My Account before dispatch. After dispatch, contact us as soon as possible — we'll do our best but can't guarantee a change.</p>
      <h2>Damaged or missing packages</h2>
      <p>Please contact us within <Br>[3]</Br> days of delivery with a photo. We'll arrange a replacement or refund for items damaged in transit or missing. <Br>[Confirm remedy.]</Br></p>
      <h2>Failed delivery</h2>
      <p><Br>[Decide: how many delivery attempts; what happens if the recipient can't be reached; any re-delivery fee.]</Br></p>
    </>,
  },
  refunds: {
    title: 'Refund & Cancellation Policy',
    body: <>
      <h2>One-time orders</h2>
      <p><Br>[Decide: can an order be cancelled for a full refund before production starts? After production starts, are refunds offered?]</Br></p>
      <h2>Subscriptions</h2>
      <p>You can cancel future renewals anytime from My Account. You won't be charged again. Payments already taken for an edition that is being prepared are <Br>[non-refundable / refundable until X]</Br>.</p>
      <h2>If we can't fulfil your order</h2>
      <p>If we ever take a payment we can't fulfil — for example, if a payment arrives after an edition has sold out — we will contact you and offer a full refund or a place in the next edition, whichever you prefer.</p>
      <h2>How refunds are paid</h2>
      <p>Refunds are returned to your original payment method through Paystack. <Br>[Confirm typical timeline, e.g. 5–10 working days depending on your bank.]</Br></p>
    </>,
  },
};

export default function Policy() {
  const { slug = '' } = useParams();
  const { config } = useSite();
  const p = POLICIES[slug];
  useMeta(p?.title ?? 'Policy');
  if (!p) return <NotFound />;
  return (
    <section className="container-page max-w-3xl pt-10 sm:pt-16">
      <p className="eyebrow">Policies</p>
      <h1 className="mt-4 text-[clamp(2.4rem,7vw,3.6rem)]">{p.title}</h1>
      {!config?.policiesApproved && (
        <div role="note" className="mt-6 rounded-2xl border border-[#E3B341] bg-[#FFF4D6] p-4 text-[14.5px] text-[#6B4E00]">
          <strong>Draft — under review.</strong> This policy hasn't been finalised yet. Highlighted items are still being decided. The final version will be published before orders open.
        </div>
      )}
      <div className="policy mt-8 space-y-4 text-[16.5px] leading-[1.8] text-navy/80 [&_h2]:mt-10 [&_h2]:text-[28px] [&_li]:mt-2 [&_ul]:list-disc [&_ul]:pl-6">{p.body}</div>
      <nav className="mt-14 flex flex-wrap gap-3 border-t border-stone pt-6 text-[14px]">
        {Object.entries(POLICIES).map(([k, v]) => <Link key={k} to={`/policies/${k}`} className={`rounded-full border px-4 py-2 no-underline ${k === slug ? 'border-navy bg-navy text-ivory' : 'border-stone text-navy/70 hover:border-navy/40'}`}>{v.title}</Link>)}
      </nav>
    </section>
  );
}
