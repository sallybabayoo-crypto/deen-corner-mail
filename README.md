# Deen Corner Mail — website

*A little letter, a lot of love.*

The full website, shop and private admin for Deen Corner Mail: a monthly Islamic happy-mail club for Muslim women in Abuja.

| Document | For |
|---|---|
| [STATUS.md](STATUS.md) | What's built, what's tested, what still needs Salma |
| [LAUNCH-CHECKLIST.md](LAUNCH-CHECKLIST.md) | Step by step: test site → test payments → go live → roll back |
| [ADMIN-GUIDE.md](ADMIN-GUIDE.md) | Day-to-day use of the dashboard at `/admin` |

---

## How it fits together

```
Browser (React site)  ──►  /api/*  Netlify Functions  ──►  Postgres (Supabase)
                                    │        ▲
                                    ▼        │ webhook (signed)
                                 Paystack ───┘
                                    │
                                 Resend (emails)
```

- **Website:** React + TypeScript + Tailwind, built by Vite into `dist/`. Pages: Home, What's Inside, Collections (interactive envelopes), each collection, How It Works, Our Story, Founding Sisters waitlist, FAQ, policies, checkout, order status, account.
- **Server:** `netlify/functions/*.mts`. Each function declares its own `/api/...` path. Shared logic is in `server/`.
- **Database:** Postgres. Tables are in `db/migrations/`. Row-level security is switched on with no public policies, so the database can only be reached through the functions, never directly from a browser.
- **Payments:** Paystack. Checkout is started on the server, and a payment counts only after the server re-checks it with Paystack's verify API (amount, currency and reference must all match). It does this both from the signed webhook and when the customer returns. A success message from the browser is never trusted.
- **Stock:** each collection has a private stock limit. Checkout holds a package for 30 minutes (adjustable) inside a database lock, so two people can't buy the last one.
- **Launch modes** (Admin → Website controls):
  - **Mode 1 · Pre-launch:** waitlist only.
  - **Mode 2 · Founding edition:** one-time orders.
  - **Mode 3 · Subscription club:** adds monthly billing.
  - Orders also need the deploy-level switch `PAYMENTS_ENABLED=true` in Netlify.
- **Sign-in:** passwordless email links for customers and admins. Sessions are HttpOnly cookies, and only hashes of links and sessions are stored.

## Run it on your computer (local preview)

Requires Node 22.

```bash
npm install
```

```bash
cp .env.example .env
```

In `.env`, keep only the "LOCAL PREVIEW ONLY" lines and remove the `#` from them. Then:

```bash
npm run dev
```

Open http://localhost:5173.

- The local database is a real Postgres engine (PGlite) stored in `.data/`. Delete that folder to start fresh.
- `PAYSTACK_SIMULATOR=true` replaces Paystack with a local fake checkout page offering success, decline, tampered amount and other cases. **No network, no money.** It is never part of a Netlify build.
- `DEV_LOGIN_LINKS=true` shows sign-in links on screen instead of emailing them. It is ignored on Netlify.
- Admin: go to `/admin` and sign in with the address in `ADMIN_EMAILS`.

## Checks

```bash
npm test
```

```bash
npm run typecheck
```

```bash
npm run build
```

`npm test` runs 49 backend tests against a fresh Postgres each time: payments, webhooks, stock, subscriptions, waitlist import, auth and admin permissions.

## Scripts (against the real database)

Run these through `netlify dev:exec` so they use the secrets stored in Netlify. Secrets never go in files.

```bash
netlify dev:exec npm run db:migrate
```

```bash
netlify dev:exec npm run waitlist:import -- export.csv
```

```bash
netlify dev:exec npm run paystack:create-plan
```

`waitlist:import` only checks the file; add `--commit` to actually save. `paystack:create-plan` is only needed for Mode 3.

## Folder map

```
src/            website + admin (React)
  pages/        public pages
  admin/        /admin dashboard
  components/   envelopes, artwork, layout
server/         payments, orders, stock, email, auth (runs only on the server)
netlify/functions/   the /api endpoints
db/migrations/  database tables + starting data
dev/            local-only preview helpers (API router, Paystack simulator)
scripts/        one-off commands (migrate, import, create plan)
tests/          automated tests
```
