# Launch & rollback checklist

**The rule throughout:** the current live site at deencornermail.com.ng stays untouched until the new one is fully tested and you, Salma, say "go". Everything below until **Part E** happens on a *separate* test site.

Secret keys are only ever typed into **Netlify → Site configuration → Environment variables**, never into chat, email, code or a document. Tick "Contains secret values" for each one.

---

## Part A — Protect what you already have (do first)

- [ ] In Netlify, open the **current** live site → **Forms** → `founding-waitlist` → **Download as CSV**. Save it somewhere safe (it holds sisters' personal details).
- [ ] Note the current site's name and its **Deploys** page. A published deploy can be restored there at any time.
- [ ] Don't change, delete or rename anything on the current site.

## Part B — Database (Supabase, free tier is fine to start)

- [ ] Create a Supabase project. Choose the region closest to Nigeria (e.g. `eu-west`), set a strong database password and keep it in your password manager.
- [ ] **Project settings → Database → Connection string → Transaction pooler** (port 6543). Copy the string; it becomes `DATABASE_URL`. Never send it to anyone.
- [ ] Create the tables, using **one** of these:
  - **Easiest:** Supabase → **SQL editor**. Paste and run `db/migrations/001_init.sql`, then `db/migrations/002_seed.sql`, then run:
    `INSERT INTO schema_migrations(version) VALUES ('001_init.sql'),('002_seed.sql') ON CONFLICT DO NOTHING;`
  - **Or**, after Part C is set up: `netlify dev:exec npm run db:migrate`.
- [ ] Supabase → **Table editor** should now list tables such as `orders`, `collections`, `waitlist`, each marked RLS enabled.

## Part C — A separate Netlify test site

- [ ] Put this code in a GitHub repository (private).
- [ ] Netlify → **Add new site → Import an existing project** → pick that repo. Netlify reads the build settings from `netlify.toml`. You get an address like `dcm-new.netlify.app`. **Don't add your domain yet.**
- [ ] Environment variables on the **new** site:

| Name | Value for testing |
|---|---|
| `DATABASE_URL` | from Part B (secret) |
| `PAYSTACK_SECRET_KEY` | your **test** secret key `sk_test_…` (secret) |
| `PAYSTACK_WEBHOOK_SECRET` | `whsec_…`, if Paystack shows one (secret) |
| `PAYMENTS_ENABLED` | `true` |
| `ALLOW_LIVE_PAYSTACK_KEYS` | `false` |
| `SITE_URL` | `https://dcm-new.netlify.app` (the test address — Paystack sends customers back here) |
| `SESSION_SECRET` | a long random string (secret) |
| `ADMIN_EMAILS` | your email address |
| `RESEND_API_KEY` / `EMAIL_FROM` | see Part D (secret) |

- [ ] Trigger a deploy (**Deploys → Trigger deploy**). Open the test address and check every page loads.

## Part D — Email (needed for sign-in and receipts)

Without this, nobody (including you) can sign in, and no receipts are sent.

- [ ] Create a Resend account. **Domains → Add** `deencornermail.com.ng` and add the DNS records it shows at your domain provider. Wait for "Verified".
- [ ] Decide the sending address (e.g. `hello@deencornermail.com.ng`). It must be a real inbox you can read replies from. Set `EMAIL_FROM` to `Deen Corner Mail <that address>`.
- [ ] Create an API key and set it as `RESEND_API_KEY`. Redeploy.
- [ ] Go to the test site's `/admin`, enter your email, and check that the sign-in link arrives.

## Part E — Test payments (Paystack TEST mode only)

- [ ] Paystack dashboard, switched to **Test mode** → **Settings → API Keys & Webhooks** → Test Webhook URL: `https://dcm-new.netlify.app/api/paystack/webhook`
- [ ] Admin → **Waitlist** → **Import** the CSV from Part A. Press "Check file" first, then Import. The numbers should match your Netlify Forms count.
- [ ] Admin → **Website controls** → **Abuja delivery areas**: switch on only the areas you've confirmed, and set any extra fees.
- [ ] Admin → **Collections & stock** → Collection 001: set the real stock limit and set Availability to "Available to order". Fill in the dispatch window only once it's confirmed.
- [ ] Admin → **Website controls**: Mode 2 + Sales open. The site shows a yellow "Test mode" bar.
- [ ] Buy one using a test card from Paystack's documentation (search "Paystack test payments"). Never use a real card on the test site.
  - [ ] Order page says "your letter is confirmed".
  - [ ] Admin → Orders shows it as **Paid**.
  - [ ] Admin → Emails & payments log shows `charge.success` **processed**.
  - [ ] Confirmation email arrived.
- [ ] Try a **declined** test card. The order must *not* show as paid.
- [ ] Start a checkout and close the Paystack page. After the hold time (default 30 minutes), the package is released.
- [ ] Set stock to 1, buy it, and check that a second buyer sees "sold out".
- [ ] Move the test order through Preparing → Packed → Dispatched → Delivered, and check the customer emails.
- [ ] Sign in at `/account` with the test buyer's email and check the order shows.
- [ ] On your phone: browse every page, open envelopes, complete a test checkout.
- [ ] Afterwards: set stock back, and delete or cancel the test orders (Admin → order → Cancelled).

**Mode 3 (monthly), only when you decide to offer it:**

- [ ] `netlify dev:exec npm run paystack:create-plan` (or create a monthly ₦15,000 plan in Paystack → Plans). Paste the `PLN_…` code into Website controls.
- [ ] Switch on Mode 3 + Recurring. Test a subscription with the test card, then cancel it from `/account`.

## Part F — Going live (only after you approve)

- [ ] Final review of policies (terms, delivery, refunds, privacy). The site marks them "draft" until you switch **Policies approved** on.
- [ ] Set the support contact, announcement and dispatch info in Website controls.
- [ ] Change the new site's variables:
  - `PAYSTACK_SECRET_KEY` = **live** key `sk_live_…`
  - `PAYSTACK_WEBHOOK_SECRET` = the live one, if any
  - `ALLOW_LIVE_PAYSTACK_KEYS` = `true`
  - `SITE_URL` = `https://deencornermail.com.ng`
- [ ] Paystack dashboard in **Live mode** → Live Webhook URL: `https://deencornermail.com.ng/api/paystack/webhook`
- [ ] Download the waitlist CSV from the old site **once more** and import it. Anyone who joined since Part E is added; nobody is duplicated.
- [ ] Move the domain: on the **old** site, Domain management → remove `deencornermail.com.ng`. On the **new** site, add it. HTTPS renews automatically within minutes to an hour.
- [ ] Redeploy the new site. Check the homepage, waitlist, `/admin` sign-in and the Paystack webhook (Paystack's "test webhook" button if shown).
- [ ] Only when you're ready to sell: Website controls → Mode 2 + Sales open. The yellow test bar disappears with a live key.
- [ ] Whether to make one real purchase yourself and refund it in Paystack is your decision; it is never done with a customer's money.

## Rollback (if anything is wrong after going live)

Fastest first:

1. **Stop sales, keep the site:** Admin → Website controls → Sales open **off**. Or, deploy-wide: set `PAYMENTS_ENABLED=false` and redeploy. Checkout closes immediately; paid orders are unaffected.
2. **Undo a bad update:** new site → Deploys → pick the last good deploy → **Publish deploy**.
3. **Return to the old site:** remove the domain from the new site and add it back to the old one. The old waitlist form still works there. Afterwards, export any new sign-ups from the new site (Admin → Waitlist → Export CSV) so nobody is lost.

Paystack is never rolled back by the website. Refunds are made in the Paystack dashboard; then mark the order **Refunded** in the admin.
