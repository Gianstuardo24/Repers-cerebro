-- Registro (23-dic-2026): así se subieron las imágenes de las propuestas y se cargaron las 15 propuestas.
-- 1) Las filas de «Productos con Reper» se insertaron con un insert ... where not exists (no se repite).
-- 2) Para subir las 51 imágenes a productos-china/ se abrió un permiso temporal (solo ese depósito y carpeta, con vencimiento):
--      create policy "propuestas: subida temporal 23-dic" on storage.objects for insert to anon
--        with check (bucket_id = 'propuestas' and name like 'productos-china/%' and now() < timestamptz '2026-12-24 00:00:00+00');
-- 3) Apenas terminó la subida se quitó (migración 005c):
drop policy if exists "propuestas: subida temporal 23-dic" on storage.objects;
