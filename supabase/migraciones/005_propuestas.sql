-- Propuestas del equipo (23-dic-2026): una lista más, como la lista para cotizar, con imagen, productos y votos.
-- Primera lista: «Productos con Reper» (maquetas de productos del proveedor de Made in China).

create table if not exists public.equipo_propuestas (
  id uuid primary key default gen_random_uuid(),
  orden int not null default 0,
  lista text not null default 'Productos con Reper',
  titulo text not null check (char_length(titulo) between 1 and 200),
  detalle text,
  proveedor text,
  precio_usd numeric,
  moq text,
  imagen text,
  productos jsonb not null default '[]'::jsonb,
  estado text not null default 'Propuesta',
  votos jsonb not null default '{}'::jsonb,
  nota text,
  actualizado timestamptz not null default now()
);
comment on column public.equipo_propuestas.precio_usd is 'Precio por unidad en dólares (FOB, sin envío ni aduana) del producto más barato de la tarjeta, en el pedido mínimo';
comment on column public.equipo_propuestas.imagen is 'Ruta de la imagen en el depósito privado «propuestas» (Supabase Storage)';
comment on column public.equipo_propuestas.productos is 'Productos que cubre: [{num, nombre, usd, desde, moq, url, foto}]';
comment on column public.equipo_propuestas.votos is 'Un voto por integrante: {id_usuario: "si" | "no"}';
comment on column public.equipo_propuestas.nota is 'Texto libre; los links van como [texto](https://...)';

drop trigger if exists equipo_propuestas_tocar on public.equipo_propuestas;
create trigger equipo_propuestas_tocar before update on public.equipo_propuestas for each row execute function public.equipo_tocar();
drop trigger if exists equipo_propuestas_actividad on public.equipo_propuestas;
create trigger equipo_propuestas_actividad after insert or update or delete on public.equipo_propuestas
  for each row execute function public.equipo_registrar();

alter table public.equipo_propuestas enable row level security;
revoke all on table public.equipo_propuestas from anon;
grant select, insert, update, delete on table public.equipo_propuestas to authenticated;
create policy equipo_propuestas_leer on public.equipo_propuestas for select to authenticated using (public.academia_es_miembro());
create policy equipo_propuestas_crear on public.equipo_propuestas for insert to authenticated with check (public.academia_es_miembro());
create policy equipo_propuestas_editar on public.equipo_propuestas for update to authenticated using (public.academia_es_miembro()) with check (public.academia_es_miembro());
create policy equipo_propuestas_borrar on public.equipo_propuestas for delete to authenticated using (public.academia_es_admin());

-- votar: cada uno cambia solo su voto (si, no, o null para quitarlo)
create or replace function public.equipo_propuesta_votar(p_id uuid, p_voto text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare r jsonb;
begin
  if not public.academia_es_miembro() then raise exception 'sin permiso'; end if;
  if p_voto is not null and p_voto not in ('si', 'no') then raise exception 'voto no válido'; end if;
  update public.equipo_propuestas
     set votos = case when p_voto is null then votos - auth.uid()::text
                      else votos || jsonb_build_object(auth.uid()::text, p_voto) end
   where id = p_id
  returning votos into r;
  return r;
end $$;
revoke execute on function public.equipo_propuesta_votar(uuid, text) from public, anon;
grant execute on function public.equipo_propuesta_votar(uuid, text) to authenticated;

-- imágenes privadas: depósito «propuestas»; solo los integrantes con sesión las ven (links temporales)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('propuestas', 'propuestas', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
create policy "propuestas: las ven los integrantes" on storage.objects
  for select to authenticated using (bucket_id = 'propuestas' and public.academia_es_miembro());
create policy "propuestas: el administrador sube" on storage.objects
  for insert to authenticated with check (bucket_id = 'propuestas' and public.academia_es_admin());

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.equipo_propuestas;
  end if;
end $$;
