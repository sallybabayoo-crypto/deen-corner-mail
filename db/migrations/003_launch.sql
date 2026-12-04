-- Deen Corner Mail · 003_launch.sql — the official launch (approved by Salma, 4 Dec 2026).
-- Ordering open: one-time orders AND the monthly club. The waitlist is closed (sign-ups
-- now happen by ordering). Collection 001 is available with a private stock limit of 25.
-- All seeded Abuja delivery areas are switched on, delivery included in the price.
-- Everything here can be changed later in Admin → Website controls / Collections.
UPDATE site_settings SET value = '"subscription_club"', updated_at = now() WHERE key = 'launch_mode';
UPDATE site_settings SET value = 'false', updated_at = now() WHERE key = 'waitlist_open';
UPDATE site_settings SET value = 'true',  updated_at = now() WHERE key = 'sales_open';
UPDATE site_settings SET value = 'true',  updated_at = now() WHERE key = 'recurring_enabled';
UPDATE collections SET status = 'available', stock_limit = GREATEST(stock_limit, 25), updated_at = now()
 WHERE number = 1 AND status = 'coming_soon';
UPDATE delivery_zones SET active = true WHERE active = false;
