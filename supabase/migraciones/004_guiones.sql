-- Guiones de anuncios dentro del Cerebro web (23-dic-2026). Aplicada en el proyecto «Cerebro Repers».
-- guiones_videos: el contenido base (videos, escenas y opciones de frases). Lo cambia solo el administrador.
-- guiones_versiones: lo que se elige y edita. «oficial» es la del administrador y la ven todos;
-- cada integrante puede tener la suya, que solo ve esa persona hasta que la presenta al equipo.
create table if not exists public.guiones_videos (
  id text primary key check (id ~ '^[a-z0-9_]{1,30}$'),
  orden int not null default 0,
  datos jsonb not null check (pg_column_size(datos) <= 200000),
  actualizado timestamptz not null default now()
);
create table if not exists public.guiones_versiones (
  video text not null references public.guiones_videos(id) on delete cascade,
  clave text not null,
  autor uuid not null default auth.uid() references auth.users(id) on delete cascade,
  datos jsonb not null default '{}'::jsonb check (pg_column_size(datos) <= 200000),
  anterior jsonb check (anterior is null or pg_column_size(anterior) <= 200000),
  presentada boolean not null default false,
  actualizado timestamptz not null default now(),
  primary key (video, clave),
  check (clave = 'oficial' or clave = autor::text)
);
create index if not exists guiones_versiones_autor on public.guiones_versiones (autor);
alter table public.guiones_videos enable row level security;
alter table public.guiones_versiones enable row level security;
revoke all on public.guiones_videos, public.guiones_versiones from anon, authenticated;
grant select, insert, update, delete on public.guiones_videos, public.guiones_versiones to authenticated;

create policy "guiones_videos: el equipo los ve" on public.guiones_videos
  for select to authenticated using (public.academia_es_miembro());
create policy "guiones_videos: el administrador agrega" on public.guiones_videos
  for insert to authenticated with check (public.academia_es_admin());
create policy "guiones_videos: el administrador edita" on public.guiones_videos
  for update to authenticated using (public.academia_es_admin()) with check (public.academia_es_admin());
create policy "guiones_videos: el administrador borra" on public.guiones_videos
  for delete to authenticated using (public.academia_es_admin());

create policy "guiones_versiones: oficial, presentadas y la propia" on public.guiones_versiones
  for select to authenticated using (public.academia_es_miembro() and (clave = 'oficial' or presentada or autor = (select auth.uid())));
create policy "guiones_versiones: cada uno crea la suya" on public.guiones_versiones
  for insert to authenticated with check (public.academia_es_miembro() and autor = (select auth.uid()) and (clave = (select auth.uid())::text or public.academia_es_admin()));
create policy "guiones_versiones: cada uno edita la suya" on public.guiones_versiones
  for update to authenticated using (autor = (select auth.uid()) and (clave <> 'oficial' or public.academia_es_admin()))
  with check (public.academia_es_miembro() and autor = (select auth.uid()) and (clave = (select auth.uid())::text or public.academia_es_admin()));
create policy "guiones_versiones: cada uno borra la suya" on public.guiones_versiones
  for delete to authenticated using (autor = (select auth.uid()) and (clave <> 'oficial' or public.academia_es_admin()));

create trigger guiones_videos_tocar before update on public.guiones_videos for each row execute function public.equipo_tocar();
create trigger guiones_versiones_tocar before update on public.guiones_versiones for each row execute function public.equipo_tocar();
alter publication supabase_realtime add table public.guiones_videos, public.guiones_versiones;
