-- Fotos en la lista para cotizar (23-dic-2026): cada ítem puede tener una foto,
-- guardada en el depósito privado «propuestas» (Supabase Storage), carpeta cotizar/.
alter table public.equipo_cotizar add column if not exists imagen text;
comment on column public.equipo_cotizar.imagen is 'Ruta de la foto en el depósito privado «propuestas» (carpeta cotizar/)';
-- Las 19 fotos (cotizar/c07.jpg … c25.jpg, una por ítem según su «orden») se subieron con un permiso temporal
-- solo para cotizar/, que se quitó apenas terminó la subida (migración 006b):
drop policy if exists "cotizar: subida temporal 23-dic" on storage.objects;
