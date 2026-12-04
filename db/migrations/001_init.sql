-- ─────────────────────────────────────────────────────────────────────────────
-- Deen Corner Mail · 001_init.sql
-- Postgres 15+ (Supabase Postgres in production, PGlite for local preview/tests)
--
-- ACCESS MODEL: the browser NEVER talks to this database. Only Netlify Functions,
-- holding DATABASE_URL, read and write. Row-level security is enabled on every
-- table with NO policies, so Supabase's public anon/authenticated roles see nothing
-- even if someone obtains the project's anon key.
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS schema_migrations (
  version text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);

-- Website configuration (launch mode, feature switches, announcements)
CREATE TABLE IF NOT EXISTS site_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by text
);

-- Admin users & roles. owner = everything; staff = orders/fulfilment only.
CREATE TABLE IF NOT EXISTS admin_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE CHECK (email = lower(email)),
  role text NOT NULL DEFAULT 'staff' CHECK (role IN ('owner','staff')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Passwordless sign-in. Only SHA-256 hashes of tokens are stored.
CREATE TABLE IF NOT EXISTS login_tokens (
  token_hash text PRIMARY KEY,
  email text NOT NULL,
  purpose text NOT NULL CHECK (purpose IN ('account','admin')),
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  email text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('account','admin')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_email_idx ON sessions(email);

-- Simple fixed-window rate limiting keyed by a hashed client identifier.
CREATE TABLE IF NOT EXISTS rate_limits (
  bucket text NOT NULL,
  window_start timestamptz NOT NULL,
  hits integer NOT NULL DEFAULT 0,
  PRIMARY KEY (bucket, window_start)
);

-- Delivery zones (only active zones can be checked out)
CREATE TABLE IF NOT EXISTS delivery_zones (
  id serial PRIMARY KEY,
  name text NOT NULL UNIQUE,
  city text NOT NULL DEFAULT 'Abuja',
  active boolean NOT NULL DEFAULT false,
  delivery_included boolean NOT NULL DEFAULT true,
  extra_fee_kobo integer NOT NULL DEFAULT 0 CHECK (extra_fee_kobo >= 0),
  notes text,
  sort_order integer NOT NULL DEFAULT 0
);

-- Monthly collections / editions. Price & stock live here (server-trusted).
CREATE TABLE IF NOT EXISTS collections (
  id serial PRIMARY KEY,
  number integer NOT NULL UNIQUE CHECK (number > 0),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  theme text NOT NULL DEFAULT '',
  colour_name text NOT NULL DEFAULT '',
  colour_hex text NOT NULL DEFAULT '#E8C4CC',
  description text NOT NULL DEFAULT '',
  contents jsonb NOT NULL DEFAULT '[]'::jsonb,
  images jsonb NOT NULL DEFAULT '[]'::jsonb,
  price_kobo integer NOT NULL CHECK (price_kobo > 0),
  stock_limit integer NOT NULL DEFAULT 0 CHECK (stock_limit >= 0),
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','coming_soon','available','sold_out','archived')),
  dispatch_window text NOT NULL DEFAULT '',
  production_note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Customers & addresses
CREATE TABLE IF NOT EXISTS customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE CHECK (email = lower(email)),
  full_name text NOT NULL,
  phone text NOT NULL DEFAULT '',
  marketing_consent boolean NOT NULL DEFAULT false,
  paystack_customer_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  line text NOT NULL,
  zone_id integer REFERENCES delivery_zones(id),
  zone_name text NOT NULL,
  instructions text NOT NULL DEFAULT '',
  is_default boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS address_change_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  new_line text NOT NULL,
  new_zone_name text NOT NULL,
  note text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','applied','declined')),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);

-- Founding Sisters waitlist. One row per email (case-insensitive).
CREATE TABLE IF NOT EXISTS waitlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE CHECK (email = lower(email)),
  name text NOT NULL,
  whatsapp text NOT NULL DEFAULT '',
  consent boolean NOT NULL DEFAULT true,
  source text NOT NULL DEFAULT 'website' CHECK (source IN ('website','netlify_forms_import','manual')),
  external_id text,
  joined_at timestamptz NOT NULL DEFAULT now(),
  imported_at timestamptz,
  invited_at timestamptz,
  notes text NOT NULL DEFAULT ''
);

-- Subscriptions (Paystack recurring)
CREATE TABLE IF NOT EXISTS subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES customers(id),
  paystack_subscription_code text UNIQUE,
  paystack_email_token text,
  plan_code text NOT NULL,
  amount_kobo integer NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','active','non-renewing','attention','completed','cancelled')),
  next_payment_date timestamptz,
  initial_reference text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Orders
CREATE SEQUENCE IF NOT EXISTS order_number_seq START 1001;
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE,
  reference text NOT NULL UNIQUE,            -- Paystack transaction reference
  customer_id uuid NOT NULL REFERENCES customers(id),
  subscription_id uuid REFERENCES subscriptions(id),
  purchase_type text NOT NULL CHECK (purchase_type IN ('one_time','subscription','renewal')),
  status text NOT NULL DEFAULT 'pending_payment' CHECK (status IN (
    'pending_payment','payment_failed','expired','needs_review',
    'paid','preparing','packed','ready_for_dispatch','dispatched','delivered',
    'cancelled','refunded')),
  amount_kobo integer NOT NULL CHECK (amount_kobo > 0),
  currency text NOT NULL DEFAULT 'NGN' CHECK (currency = 'NGN'),
  ship_name text NOT NULL,
  ship_phone text NOT NULL,
  ship_line text NOT NULL,
  ship_zone text NOT NULL,
  ship_instructions text NOT NULL DEFAULT '',
  reservation_expires_at timestamptz,
  access_token_hash text,                    -- lets a guest view their own order via emailed link
  checkout_url text,                         -- Paystack authorization_url, reused on duplicate attempts
  admin_note text NOT NULL DEFAULT '',
  paid_at timestamptz,
  confirmation_sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS orders_customer_idx ON orders(customer_id);
CREATE INDEX IF NOT EXISTS orders_status_idx ON orders(status);

CREATE TABLE IF NOT EXISTS order_items (
  id serial PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  collection_id integer NOT NULL REFERENCES collections(id),
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity = 1),
  unit_price_kobo integer NOT NULL
);
CREATE INDEX IF NOT EXISTS order_items_collection_idx ON order_items(collection_id);

-- Audit trail for every order status change
CREATE TABLE IF NOT EXISTS order_events (
  id bigserial PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  from_status text,
  to_status text,
  actor text NOT NULL,          -- 'system', 'webhook', 'customer', or admin email
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS order_events_order_idx ON order_events(order_id);

-- Payments: one row per verified Paystack transaction (reference is unique ⇒ idempotent)
CREATE TABLE IF NOT EXISTS payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid REFERENCES orders(id),
  reference text NOT NULL UNIQUE,
  paystack_transaction_id bigint,
  amount_kobo integer NOT NULL,
  currency text NOT NULL,
  status text NOT NULL,
  channel text,
  paid_at timestamptz,
  verified_via text NOT NULL CHECK (verified_via IN ('verify_api','webhook+verify_api')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Dispatch records
CREATE TABLE IF NOT EXISTS dispatches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  method text NOT NULL DEFAULT '',
  rider_note text NOT NULL DEFAULT '',
  dispatched_at timestamptz,
  delivered_at timestamptz
);

-- Webhook inbox: every verified event is stored first, then processed. Duplicates are ignored.
CREATE TABLE IF NOT EXISTS webhook_events (
  id bigserial PRIMARY KEY,
  provider text NOT NULL DEFAULT 'paystack',
  event_key text NOT NULL UNIQUE,
  event_type text NOT NULL,
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'received' CHECK (status IN ('received','processed','ignored','failed')),
  attempts integer NOT NULL DEFAULT 0,
  last_error text,
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz
);

-- Transactional email log (also the outbox when no provider is configured)
CREATE TABLE IF NOT EXISTS email_log (
  id bigserial PRIMARY KEY,
  to_email text NOT NULL,
  template text NOT NULL,
  subject text NOT NULL,
  html text NOT NULL,
  status text NOT NULL CHECK (status IN ('sent','failed','not_sent_no_provider')),
  provider_id text,
  error text,
  dedupe_key text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Lock everything down for Supabase's public roles. (No-ops where the roles don't exist.)
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = current_schema() LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated';
    EXECUTE 'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated';
  END IF;
END $$;
