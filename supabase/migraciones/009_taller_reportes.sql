-- 009 · Taller y reportes (29-dic-2026). Son tablas nuevas: ninguna de las que ya existían cambia.
-- equipo_taller: lo que cada integrante importa (los archivos van en Cloudflare R2, carpeta taller/).
-- equipo_reportes: un día cerrado por fila. equipo_bitacora: lo que se anota durante el día.

create table if not exists public.equipo_taller (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(titulo) between 1 and 90),
  nota text check (char_length(nota) <= 600),
  donde text not null default 'mostrar' check (donde in ('seccion', 'herramienta', 'cambio', 'mostrar')),
  principal text not null check (char_length(principal) between 1 and 300),
  archivos jsonb not null default '[]' check (jsonb_typeof(archivos) = 'array' and jsonb_array_length(archivos) <= 200),
  estado text not null default 'borrador' check (estado in ('borrador', 'propuesta', 'cambios', 'aprobada')),
  en_menu boolean not null default false,
  autor uuid not null default auth.uid() references auth.users(id) on delete cascade,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
create index if not exists equipo_taller_por_autor on public.equipo_taller (autor);

create table if not exists public.equipo_reportes (
  dia date primary key,
  resumen text not null default '' check (char_length(resumen) <= 400),
  datos jsonb not null check (jsonb_typeof(datos) = 'object'),
  compartido boolean not null default false,
  actualizado timestamptz not null default now()
);

create table if not exists public.equipo_bitacora (
  id uuid primary key default gen_random_uuid(),
  dia date not null default (now() at time zone 'America/Santiago')::date,
  tipo text not null default 'hecho' check (tipo in ('hecho', 'pendiente')),
  area text check (char_length(area) <= 30),
  texto text not null check (char_length(texto) between 1 and 240),
  link text check (link ~ '^https://' and char_length(link) <= 400),
  usuario uuid default auth.uid() references auth.users(id) on delete cascade,   -- vacío = lo anotó Claude
  creado timestamptz not null default now()
);
create index if not exists equipo_bitacora_por_dia on public.equipo_bitacora (dia);
create index if not exists equipo_bitacora_por_usuario on public.equipo_bitacora (usuario);

-- solo el administrador aprueba y deja páginas en el menú; una versión nueva de algo aprobado vuelve a opinión
create or replace function public.equipo_taller_cuidar() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null and not public.academia_es_admin() then new.en_menu := false; if new.estado in ('aprobada', 'cambios') then new.estado := 'borrador'; end if; end if;
    return new;
  end if;
  new.autor := old.autor; new.creado := old.creado;
  if auth.uid() is not null and not public.academia_es_admin() then
    new.en_menu := old.en_menu;
    if new.estado in ('aprobada', 'cambios') and new.estado is distinct from old.estado then raise exception 'Solo el administrador puede aprobar' using errcode = '42501'; end if;
    if new.archivos is distinct from old.archivos and old.estado = 'aprobada' then new.estado := 'propuesta'; new.en_menu := false; end if;
  end if;
  if new.estado <> 'aprobada' then new.en_menu := false; end if;
  if new.archivos is distinct from old.archivos or new.titulo is distinct from old.titulo or new.nota is distinct from old.nota then new.actualizado := now(); end if;
  return new;
end $$;
revoke all on function public.equipo_taller_cuidar() from public, anon, authenticated;
create or replace trigger equipo_taller_cuidar before insert or update on public.equipo_taller for each row execute function public.equipo_taller_cuidar();

alter table public.equipo_taller enable row level security;
alter table public.equipo_reportes enable row level security;
alter table public.equipo_bitacora enable row level security;
revoke all on table public.equipo_taller, public.equipo_reportes, public.equipo_bitacora from anon;
grant select, insert, update, delete on table public.equipo_taller, public.equipo_bitacora to authenticated;
grant select, update on table public.equipo_reportes to authenticated;

-- Taller: los borradores solo los ve quien los hizo
create policy equipo_taller_leer on public.equipo_taller for select to authenticated
  using ((select public.academia_es_miembro()) and (estado <> 'borrador' or autor = (select auth.uid())));
create policy equipo_taller_crear on public.equipo_taller for insert to authenticated
  with check ((select public.academia_es_miembro()) and autor = (select auth.uid()));
create policy equipo_taller_cambiar on public.equipo_taller for update to authenticated
  using (autor = (select auth.uid()) or (select public.academia_es_admin()))
  with check (autor = (select auth.uid()) or (select public.academia_es_admin()));
create policy equipo_taller_borrar on public.equipo_taller for delete to authenticated
  using (autor = (select auth.uid()) or (select public.academia_es_admin()));

-- Reportes: el administrador los ve todos; el resto, solo los días compartidos
create policy equipo_reportes_leer on public.equipo_reportes for select to authenticated
  using ((select public.academia_es_admin()) or (compartido and (select public.academia_es_miembro())));
create policy equipo_reportes_compartir on public.equipo_reportes for update to authenticated
  using ((select public.academia_es_admin())) with check ((select public.academia_es_admin()));

-- Bitácora: cada uno ve lo suyo; el administrador ve todo
create policy equipo_bitacora_leer on public.equipo_bitacora for select to authenticated
  using (usuario = (select auth.uid()) or (select public.academia_es_admin()));
create policy equipo_bitacora_crear on public.equipo_bitacora for insert to authenticated
  with check ((select public.academia_es_miembro()) and usuario = (select auth.uid()));
create policy equipo_bitacora_borrar on public.equipo_bitacora for delete to authenticated
  using (usuario = (select auth.uid()) or (select public.academia_es_admin()));

do $$ declare t text; begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['equipo_taller', 'equipo_reportes', 'equipo_bitacora'] loop
      if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = t) then execute format('alter publication supabase_realtime add table public.%I', t); end if;
    end loop;
  end if;
end $$;
