-- Deen Corner Mail · 002_seed.sql — safe starting content. Re-running never overwrites edits.

-- Launch mode starts in PRE-LAUNCH. Checkout also requires PAYMENTS_ENABLED=true at deploy level.
INSERT INTO site_settings (key, value) VALUES
  ('launch_mode', '"pre_launch"'),            -- pre_launch | founding | subscription_club
  ('waitlist_open', 'true'),
  ('sales_open', 'false'),
  ('recurring_enabled', 'false'),
  ('featured_collection', '1'),
  ('announcement', '""'),
  ('dispatch_info', '""'),                     -- shown on product & confirmation pages once confirmed
  ('reservation_minutes', '30'),
  ('support_contact', '""'),                   -- add a verified support email / WhatsApp before launch
  ('paystack_plan_code', '""'),                -- PLN_... for the monthly club (Mode 3 only)
  ('policies_approved', 'false')
ON CONFLICT (key) DO NOTHING;

INSERT INTO collections (number, slug, title, theme, colour_name, colour_hex, description, contents, price_kobo, stock_limit, status, dispatch_window, production_note)
VALUES
  (1, 'dear-sister-begin-again', 'Dear Sister, Begin Again',
   'Allah''s mercy, sincere repentance, istighfar and the beauty of returning to Him.',
   'Blush pink', '#E9C3CB',
   'Our very first collection is a gentle invitation to come back — to soften the heart, seek forgiveness and remember that with Allah, you can always begin again.',
   '[
     {"name":"The Heart Letter","detail":"A personal letter, from one sister to another, on returning to Allah."},
     {"name":"Qur''anic Reminder Card","detail":"A card on Allah''s mercy and forgiveness."},
     {"name":"30 Days of Istighfar Challenge","detail":"A small daily tracker to build the habit of seeking forgiveness."},
     {"name":"Collectible Bookmark","detail":"A blush bookmark with a gentle reminder."},
     {"name":"Reflection Sheet","detail":"Guided prompts to sit with your heart."},
     {"name":"Founding Sisters Welcome Card","detail":"A little welcome for our very first sisters."},
     {"name":"A small stationery surprise","detail":"A little extra, chosen with care."}
   ]'::jsonb,
   1500000, 0, 'coming_soon', '',
   'Some contents remain subject to production confirmation.'),
  (2, 'collection-002', 'Collection 002', '', 'Sage green', '#C7D3BF', '', '[]'::jsonb, 1500000, 0, 'coming_soon', '', ''),
  (3, 'collection-003', 'Collection 003', '', 'Lavender', '#D5CBE3', '', '[]'::jsonb, 1500000, 0, 'coming_soon', '', ''),
  (4, 'collection-004', 'Collection 004', '', 'Butter yellow', '#F1E2B0', '', '[]'::jsonb, 1500000, 0, 'coming_soon', '', ''),
  (5, 'collection-005', 'Collection 005', '', 'Baby blue', '#C6D8E8', '', '[]'::jsonb, 1500000, 0, 'coming_soon', '', '')
ON CONFLICT (number) DO NOTHING;

-- Abuja areas are seeded INACTIVE. Turn on only the areas you have confirmed delivery for.
INSERT INTO delivery_zones (name, active, sort_order) VALUES
  ('Wuse', false, 1), ('Wuse II', false, 2), ('Garki', false, 3), ('Maitama', false, 4),
  ('Asokoro', false, 5), ('Jabi', false, 6), ('Utako', false, 7), ('Gwarinpa', false, 8),
  ('Life Camp', false, 9), ('Jahi', false, 10), ('Katampe', false, 11), ('Wuye', false, 12),
  ('Kado', false, 13), ('Durumi', false, 14), ('Lokogoma', false, 15), ('Apo', false, 16),
  ('Lugbe', false, 17), ('Kubwa', false, 18)
ON CONFLICT (name) DO NOTHING;
