-- Deen Corner Mail · 006 — future editions' colours are not decided yet (Salma, 4 Dec 2026).
-- Clears the placeholder colours of unrevealed editions; the public site shows them as
-- "surprise colour" until a theme is set. Choose each colour in Admin → Collections when ready.
UPDATE collections SET colour_name = '', colour_hex = '#E8DFD6', updated_at = now()
 WHERE number > 1 AND theme = '';
