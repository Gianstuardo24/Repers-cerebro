-- 21-dic-2026: el catálogo de tomas del editor quedó en Cloudflare R2 (editor/catalogo.json), junto a los videos.
-- La tabla editor_catalogo de 002_editor.sql nunca tuvo datos y se quita.
drop table if exists public.editor_catalogo;
