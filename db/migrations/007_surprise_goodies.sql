-- Deen Corner Mail · 007 — each edition promises only a Heart Letter, a Qur'anic reminder card
-- and "a few surprise goodies" (Salma, 4 Dec 2026). Edit per edition in Admin → Collections.
UPDATE collections
   SET contents = '[
     {"name":"The Heart Letter","detail":"A personal letter, from one sister to another, on returning to Allah."},
     {"name":"Qur''anic Reminder Card","detail":"A card on Allah''s mercy and forgiveness."},
     {"name":"A few surprise goodies","detail":"Little extras chosen with care. We keep them a surprise until you open your envelope."}
   ]'::jsonb,
       production_note = '',
       updated_at = now()
 WHERE number = 1;
