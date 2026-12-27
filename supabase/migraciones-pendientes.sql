-- ═══════════════════════════════════════════════════════════════════════
-- QFaith · Migraciones desde la 0021
--
-- ARCHIVO GENERADO. No lo edites: se regenera desde supabase/migrations/.
-- Solo las migraciones 0021 en adelante. Para una base que ya tiene
-- aplicadas las anteriores. Comprueba en cuál estás con:
--
--   select version from public.schema_migrations order by version;
--
-- No incluye supabase/tests/00_sustituto_auth.sql, que solo sirve para
-- ejecutar las migraciones en un PostgreSQL local: en Supabase, el esquema
-- `auth` y la función `auth.uid()` los proporciona la propia plataforma.
-- ═══════════════════════════════════════════════════════════════════════

do $$
begin
  if not exists (select 1 from public.schema_migrations where version = '0020_ajustes_de_notificacion') then
    raise exception 'Antes de esto falta aplicar la migración 0020_ajustes_de_notificacion. No se ha cambiado nada.';
  end if;
end $$;

-- ───────────────────────────────────────────────────────────
-- 0021_eliminacion_de_cuentas.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0021 — La eliminación de cuenta se ejecuta (Documentos 5, 12, 13).
--
-- Desde la 0002 se podía **pedir** la eliminación. Nadie la hacía: la fila se
-- quedaba en `pendiente` para siempre, con la aplicación diciendo «se
-- eliminará dentro de N días».
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **El plazo lo pone el servidor.** Antes lo mandaba el cliente y solo se
--    exigía que fuera posterior a la solicitud: un segundo bastaba. Mientras
--    nadie ejecutaba nada daba igual. Ahora, quien robara una sesión podría
--    borrar la cuenta de otra persona en el acto y sin vuelta atrás.
--
-- 2. **Se borra al usuario de `auth.users` y lo demás cae detrás.** Todas las
--    tablas personales cuelgan de él con `on delete cascade`. Borrar tabla por
--    tabla obligaría a acordarse de esta función cada vez que se añada una.
--
-- 3. **Cada cuenta va por separado.** Que una falle no puede dejar a las demás
--    sin borrar. La que falla sigue `pendiente` y se reintenta al día
--    siguiente.
--
-- 4. **De lo hecho queda un número y una fecha, y nada más.** El identificador
--    de la solicitud es aleatorio y no apunta a nadie una vez borrada la fila.
--    Sirve para demostrar que se cumplió y para que el teléfono de esa persona
--    sepa que ya puede borrar lo que guarda. Con el identificador del
--    **usuario** no se podría: quien comparte iglesia con alguien lo conoce, y
--    podría preguntar si se ha dado de baja.
--
-- 5. **Los archivos van aparte.** Supabase no deja borrar de Storage con SQL:
--    se iría la fila y se quedaría el archivo. Lo hace la función Edge
--    `limpieza`, a la que esta migración dice qué archivos ya no tienen
--    cuenta. Entre una cosa y otra son ruido: la clave de cada archivo estaba
--    en la ficha, que ya no existe.
--
-- Reversión: `select cron.unschedule('qfaith-eliminar-cuentas');` detiene el
-- proceso. Lo ya eliminado no se puede recuperar, que es de lo que se trata.

-- ── El plazo ─────────────────────────────────────────────────────────────

create or replace function public.fn_fijar_plazo_de_eliminacion()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.requested_at := now();
  -- Los mismos 30 días que la papelera. La aplicación los anuncia antes de
  -- confirmar (`DIAS_DE_GRACIA`): si cambian aquí, cambian allí.
  new.scheduled_for := now() + interval '30 days';
  new.status := 'pendiente';
  new.cancelled_at := null;
  new.completed_at := null;
  return new;
end
$$;

create trigger account_deletion_requests_plazo
  before insert on public.account_deletion_requests
  for each row execute function public.fn_fijar_plazo_de_eliminacion();

-- Las que ya existían también cumplen el plazo entero.
update public.account_deletion_requests
   set scheduled_for = greatest(scheduled_for, requested_at + interval '30 days')
 where status = 'pendiente';

-- Lo único que se puede hacer con una solicitud es cancelarla. Las columnas se
-- cierran además de la política: `with check` no ve la fila anterior, así que
-- no puede saber si alguien ha movido la fecha.
revoke update on public.account_deletion_requests from authenticated;
grant update (status, cancelled_at) on public.account_deletion_requests to authenticated;

drop policy account_deletion_requests_cancelacion_propia on public.account_deletion_requests;
create policy account_deletion_requests_cancelacion_propia on public.account_deletion_requests
  for update using (user_id = (select auth.uid()) and status = 'pendiente')
  with check (user_id = (select auth.uid()) and status = 'cancelada');

-- ── Lo que queda después ─────────────────────────────────────────────────

create table public.completed_account_deletions (
  -- El de la solicitud. Ver decisión 4: no hay forma de llegar de aquí a nadie.
  request_id uuid primary key,
  completed_at timestamptz not null default now()
);

comment on table public.completed_account_deletions is
  'Prueba de que una eliminación se ejecutó. Nunca de quién era la cuenta.';

alter table public.completed_account_deletions enable row level security;
alter table public.completed_account_deletions force row level security;
revoke all on public.completed_account_deletions from anon, authenticated;

/* Cuáles de estas solicitudes se han ejecutado ya.
 *
 * La llama un teléfono **sin sesión**, porque la cuenta ya no existe. Solo
 * contesta a quien trae el identificador de la solicitud, que únicamente ha
 * visto su dueño. */
create or replace function public.fn_eliminaciones_completadas(p_solicitudes uuid[])
returns setof uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select request_id
    from public.completed_account_deletions
   where request_id = any (p_solicitudes[1:20]);
$$;

revoke all on function public.fn_eliminaciones_completadas(uuid[]) from public;
grant execute on function public.fn_eliminaciones_completadas(uuid[]) to anon, authenticated;

-- ── El borrado ───────────────────────────────────────────────────────────

create or replace function public.fn_eliminar_cuentas_vencidas(p_maximo integer default 100)
returns table (eliminadas integer, fallidas integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_solicitud record;
begin
  eliminadas := 0;
  fallidas := 0;

  -- `for update`: quien cancele en este momento llega antes o después, nunca a
  -- medias. `skip locked`: si está cancelando ahora mismo, se le deja.
  for v_solicitud in
    select id, user_id
      from public.account_deletion_requests
     where status = 'pendiente' and scheduled_for <= now()
     order by scheduled_for
     limit p_maximo
       for update skip locked
  loop
    begin
      insert into public.completed_account_deletions (request_id) values (v_solicitud.id);

      -- La auditoría se conserva sin nadie detrás: el usuario queda a nulo por
      -- su clave foránea, y aquí se va lo demás que podría señalarle.
      update public.audit_events
         set ip_hash = null, metadata = '{}'::jsonb
       where user_id = v_solicitud.user_id;

      delete from auth.users where id = v_solicitud.user_id;
      eliminadas := eliminadas + 1;
    exception
      when others then
        fallidas := fallidas + 1;
        -- Solo el código. El texto del error puede llevar datos de la fila
        -- (invariante 2).
        raise warning 'No se pudo eliminar una cuenta (%)', sqlstate;
    end;
  end loop;

  return next;
end
$$;

-- Nadie con sesión puede lanzarlo, ni para su propia cuenta: el camino es la
-- solicitud, que se puede cancelar.
revoke all on function public.fn_eliminar_cuentas_vencidas(integer)
  from public, anon, authenticated;
grant execute on function public.fn_eliminar_cuentas_vencidas(integer) to service_role;

-- ── Los archivos que se quedan sin cuenta ────────────────────────────────

create or replace function public.fn_archivos_sin_cuenta(p_maximo integer default 500)
returns setof text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select objeto.name
    from storage.objects objeto
   where objeto.bucket_id = 'archivos-privados'
     and not exists (
       select 1 from auth.users usuario
        where usuario.id::text = split_part(objeto.name, '/', 1)
     )
   order by objeto.name
   limit p_maximo;
$$;

comment on function public.fn_archivos_sin_cuenta(integer) is
  'Archivos cuyo dueño ya no existe. Los borra la función Edge `limpieza`.';

revoke all on function public.fn_archivos_sin_cuenta(integer) from public, anon, authenticated;
grant execute on function public.fn_archivos_sin_cuenta(integer) to service_role;

-- ── Todos los días ───────────────────────────────────────────────────────
--
-- `pg_cron` viene con Supabase. En un PostgreSQL local no está y se salta con
-- un aviso; en el proyecto real, si no se pudiera programar, la migración
-- **falla entera**: aplicarla sin que nada la ejecute es volver a donde
-- estábamos, y sin que se note.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule(
      'qfaith-eliminar-cuentas',
      '17 3 * * *',
      'select * from public.fn_eliminar_cuentas_vencidas()'
    );
  else
    raise notice 'pg_cron no está disponible: las eliminaciones no se ejecutarán solas.';
  end if;
end
$$;

-- ───────────────────────────────────────────────────────────
-- Registro de migraciones aplicadas
-- ───────────────────────────────────────────────────────────

create table if not exists public.schema_migrations (
  version text primary key,
  applied_at timestamptz not null default now()
);

alter table public.schema_migrations enable row level security;
-- Sin políticas y sin privilegios: es información de operación, no del
-- usuario. Solo la ve quien entra por el panel o con la clave de servicio.
revoke all on public.schema_migrations from anon, authenticated;

insert into public.schema_migrations (version) values
  ('0021_eliminacion_de_cuentas')
on conflict (version) do nothing;
