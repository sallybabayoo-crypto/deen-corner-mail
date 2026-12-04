-- Deen Corner Mail · 004 — Collection 001 is no longer blush pink (Salma, 4 Dec 2026).
-- Removes "blush" from its wording. The colour itself is set in Admin → Collections → No. 001.
UPDATE collections
   SET contents = (SELECT jsonb_agg(CASE WHEN item->>'name' = 'Collectible Bookmark'
                                         THEN jsonb_set(item, '{detail}', '"A collectible bookmark with a gentle reminder."')
                                         ELSE item END)
                     FROM jsonb_array_elements(contents) AS item),
       colour_name = CASE WHEN colour_name = 'Blush pink' THEN '' ELSE colour_name END,
       updated_at = now()
 WHERE number = 1 AND jsonb_array_length(contents) > 0;
