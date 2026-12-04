import type { Db } from './db';
import { env } from './env';

// Transactional email. Uses Resend (https://resend.com) when RESEND_API_KEY + EMAIL_FROM are set,
// otherwise the message is stored in email_log with status 'not_sent_no_provider' so nothing is
// silently claimed as "sent". Every send is logged; a dedupe key stops double-sending.

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
export const naira = (kobo: number) => '₦' + (kobo / 100).toLocaleString('en-NG', { maximumFractionDigits: 0 });

function layout(opts: { preheader: string; heading: string; body: string; cta?: { label: string; href: string }; footnote?: string }) {
  const cta = opts.cta
    ? `<p style="margin:28px 0 8px"><a href="${esc(opts.cta.href)}" style="background:#26344C;color:#FAF7F2;text-decoration:none;padding:13px 26px;border-radius:999px;font-family:Helvetica,Arial,sans-serif;font-size:14px;letter-spacing:.04em;display:inline-block">${esc(opts.cta.label)}</a></p>`
    : '';
  return `<!doctype html><html><body style="margin:0;background:#F3EEE6;padding:24px 12px">
<span style="display:none;max-height:0;overflow:hidden">${esc(opts.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" style="max-width:560px;background:#FAF7F2;border-radius:18px;border:1px solid #E8DFD6" cellpadding="0" cellspacing="0">
<tr><td style="padding:30px 32px 6px;text-align:center;font-family:Georgia,'Times New Roman',serif;color:#26344C">
  <div style="font-size:12px;letter-spacing:.32em;color:#7D856D;text-transform:uppercase">Deen Corner Mail</div>
  <div style="height:1px;background:#E8DFD6;margin:16px auto 0;width:64px"></div>
</td></tr>
<tr><td style="padding:18px 32px 8px;font-family:Georgia,'Times New Roman',serif;color:#26344C">
  <h1 style="font-weight:normal;font-size:28px;line-height:1.2;margin:0 0 14px">${opts.heading}</h1>
  <div style="font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.65;color:#3a4458">${opts.body}</div>
  ${cta}
</td></tr>
<tr><td style="padding:22px 32px 30px;font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#7a7f88">
  ${opts.footnote ? `<p style="margin:0 0 10px">${opts.footnote}</p>` : ''}
  <p style="margin:0;font-family:Georgia,serif;font-style:italic;color:#B67F93;font-size:14px">A little letter, a lot of love.</p>
  <p style="margin:6px 0 0">Deen Corner Mail · Abuja, Nigeria · a Deen Corner Co. creation</p>
</td></tr></table></td></tr></table></body></html>`;
}

function supportLine(contact: string) {
  return contact ? `Questions? Reach us at ${esc(contact)}.` : 'Questions? Simply reply to this email.';
}

export interface OrderSummary {
  order_number: string; collection_title: string; amount_kobo: number; ship_zone: string;
  ship_line: string; purchase_type: string; first_name: string; link?: string; dispatch_info?: string;
}

const maskedAddress = (line: string, zone: string) => {
  const first = line.split(/[,\n]/)[0].trim();
  return esc((first.length > 28 ? first.slice(0, 26) + '…' : first) + ', ' + zone + ', Abuja');
};

export const templates = {
  sign_in(p: { link: string; purpose: 'account' | 'admin' }) {
    return {
      subject: p.purpose === 'admin' ? 'Your Deen Corner Mail admin sign-in link' : 'Your sign-in link for Deen Corner Mail',
      html: layout({
        preheader: 'Your secure sign-in link (valid for 20 minutes).',
        heading: 'Here is your <em>sign-in</em> link',
        body: `<p>Tap the button below to sign in. The link works once and expires in 20 minutes.</p><p>If you didn't ask for this, you can safely ignore this email.</p>`,
        cta: { label: 'Sign in securely', href: p.link },
      }),
    };
  },
  waitlist_confirmation(p: { name: string; contact: string }) {
    return {
      subject: "You're on the Founding Sisters list ♡",
      html: layout({
        preheader: 'Jazakillahu khayran for joining the Founding Sisters waitlist.',
        heading: `Dear ${esc(p.name)}, <em>you're on the list.</em>`,
        body: `<p>Jazakillahu khayran for joining the Deen Corner Mail Founding Sisters waitlist.</p>
<p>Joining is free. It doesn't reserve a paid package, and we will never charge you because you joined. When founding registration opens, you'll be among the first to hear, in sha Allah.</p>
<p>Until then — something lovely is being prepared for your heart.</p>`,
        footnote: supportLine(p.contact),
      }),
    };
  },
  registration_open(p: { name: string; link: string; contact: string }) {
    return {
      subject: 'Founding registration is open ♡',
      html: layout({
        preheader: 'Our first collection, Dear Sister, Begin Again, is ready to order.',
        heading: `Dear ${esc(p.name)}, your little letter <em>awaits.</em>`,
        body: `<p>You joined our Founding Sisters waitlist, so we wanted you to hear first: founding registration for <strong>Collection 001 — Dear Sister, Begin Again</strong> is now open.</p>
<p>We are making a small batch with care. Ordering is entirely optional — there is no obligation from joining the list.</p>`,
        cta: { label: 'See the first collection', href: p.link },
        footnote: supportLine(p.contact),
      }),
    };
  },
  order_confirmed(o: OrderSummary & { contact: string }) {
    const recurring = o.purchase_type === 'subscription'
      ? `<p>You chose the monthly club. Your card will be charged ${naira(o.amount_kobo)} each month until you cancel — you can cancel future renewals anytime from your account.</p>` : '';
    return {
      subject: `Order ${o.order_number} confirmed — ${o.collection_title}`,
      html: layout({
        preheader: `Payment confirmed for ${o.collection_title}.`,
        heading: `Your little letter is <em>on its way to being made.</em>`,
        body: `<p>Dear ${esc(o.first_name)}, alhamdulillah — your payment has been confirmed.</p>
<table role="presentation" style="width:100%;font-size:14px;border-collapse:collapse;margin:14px 0">
<tr><td style="padding:6px 0;color:#7a7f88">Order</td><td style="text-align:right">${esc(o.order_number)}</td></tr>
<tr><td style="padding:6px 0;color:#7a7f88">Edition</td><td style="text-align:right">${esc(o.collection_title)}</td></tr>
<tr><td style="padding:6px 0;color:#7a7f88">Amount paid</td><td style="text-align:right">${naira(o.amount_kobo)}</td></tr>
<tr><td style="padding:6px 0;color:#7a7f88">Delivering to</td><td style="text-align:right">${maskedAddress(o.ship_line, o.ship_zone)}</td></tr>
</table>
${o.dispatch_info ? `<p><strong>Dispatch:</strong> ${esc(o.dispatch_info)}</p>` : `<p>We'll email you as soon as your package is dispatched.</p>`}
${recurring}`,
        cta: o.link ? { label: 'View your order', href: o.link } : undefined,
        footnote: supportLine(o.contact),
      }),
    };
  },
  payment_pending(o: { first_name: string; order_number: string; link?: string; contact: string }) {
    return {
      subject: `We're still confirming payment for ${o.order_number}`,
      html: layout({
        preheader: 'Please do not pay again.',
        heading: 'Your payment is <em>still being confirmed</em>',
        body: `<p>Dear ${esc(o.first_name)}, we haven't received final confirmation from our payment provider yet. This can happen with bank transfers or slow networks.</p><p><strong>Please don't pay again.</strong> We'll email you as soon as it's confirmed.</p>`,
        cta: o.link ? { label: 'Check order status', href: o.link } : undefined,
        footnote: supportLine(o.contact),
      }),
    };
  },
  payment_failed(o: { first_name: string; link: string; contact: string }) {
    return {
      subject: 'Your payment did not go through',
      html: layout({
        preheader: 'No money was taken for this attempt.',
        heading: 'Your payment <em>didn\'t go through</em>',
        body: `<p>Dear ${esc(o.first_name)}, the payment attempt wasn't successful, so no order was placed. If you'd still like your little letter, you're welcome to try again.</p>`,
        cta: { label: 'Try again', href: o.link },
        footnote: supportLine(o.contact),
      }),
    };
  },
  order_status(o: { first_name: string; order_number: string; status: 'preparing' | 'dispatched' | 'delivered'; link?: string; contact: string }) {
    const copy = {
      preparing: ['Your mail is being prepared', 'We are curating, printing and packing your little package with care.'],
      dispatched: ['Your happy mail is on its way', 'Your package has left our hands and is on its way to you, in sha Allah.'],
      delivered: ['Your little letter has arrived', 'Your package has been delivered. We hope it brings a smile — open, reflect and keep.'],
    }[o.status];
    return {
      subject: `${copy[0]} · ${o.order_number}`,
      html: layout({
        preheader: copy[1],
        heading: copy[0].replace(/(\w+)$/, '<em>$1</em>'),
        body: `<p>Dear ${esc(o.first_name)},</p><p>${copy[1]}</p>${o.status === 'delivered' ? '<p>If anything arrived damaged or missing, please contact us within a few days so we can help.</p>' : ''}`,
        cta: o.link ? { label: 'View your order', href: o.link } : undefined,
        footnote: supportLine(o.contact),
      }),
    };
  },
  renewal_confirmed(o: OrderSummary & { contact: string }) {
    return {
      subject: `Monthly renewal confirmed — ${o.collection_title}`,
      html: layout({
        preheader: 'Your monthly club payment was successful.',
        heading: 'Your next little letter is <em>reserved</em>',
        body: `<p>Dear ${esc(o.first_name)}, your monthly payment of ${naira(o.amount_kobo)} was successful. Order ${esc(o.order_number)} for <strong>${esc(o.collection_title)}</strong> is confirmed.</p>`,
        cta: o.link ? { label: 'View your account', href: o.link } : undefined,
        footnote: supportLine(o.contact),
      }),
    };
  },
  renewal_failed(o: { first_name: string; link: string; contact: string }) {
    return {
      subject: 'We could not process your monthly renewal',
      html: layout({
        preheader: 'Please update your card to keep your monthly mail.',
        heading: 'A little problem with your <em>renewal</em>',
        body: `<p>Dear ${esc(o.first_name)}, Paystack couldn't charge your card for this month's renewal, so no package has been reserved. Paystack doesn't retry failed subscription charges automatically, so please update your card from your account if you'd like to continue.</p>`,
        cta: { label: 'Manage my subscription', href: o.link },
        footnote: supportLine(o.contact),
      }),
    };
  },
  subscription_cancelled(o: { first_name: string; contact: string }) {
    return {
      subject: 'Your monthly renewals have been cancelled',
      html: layout({
        preheader: 'You will not be charged again.',
        heading: 'Your renewals are <em>cancelled</em>',
        body: `<p>Dear ${esc(o.first_name)}, your Deen Corner Mail monthly subscription will not renew, and you won't be charged again. Any package you already paid for will still be delivered.</p><p>Thank you for letting us write to you. You're always welcome back.</p>`,
        footnote: supportLine(o.contact),
      }),
    };
  },
};

export async function sendEmail(db: Db, to: string, template: string, msg: { subject: string; html: string }, dedupeKey?: string) {
  if (dedupeKey) {
    const { rows } = await db.query('SELECT 1 FROM email_log WHERE dedupe_key = $1', [dedupeKey]);
    if (rows.length) return { status: 'duplicate' as const };
  }
  let status: 'sent' | 'failed' | 'not_sent_no_provider' = 'not_sent_no_provider';
  let providerId: string | null = null, error: string | null = null;
  if (env.resendKey && env.emailFrom) {
    // Replies go to the support contact set in Admin → Website controls, when it is an email address.
    const contact = (await db.query<{ value: any }>(`SELECT value FROM site_settings WHERE key='support_contact'`).catch(() => ({ rows: [] as any[] }))).rows[0]?.value;
    const replyTo = typeof contact === 'string' && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(contact.trim()) ? contact.trim() : '';
    try {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.resendKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: env.emailFrom, to: [to], subject: msg.subject, html: msg.html, ...(replyTo ? { reply_to: replyTo } : {}) }),
        signal: AbortSignal.timeout(10_000),
      });
      const body: any = await r.json().catch(() => ({}));
      if (r.ok) { status = 'sent'; providerId = body.id ?? null; } else { status = 'failed'; error = body.message || `HTTP ${r.status}`; }
    } catch (e: any) { status = 'failed'; error = e.message; }
  } else {
    console.info(`[email not sent — no provider] to=${to.replace(/(.{2}).*@/, '$1…@')} template=${template}`);
  }
  await db.query(
    `INSERT INTO email_log (to_email, template, subject, html, status, provider_id, error, dedupe_key)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (dedupe_key) DO NOTHING`,
    [to, template, msg.subject, msg.html, status, providerId, error, dedupeKey ?? null]);
  return { status };
}
