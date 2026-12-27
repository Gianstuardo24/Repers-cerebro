-- 008 · Opiniones del recorrido (27-dic-2026): lo que piensa cada integrante en cada parte de una propuesta que se recorre.
-- Es una tabla nueva: ninguna de las que ya existían cambia. Las 15 propuestas de productos siguen guardadas en equipo_propuestas.

create table if not exists public.equipo_opiniones (
  id uuid primary key default gen_random_uuid(),
  recorrido text not null check (char_length(recorrido) between 1 and 40),
  paso text not null check (char_length(paso) between 1 and 80),
  tipo text not null check (tipo in ('comentario', 'voto')),
  tema text check (char_length(tema) <= 80),
  texto text check (char_length(texto) between 1 and 1200),
  valor text check (char_length(valor) between 1 and 60),
  usuario uuid not null default auth.uid() references auth.users(id) on delete cascade,
  creado timestamptz not null default now(),
  constraint equipo_opiniones_forma check (
    (tipo = 'comentario' and texto is not null and valor is null) or
    (tipo = 'voto' and valor is not null and texto is null))
);
comment on column public.equipo_opiniones.paso is 'Parte del recorrido; las preguntas de un toque van como «parte.pregunta»';
comment on column public.equipo_opiniones.tema is 'Lo que estaba mirando al comentar (por ejemplo, una skin)';
-- un voto por persona en cada pregunta; comentarios, los que quiera
create unique index if not exists equipo_opiniones_un_voto on public.equipo_opiniones (recorrido, paso, usuario) where tipo = 'voto';
create index if not exists equipo_opiniones_por_recorrido on public.equipo_opiniones (recorrido, creado);
create index if not exists equipo_opiniones_por_usuario on public.equipo_opiniones (usuario);

alter table public.equipo_opiniones enable row level security;
revoke all on table public.equipo_opiniones from anon;
grant select, insert, update, delete on table public.equipo_opiniones to authenticated;
create policy equipo_opiniones_leer on public.equipo_opiniones for select to authenticated
  using ((select public.academia_es_miembro()));
create policy equipo_opiniones_crear on public.equipo_opiniones for insert to authenticated
  with check (usuario = (select auth.uid()) and (select public.academia_es_miembro()));
create policy equipo_opiniones_cambiar_voto on public.equipo_opiniones for update to authenticated
  using (usuario = (select auth.uid()) and tipo = 'voto')
  with check (usuario = (select auth.uid()) and tipo = 'voto' and (select public.academia_es_miembro()));
create policy equipo_opiniones_borrar on public.equipo_opiniones for delete to authenticated
  using (usuario = (select auth.uid()) or (select public.academia_es_admin()));

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'equipo_opiniones') then
    alter publication supabase_realtime add table public.equipo_opiniones;
  end if;
end $$;

-- depósito privado «recorrido»: los archivos del recorrido solo los ven los integrantes con sesión iniciada
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recorrido', 'recorrido', false, 6291456, array['application/gzip'])
on conflict (id) do nothing;
create policy "recorrido: lo ven los integrantes" on storage.objects
  for select to authenticated using (bucket_id = 'recorrido' and (select public.academia_es_miembro()));
create policy "recorrido: el administrador sube" on storage.objects
  for insert to authenticated with check (bucket_id = 'recorrido' and (select public.academia_es_admin()));
