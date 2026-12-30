-- Migración 0032 — Lo que encontró la auditoría de seguridad.
--
-- Cuatro huecos que no dejaban leer nada de nadie, pero sí estorbar, falsear o gastar:
--
--   a. Una persona podía ocupar el identificador del registro de otra.
--   b. Una sesión robada podía destruir los sobres de claves de su dueño.
--   c. Cualquiera se daba por presente en un evento, y quien lidera podía cambiar de
--      quién era una inscripción.
--   d. El asistente contestaba sin límite a cualquiera que supiera escribir la petición.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **La clave primaria pasa a `(user_id, id)` donde el identificador se deduce.** El
--    Pulso de un día, un subrayado, un marcador y una entrada de la Biblioteca sacan el
--    suyo de lo que son, para que dos teléfonos sin conexión lleguen al mismo. Quien
--    supiera el `user_id` de otra persona —y en una iglesia se ven— podía calcularlos,
--    subir antes una fila propia con ese identificador y dejarla sin poder guardar los
--    suyos. Con la persona en la clave, cada cual tiene su sitio. En las demás tablas el
--    identificador es aleatorio, o sale de otro que lo es, y nadie puede adelantarse.
--
-- 2. **La purga une por las dos columnas.** Buscaba solo por `id`: con la clave nueva, lo
--    que venciera en una papelera se llevaría también la fila de otra persona con el
--    mismo identificador. Es la única función que borraba así.
--
-- 3. **Un dispositivo se retira y un sobre se queda.** La aplicación nunca los ha borrado
--    ni ha cambiado un sobre, y una sesión robada sí podía: en un teléfono nuevo, su
--    dueño no habría podido abrir nada de lo escrito. Borrar la fila de un dispositivo
--    servía además para que dejara de constar como retirado. Tampoco se elige ya la fecha
--    de un sobre: al haber dos de la misma clave vale el más antiguo, así que uno falso
--    con fecha de ayer habría hecho el mismo daño que borrar el bueno.
--
-- 4. **En las inscripciones decide un disparador, y no permisos por columna.** La
--    aplicación guarda con «inserta o actualiza», que reescribe todas las que manda,
--    también `user_id` y `event_id`. Como en la 0026, lo que venga del panel o de un
--    proceso del servidor no pasa por aquí.
--
-- 5. **Del asistente se guarda un número, y solo el de hoy.** Una fila por persona, que
--    se reescribe al cambiar el día: ni qué se preguntó, ni a qué hora, ni qué otros días
--    se usó. El tope lo pone la función Edge, que es donde se configura. Quien llame aquí
--    por su cuenta solo puede gastar lo suyo.
--
-- Compatible con todas las versiones de la aplicación: ninguna borra dispositivos ni
-- sobres, ni cambia un sobre, ni toca las inscripciones de otra manera.
--
-- Hay que aplicarla **antes** de desplegar la función `asistente` que cuenta. Sin
-- `fn_contar_consulta_ia`, esa función no contesta a nadie.
--
-- Reversión: volver a poner `primary key (id)` en las cuatro tablas (falla si ya hay dos
-- personas con el mismo identificador), `grant delete` en `devices` y
-- `user_key_envelopes`, `grant insert, update` en `user_key_envelopes`, crear de nuevo las
-- tres políticas que se quitan (están en la 0004), y borrar el disparador
-- `event_registrations_proteger`, la tabla `assistant_usage` y las dos funciones nuevas.
-- La purga puede quedarse como está.

-- ── a. Cada persona, su sitio ────────────────────────────────────────────

do $$
declare
  v_tabla text;
begin
  foreach v_tabla in array array[
    'spiritual_pulses', 'bible_highlights', 'bible_bookmarks', 'life_library_items'
  ] loop
    execute format(
      'alter table public.%I drop constraint %I, add constraint %I primary key (user_id, id)',
      v_tabla, v_tabla || '_pkey', v_tabla || '_pkey');
  end loop;
end
$$;

-- La de la 0022 con otra unión. No cambia nada más.
create or replace function public.fn_purgar_papelera(p_maximo integer default 5000)
returns table (purgados bigint, tablas_fallidas integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tabla regclass;
  v_filas bigint;
begin
  purgados := 0;
  tablas_fallidas := 0;

  -- Las tablas son las que avisan de lo que purgan. Purgar una que no avisara
  -- dejaría la copia de los demás dispositivos donde está.
  for v_tabla in
    select tgrelid::regclass
      from pg_trigger
     where tgfoid = 'public.fn_anotar_purga()'::regprocedure
     order by tgrelid::regclass::text
  loop
    begin
      -- `for update`: quien lo esté sacando de la papelera en este momento
      -- llega antes o después, nunca a medias. `skip locked`: si está en ello
      -- ahora mismo, se le deja.
      --
      -- Por persona e identificador: dos pueden tener el mismo (decisión 1).
      execute format(
        'with vencidos as (
           select user_id, id from %1$s
            where deleted_at <= now() - interval ''30 days''
            order by deleted_at
            limit $1
              for update skip locked
         )
         delete from %1$s registro using vencidos
          where registro.user_id = vencidos.user_id and registro.id = vencidos.id',
        v_tabla) using p_maximo;
      get diagnostics v_filas = row_count;
      purgados := purgados + v_filas;
    exception
      when others then
        tablas_fallidas := tablas_fallidas + 1;
        -- Solo la tabla y el código. El texto del error puede llevar datos de
        -- la fila (invariante 2).
        raise warning 'No se pudo purgar % (%)', v_tabla, sqlstate;
    end;
  end loop;

  return next;
end
$$;

-- ── b. Los dispositivos y los sobres no se borran ────────────────────────

drop policy devices_borrado_propio on public.devices;
drop policy user_key_envelopes_borrado_propio on public.user_key_envelopes;
drop policy user_key_envelopes_revocacion_propia on public.user_key_envelopes;

revoke delete on public.devices, public.user_key_envelopes from authenticated;
revoke insert, update on public.user_key_envelopes from authenticated;
grant insert (id, user_id, device_id, key_id, key_type, encrypted_key, encryption_method,
              key_version)
  on public.user_key_envelopes to authenticated;

-- ── c. Las inscripciones a un evento ─────────────────────────────────────

create or replace function public.fn_proteger_inscripcion()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- Apuntarse no es haber ido.
    if new.status = 'attended' then
      new.status := 'registered';
    end if;
    new.checked_in_at := null;
    new.registered_at := now();
    return new;
  end if;

  if (new.id, new.event_id, new.user_id, new.registered_at)
     is distinct from (old.id, old.event_id, old.user_id, old.registered_at) then
    raise insufficient_privilege using message = 'eso no se cambia desde la aplicación';
  end if;

  if exists (
    select 1 from public.church_events e
     where e.id = old.event_id and public.fn_lidera_iglesia(e.church_id)
  ) then
    return new;
  end if;

  if new.checked_in_at is distinct from old.checked_in_at
     or (new.status = 'attended' and old.status <> 'attended') then
    raise insufficient_privilege using message = 'la asistencia la anota quien lidera';
  end if;
  -- Apuntarse otra vez no borra que se estuvo.
  if old.status = 'attended' then
    new.status := 'attended';
  end if;
  return new;
end
$$;

revoke all on function public.fn_proteger_inscripcion() from public, anon, authenticated;

create trigger event_registrations_proteger
  before insert or update on public.event_registrations
  for each row execute function public.fn_proteger_inscripcion();

-- ── d. Cuántas veces se ha preguntado hoy al asistente ───────────────────

create table public.assistant_usage (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- En UTC, como todo.
  usage_date date not null,
  request_count integer not null,
  constraint assistant_usage_positivo check (request_count >= 1)
);

comment on table public.assistant_usage is
  'Cuántas veces ha preguntado hoy alguien al asistente. Nada más: ni qué, ni a qué hora, '
  'ni otros días. La escribe `fn_contar_consulta_ia` y no la lee nadie.';

alter table public.assistant_usage enable row level security;
alter table public.assistant_usage force row level security;

-- Sin ninguna otra política: desde la aplicación no se lee ni se escribe.
create policy dispositivo_autorizado on public.assistant_usage
  as restrictive for all to authenticated
  using ((select public.fn_dispositivo_autorizado()));

revoke all on public.assistant_usage from anon, authenticated;

create or replace function public.fn_contar_consulta_ia(p_tope integer)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := auth.uid();
  v_hoy date := (now() at time zone 'utc')::date;
begin
  if v_yo is null then
    raise insufficient_privilege using message = 'hace falta una sesión';
  end if;
  -- `security definer` se salta las políticas: a un teléfono retirado hay que
  -- cerrarle la puerta aquí (0024).
  perform public.fn_dispositivo_autorizado();

  if p_tope is null or p_tope < 1 then
    return false;
  end if;

  -- Contar y mirar el tope van en la misma sentencia: con muchas peticiones a la vez no
  -- se cuela ninguna. Las que no caben no suman.
  insert into public.assistant_usage as uso (user_id, usage_date, request_count)
  values (v_yo, v_hoy, 1)
  on conflict (user_id) do update
    set request_count = case when uso.usage_date = v_hoy then uso.request_count + 1 else 1 end,
        usage_date = v_hoy
    where uso.usage_date <> v_hoy or uso.request_count < p_tope;
  return found;
end
$$;

comment on function public.fn_contar_consulta_ia(integer) is
  'Apunta una pregunta al asistente y dice si cabe en el tope de hoy. La llama la función '
  'Edge `asistente` con la sesión de quien pregunta.';

revoke all on function public.fn_contar_consulta_ia(integer) from public, anon;
grant execute on function public.fn_contar_consulta_ia(integer) to authenticated;
