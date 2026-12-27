-- Registro (27-dic-2026): así se subieron los 170 archivos del recorrido al depósito privado «recorrido».
-- 1) Se abrió un permiso temporal: solo ese depósito, solo una carpeta con nombre al azar y con vencimiento a los 20 minutos (migración 008b):
--      create policy "recorrido: subida temporal 27-dic" on storage.objects for insert to anon
--        with check (bucket_id = 'recorrido' and name like '<carpeta>/%' and now() < timestamptz '2026-12-27 20:50:00+00');
-- 2) Apenas terminó la subida se cerró (migración 008c):
--      alter policy "recorrido: subida temporal 27-dic" on storage.objects with check (false);
-- 3) Pendiente (solo limpieza, el permiso ya no deja pasar nada): borrarlo con la línea de abajo.
drop policy if exists "recorrido: subida temporal 27-dic" on storage.objects;
