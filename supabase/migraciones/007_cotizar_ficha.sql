-- Lista para cotizar: tabla y ficha (23-dic-2026).
-- Cada ítem suma entrega, contacto, próximo paso, link de la tienda, pago y responsable.
alter table public.equipo_cotizar
  add column if not exists entrega text,
  add column if not exists contacto text,
  add column if not exists proximo text,
  add column if not exists link text,
  add column if not exists pago text,
  add column if not exists responsable text;
-- Los datos (la lista del «Análisis de compras y lanzamiento» del 22-dic, 23 ítems) se cargaron en la misma migración
-- directo en la base, con el registro de actividad apagado mientras tanto; aquí no van, porque el repo es público.
-- Las 7 fotos nuevas (cotizar/c08b, c10b, c11b, c26 … c29) se subieron con un permiso temporal solo para cotizar/,
-- que se quitó apenas terminó la subida (migración 007b).
