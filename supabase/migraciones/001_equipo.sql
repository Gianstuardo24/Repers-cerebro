-- Cerebro del equipo (página web, mismo login de la Academy): tablas equipo_*
-- Aplicada el 21-dic-2026 en el proyecto «Cerebro Repers».
-- Permisos: solo integrantes de la Academy (academia_es_miembro); borrar, solo el administrador (academia_es_admin).

create table if not exists public.equipo_tareas (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(titulo) between 1 and 200),
  persona text not null,
  area text,
  estado text not null default 'hacer' check (estado in ('hacer','curso','listo')),
  vence date,
  listo_cuando text check (listo_cuando is null or char_length(listo_cuando) <= 300),
  vista boolean not null default false,
  hecha date,
  creada date not null default current_date,
  creada_por text,
  actualizado timestamptz not null default now()
);

create table if not exists public.equipo_fechas (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(titulo) between 1 and 120),
  fecha date not null,
  hora text,
  persona text not null default 'todos',
  creada_por text,
  creada date not null default current_date
);

create table if not exists public.equipo_ajustes (
  clave text primary key,
  valor jsonb not null default '{}'::jsonb,
  actualizado timestamptz not null default now()
);

create table if not exists public.equipo_cotizar (
  id uuid primary key default gen_random_uuid(),
  orden int not null default 0,
  categoria text not null default 'Otros',
  item text not null check (char_length(item) between 1 and 200),
  proveedor text,
  cantidad numeric,
  precio numeric,
  estado text not null default 'Falta precio',
  nota text,
  actualizado timestamptz not null default now()
);
comment on column public.equipo_cotizar.precio is 'Precio por unidad con IVA, en pesos chilenos';
comment on column public.equipo_cotizar.nota is 'Texto libre; los links van como [texto](https://...)';

-- «actualizado» se pone solo al editar
create or replace function public.equipo_tocar() returns trigger
language plpgsql set search_path = public as $$
begin new.actualizado := now(); return new; end $$;
drop trigger if exists equipo_tareas_tocar on public.equipo_tareas;
create trigger equipo_tareas_tocar before update on public.equipo_tareas for each row execute function public.equipo_tocar();
drop trigger if exists equipo_cotizar_tocar on public.equipo_cotizar;
create trigger equipo_cotizar_tocar before update on public.equipo_cotizar for each row execute function public.equipo_tocar();
drop trigger if exists equipo_ajustes_tocar on public.equipo_ajustes;
create trigger equipo_ajustes_tocar before update on public.equipo_ajustes for each row execute function public.equipo_tocar();

-- seguridad por filas
alter table public.equipo_tareas enable row level security;
alter table public.equipo_fechas enable row level security;
alter table public.equipo_ajustes enable row level security;
alter table public.equipo_cotizar enable row level security;

revoke all on table public.equipo_tareas, public.equipo_fechas, public.equipo_ajustes, public.equipo_cotizar from anon;
grant select, insert, update, delete on table public.equipo_tareas, public.equipo_fechas, public.equipo_ajustes, public.equipo_cotizar to authenticated;

create policy equipo_tareas_leer on public.equipo_tareas for select to authenticated using (public.academia_es_miembro());
create policy equipo_tareas_crear on public.equipo_tareas for insert to authenticated with check (public.academia_es_miembro());
create policy equipo_tareas_editar on public.equipo_tareas for update to authenticated using (public.academia_es_miembro()) with check (public.academia_es_miembro());
create policy equipo_tareas_borrar on public.equipo_tareas for delete to authenticated using (public.academia_es_admin());

create policy equipo_fechas_leer on public.equipo_fechas for select to authenticated using (public.academia_es_miembro());
create policy equipo_fechas_crear on public.equipo_fechas for insert to authenticated with check (public.academia_es_miembro());
create policy equipo_fechas_editar on public.equipo_fechas for update to authenticated using (public.academia_es_miembro()) with check (public.academia_es_miembro());
create policy equipo_fechas_borrar on public.equipo_fechas for delete to authenticated using (public.academia_es_admin());

create policy equipo_cotizar_leer on public.equipo_cotizar for select to authenticated using (public.academia_es_miembro());
create policy equipo_cotizar_crear on public.equipo_cotizar for insert to authenticated with check (public.academia_es_miembro());
create policy equipo_cotizar_editar on public.equipo_cotizar for update to authenticated using (public.academia_es_miembro()) with check (public.academia_es_miembro());
create policy equipo_cotizar_borrar on public.equipo_cotizar for delete to authenticated using (public.academia_es_admin());

create policy equipo_ajustes_leer on public.equipo_ajustes for select to authenticated using (public.academia_es_miembro());
create policy equipo_ajustes_crear on public.equipo_ajustes for insert to authenticated with check (public.academia_es_admin());
create policy equipo_ajustes_editar on public.equipo_ajustes for update to authenticated using (public.academia_es_admin()) with check (public.academia_es_admin());
create policy equipo_ajustes_borrar on public.equipo_ajustes for delete to authenticated using (public.academia_es_admin());

-- cambios en vivo para el equipo
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.equipo_tareas, public.equipo_fechas, public.equipo_ajustes, public.equipo_cotizar;
  end if;
end $$;
