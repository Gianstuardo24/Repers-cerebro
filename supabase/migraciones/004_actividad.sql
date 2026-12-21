-- Actividad del equipo (21-dic-2026): quién tuvo abierto el Cerebro y qué cambió. Solo lo ve el administrador.

-- 1. Presencia: la última vez que cada uno tuvo el Cerebro abierto (la escribe cada uno; la lee solo el administrador)
create table if not exists public.equipo_presencia (
  usuario uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  visto timestamptz not null default now(),
  donde text not null default '' check (length(donde) <= 40)
);
alter table public.equipo_presencia enable row level security;
revoke all on public.equipo_presencia from anon;
create policy "presencia: cada uno registra la suya" on public.equipo_presencia
  for insert to authenticated with check (usuario = auth.uid() and public.academia_es_miembro());
create policy "presencia: cada uno actualiza la suya" on public.equipo_presencia
  for update to authenticated using (usuario = auth.uid()) with check (usuario = auth.uid());
create policy "presencia: cada uno ve la suya; el administrador, todas" on public.equipo_presencia
  for select to authenticated using (usuario = auth.uid() or public.academia_es_admin());

-- 2. Registro de cambios en tareas, fechas, lista para cotizar y editor: lo escriben los disparadores; lo lee solo el administrador
create table if not exists public.equipo_actividad (
  id bigint generated always as identity primary key,
  creado timestamptz not null default now(),
  usuario uuid,
  tabla text not null,
  accion text not null check (accion in ('crear', 'cambiar', 'borrar')),
  titulo text,
  detalle jsonb not null default '{}'::jsonb
);
create index if not exists equipo_actividad_creado on public.equipo_actividad (creado desc);
alter table public.equipo_actividad enable row level security;
revoke all on public.equipo_actividad from anon;
revoke insert, update, delete on public.equipo_actividad from authenticated;
create policy "actividad: solo la ve el administrador" on public.equipo_actividad
  for select to authenticated using (public.academia_es_admin());

create or replace function public.equipo_registrar() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  fila jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  antes jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) end;
  cambios jsonb := '{}'::jsonb;
  k text;
  v jsonb;
begin
  if tg_op = 'UPDATE' then
    for k, v in select key, value from jsonb_each(fila) loop
      if k in ('actualizado', 'creado') or v is not distinct from (antes -> k) then continue; end if;
      -- textos y números: antes y después; objetos grandes (por ejemplo, un reel guardado): solo que cambió
      cambios := cambios || jsonb_build_object(k,
        case when jsonb_typeof(v) in ('object', 'array') or jsonb_typeof(antes -> k) in ('object', 'array')
             then to_jsonb(true)
             else jsonb_build_array(antes -> k, v) end);
    end loop;
    if cambios = '{}'::jsonb then return null; end if;
  end if;
  if tg_table_name = 'editor_docs' then
    cambios := cambios || jsonb_build_object('_coleccion', fila ->> 'coleccion');
  end if;
  insert into public.equipo_actividad (usuario, tabla, accion, titulo, detalle)
  values (auth.uid(), tg_table_name,
          case tg_op when 'INSERT' then 'crear' when 'UPDATE' then 'cambiar' else 'borrar' end,
          left(coalesce(fila ->> 'titulo', fila ->> 'item', fila -> 'datos' ->> 'nombre', fila -> 'datos' ->> 'texto', fila ->> 'id'), 160),
          cambios);
  return null;
end $$;
revoke execute on function public.equipo_registrar() from public, anon, authenticated;

create trigger equipo_tareas_actividad after insert or update or delete on public.equipo_tareas
  for each row execute function public.equipo_registrar();
create trigger equipo_fechas_actividad after insert or update or delete on public.equipo_fechas
  for each row execute function public.equipo_registrar();
create trigger equipo_cotizar_actividad after insert or update or delete on public.equipo_cotizar
  for each row execute function public.equipo_registrar();
create trigger editor_docs_actividad after insert or update or delete on public.editor_docs
  for each row execute function public.equipo_registrar();

alter publication supabase_realtime add table public.equipo_actividad;
