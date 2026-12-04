-- Deen Corner Mail · 005 — Collection 001's colour is yellow (Salma, 4 Dec 2026).
-- Collection 004 was butter yellow, so it takes blush pink instead (change it any time in Admin → Collections).
UPDATE collections SET colour_name = 'Butter yellow', colour_hex = '#F1E2B0', updated_at = now() WHERE number = 1;
UPDATE collections SET colour_name = 'Blush pink', colour_hex = '#E9C3CB', updated_at = now()
 WHERE number = 4 AND colour_hex = '#F1E2B0';
