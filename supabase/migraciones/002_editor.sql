-- Editor de reels dentro del Cerebro web (21-dic-2026).
-- Los videos viven en Cloudflare R2, igual que los de la Academy (función academia-media, carpeta editor/).
-- Aquí solo van el catálogo de tomas, los reels y hooks guardados, y el uso de la IA con su tope.

-- 1. Catálogo de tomas del editor: solo el equipo lo lee; solo el administrador lo cambia
create table if not exists public.editor_catalogo (
  id text primary key default 'principal' check (id = 'principal'),
  datos jsonb not null,
  actualizado timestamptz not null default now()
);
alter table public.editor_catalogo enable row level security;
revoke all on public.editor_catalogo from anon;
create policy "editor_catalogo: el equipo lo lee" on public.editor_catalogo
  for select to authenticated using (public.academia_es_miembro());
create policy "editor_catalogo: el administrador lo cambia" on public.editor_catalogo
  for all to authenticated using (public.academia_es_admin()) with check (public.academia_es_admin());
create trigger editor_catalogo_tocar before update on public.editor_catalogo
  for each row execute function public.equipo_tocar();

-- 2. Reels y hooks guardados en el editor (antes, en la base del artifact de Claude)
create table if not exists public.editor_docs (
  coleccion text not null check (coleccion in ('reels', 'hooks')),
  id text not null check (id ~ '^[a-z0-9_-]{1,40}$'),
  datos jsonb not null check (pg_column_size(datos) <= 200000),
  autor uuid default auth.uid() references auth.users(id) on delete set null,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now(),
  primary key (coleccion, id)
);
alter table public.editor_docs enable row level security;
revoke all on public.editor_docs from anon;
create policy "editor_docs: el equipo los ve" on public.editor_docs
  for select to authenticated using (public.academia_es_miembro());
create policy "editor_docs: el equipo agrega" on public.editor_docs
  for insert to authenticated with check (public.academia_es_miembro() and autor = auth.uid());
create policy "editor_docs: el equipo edita" on public.editor_docs
  for update to authenticated using (public.academia_es_miembro()) with check (public.academia_es_miembro());
create policy "editor_docs: borra quien lo hizo o el administrador" on public.editor_docs
  for delete to authenticated using (autor = auth.uid() or public.academia_es_admin());
create trigger editor_docs_tocar before update on public.editor_docs
  for each row execute function public.equipo_tocar();
alter publication supabase_realtime add table public.editor_docs;

-- 3. Uso de la IA del editor: lo escribe solo la función editor-ia (con la llave del servidor)
create table if not exists public.editor_ia_uso (
  id bigint generated always as identity primary key,
  usuario uuid references auth.users(id) on delete set null,
  creado timestamptz not null default now(),
  modelo text not null default '',
  tokens_entrada integer not null default 0,
  tokens_salida integer not null default 0,
  costo_usd numeric(10, 5) not null default 0,
  ok boolean not null default true,
  error text
);
create index if not exists editor_ia_uso_creado on public.editor_ia_uso (creado);
alter table public.editor_ia_uso enable row level security;
revoke all on public.editor_ia_uso from anon;
revoke insert, update, delete on public.editor_ia_uso from authenticated;
create policy "editor_ia_uso: cada uno ve lo suyo; el administrador, todo" on public.editor_ia_uso
  for select to authenticated using (usuario = auth.uid() or public.academia_es_admin());

-- 4. Tope de la IA (el administrador lo puede cambiar en equipo_ajustes, clave 'ia')
insert into public.equipo_ajustes (clave, valor) values ('ia', jsonb_build_object(
  'topeMensualUSD', 20, 'topeDiarioPersona', 40, 'modelo', 'claude-sonnet-5-5',
  'precioEntradaPorMillon', 2, 'precioSalidaPorMillon', 10, 'maxTokens', 1500))
on conflict (clave) do nothing;
