# Status — 4 December 2026

## 🚀 4 Dec: this is now the official launch site
- No waitlist page. Every button says **Join the Mail Club** and goes straight to checkout (`/join`). Old `/founding-sisters` links go there too.
- Ordering is open: **Monthly club** (the default choice) or **just this edition**, paid with Paystack.
- The monthly Paystack plan (₦15,000/month) is created automatically the first time someone joins monthly.
- On first start, the database switches itself to launch settings (migration `003_launch.sql`): ordering open, Collection 001 available with a private limit of 25, all 18 Abuja areas on, delivery included. Change any of it in Admin.
- Checked: 53 automated tests; full monthly-club checkout in the preview (simulated Paystack) → Paid.
- **Collection 001 is butter yellow, not blush pink** (Salma, 4 Dec). Future months' colours are **not decided**: the site shows colourful envelopes labelled "Surprise · a future month" with no month numbers, and says "a different colour every month, shown in no particular order". A month's real colour only appears once its theme is filled in (Admin → Collections).
- **Admin → Overview → "This month"**: type how many sisters can join this month (e.g. 20) and Save; "Mark as sold out" / "Re-open for orders" in one tap. Tested in the preview.
- **What's inside is kept loose** (Salma, 4 Dec): every edition promises only a **Heart Letter**, a **Qur'anic reminder card** and **a few surprise goodies**. Bookmarks, reflection sheets, trackers etc. are no longer promised anywhere. Per-edition contents can still be edited in Admin → Collections.
- Instagram **@deencorner.co** is in the footer, mobile menu, home page, Our Story and the FAQ.
- Real money only moves once the **live** key `sk_live_…` and `ALLOW_LIVE_PAYSTACK_KEYS=true` are set in Netlify. With a `sk_test_` key the site shows a yellow "Test mode" bar.

---


**Where things stand:** the website, shop and admin are built and working in a **local preview** on this computer. **Nothing has been deployed.** Your live site, its waitlist form and its submissions have not been touched. No live Paystack key has been used, and no real payment has been made.

---

## ✅ Built and verified

How each item was checked is in brackets:
- *[tests]* = automated tests (`npm test`, 53 passing)
- *[preview]* = clicked through in the browser
- *[build]* = production build

**Public website**

| Area | What was checked |
|---|---|
| Home, What's Inside, Collections gallery, Collection 001 page, How It Works, Our Story, Founding Sisters waitlist, FAQ, policies, checkout, order status, account | [preview] |
| Interactive envelopes | Tapping an envelope opens it and the background changes to its colour. Future months show "Something lovely is coming". Reduced-motion is respected. [preview] |
| Mobile | 17 pages at 320, 375, 390 and 430px: no sideways scrolling. Wide screens also checked. [preview] |
| SEO | Page titles, descriptions, social share image, sitemap, robots.txt; admin and API set to noindex. [build] |
| Old waitlist form | The hidden Netlify form `founding-waitlist` is kept, so the existing form and its submissions stay registered. [build] |

**Shop and payments** (Paystack *simulator* and mocked Paystack, not the real Paystack yet)

| Area | What was checked |
|---|---|
| Launch modes | 1/2/3 switches; sales stay closed unless every condition is met; live keys refused unless explicitly allowed. [tests] |
| Full checkout | Details → review → pay → verified on the server → "confirmed" page → order Paid → stock 3 → 2 → payment notification processed → email recorded. [preview] |
| Tampering and repeats | Wrong amount, wrong currency, forged or unsigned webhook, the same webhook twice, a declined card, the customer leaving without paying (the hold expires), the browser losing connection after paying. [tests] |
| Stock | Holds expire; the last package can't be sold twice; a late payment with no stock goes to "Needs review" instead of overselling. [tests] |
| Monthly subscriptions | Created, renewal makes a new order, failed charge flagged, cancel. [tests] |
| Waitlist | Join, duplicates refused, spam trap. CSV import: check-only mode, no duplicates, nothing overwritten. [tests] |

**Admin dashboard** (`/admin`)

| Area | What was checked |
|---|---|
| Sign-in by email link; owner and staff roles; staff blocked from settings | [tests] [preview] |
| Overview; Orders (filters, detail, status steps with customer emails, notes, packing CSV); Customers (address requests); Waitlist (import, invite, export); Collections & stock; Website controls (modes, switches, delivery areas, admin team); Emails & payments log | [preview] |

**Deployment preparation**
- `netlify.toml` with security headers.
- `.env.example`, listing every setting and where it goes.
- Database migrations.
- Scripts: migrate, waitlist import, create Paystack plan.
- [README](README.md), [launch checklist](LAUNCH-CHECKLIST.md), [admin guide](ADMIN-GUIDE.md).
- The production build succeeds. All 8 server functions bundle cleanly. No secret, and no simulator code, is in the files sent to browsers. [build]

## ⚠️ Not yet verified (these need the real services)

- **Real Paystack test mode.** Every payment test so far used the local simulator or a mock built from Paystack's documentation. The first real check is Part E of the launch checklist, with your `sk_test_` key entered in Netlify.
- **Real database (Supabase).** All SQL ran on a real Postgres engine locally, but not yet on Supabase.
- **Real email delivery (Resend).** Emails are built and logged, but none has been sent. **Until email is set up, nobody (including you) can sign in on the real site**, because sign-in links arrive by email.
- **Running on Netlify itself.** The functions bundle locally, but an actual Netlify build and deploy hasn't been done. My attempt to run the Netlify CLI build was blocked by a permission check, and deployment needs your approval anyway.

## 📝 Needs you (Salma)

**Decisions and content**

1. **Support contact.** No support email was invented. Set it in Website controls once you have one; it appears in emails and the footer.
2. **Delivery areas.** All 18 Abuja areas start **switched off**. Switch on the ones you've confirmed, and set any extra fees.
3. **Dispatch dates.** None were invented. Add them per collection and in Website controls once known.
4. **Stock for Collection 001.** It is currently 0 and "Coming soon". The real number is never shown publicly.
5. **Policies** (terms, delivery, refunds, privacy) are **drafts** with the decisions you need to make highlighted. They need your review, ideally a lawyer's. Then switch on "Policies approved".
6. **Qur'an 39:53** is quoted on the Collection 001 page in the Sahih International translation. Please check the wording and translation choice with a trusted source or teacher before launch.
7. **Your photo for Our Story.** The page is ready. Send the photo and it will be placed exactly as it is, unaltered.
8. **Product photos.** The Month One concept image was removed at your request. The site now uses only its own drawn envelopes. Add real photographs from Admin → Collections → Images when you have them.
9. **Collections 002–005.** Colours are set and themes say "revealed soon". Fill these in when ready.

**Accounts to set up** (follow the [launch checklist](LAUNCH-CHECKLIST.md))
10. Supabase project.
11. Resend account, with your domain verified for email.
12. A private GitHub repository for this code, and a **new** Netlify site from it, kept separate from the current one.
13. Paystack test-mode webhook URL pointing to that new site.

**Approvals still pending from you:** deploying the test site; Mode 2; Mode 3; live keys; moving the domain.

## Smaller notes

- The main JavaScript bundle is about 142 KB compressed. That's fine on 4G but could be trimmed later for slow connections.
- There is no home-screen icon for iPhone yet (only the favicon).
- Supabase's connection is encrypted, but the server doesn't check Supabase's certificate. This is the usual setup for its pooler, and can be tightened later with Supabase's CA certificate.
