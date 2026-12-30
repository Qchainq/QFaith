-- ═══════════════════════════════════════════════════════════════════════
-- QFaith · Migraciones desde la 0031
--
-- ARCHIVO GENERADO. No lo edites: se regenera desde supabase/migrations/.
-- Solo las migraciones 0031 en adelante. Para una base que ya tiene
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
  if not exists (select 1 from public.schema_migrations where version = '0030_agenda') then
    raise exception 'Antes de esto falta aplicar la migración 0030_agenda. No se ha cambiado nada.';
  end if;
end $$;

-- ───────────────────────────────────────────────────────────
-- 0031_lo_de_un_lider.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0031 — Lo propio de un líder: reuniones, personas y predicaciones.
--
-- La agenda decía cuándo es una reunión, pero no qué se iba a tratar ni qué se acordó;
-- con quién era un café, pero no quién es; y de una predicación no decía nada.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Tres tablas, y las tres iguales.**
--
--      · `encounters` — lo de una vez con alguien: los puntos por tratar y lo que se
--        habló. De una reunión que se repite hay uno por cada día, y no todo dentro de
--        la cita: la de cada martes pesaría más cada semana, y corregir la hora en un
--        teléfono chocaría con apuntar un punto en otro.
--      · `people` — a quién acompaña: su nombre, unas notas y su cumpleaños.
--      · `teachings` — lo que prepara para predicar o enseñar, y cuánto lleva.
--
-- 2. **Todo cifrado, y ninguna columna suelta.** Ni de quién es un cumpleaños, ni qué
--    día se predica, ni de qué cita es un encuentro: el servidor solo sabe cuántas filas
--    hay. Aquí importa más que en ninguna otra tabla, porque quien se nombra es otra
--    persona, que no ha aceptado nada.
--
-- 3. **Los acuerdos no están aquí.** Un acuerdo es una tarea, y las tareas ya tienen
--    sitio en `agenda_items`. A quién se le encargó y de qué reunión salió va dentro de
--    lo cifrado de la tarea.
--
-- 4. **Nada se copia ni se enlaza a la vista.** Las citas y las oraciones de una persona
--    se buscan en el teléfono por su nombre. Una columna que enlazara `people` con
--    `agenda_items` contaría cuántas veces se ve con cada cual.
--
-- 5. **Con la clave de la agenda.** Son parte de ella y se abren con ella: otra clave no
--    protegería de nada más, y obligaría a repartirla a las cuentas que ya existen.
--
-- Compatible con las versiones anteriores de la aplicación, que no las conocen. Para
-- volver atrás: `drop table public.encounters, public.people, public.teachings`, que
-- borra lo que cada cual haya escrito.

create table public.encounters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,

  -- De qué cita y de qué día es, con quién, los puntos y lo que se habló.
  encrypted_payload text not null,
  encryption_version smallint not null default 1,
  key_id uuid not null,
  nonce text not null,
  content_hash text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version bigint not null default 1,
  last_modified_device_id uuid references public.devices (id) on delete set null,
  sync_revision bigint not null default 0,

  constraint encounters_payload_no_vacio check (length(encrypted_payload) > 0),
  constraint encounters_nonce_no_vacio check (length(nonce) > 0),
  constraint encounters_version_positiva check (version >= 1)
);

create table public.people (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,

  -- El nombre, los que tuvo antes, el cumpleaños y las notas.
  encrypted_payload text not null,
  encryption_version smallint not null default 1,
  key_id uuid not null,
  nonce text not null,
  content_hash text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version bigint not null default 1,
  last_modified_device_id uuid references public.devices (id) on delete set null,
  sync_revision bigint not null default 0,

  constraint people_payload_no_vacio check (length(encrypted_payload) > 0),
  constraint people_nonce_no_vacio check (length(nonce) > 0),
  constraint people_version_positiva check (version >= 1)
);

create table public.teachings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,

  -- El título, el día, el sitio, los pasajes, la idea, el bosquejo y los pasos.
  encrypted_payload text not null,
  encryption_version smallint not null default 1,
  key_id uuid not null,
  nonce text not null,
  content_hash text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version bigint not null default 1,
  last_modified_device_id uuid references public.devices (id) on delete set null,
  sync_revision bigint not null default 0,

  constraint teachings_payload_no_vacio check (length(encrypted_payload) > 0),
  constraint teachings_nonce_no_vacio check (length(nonce) > 0),
  constraint teachings_version_positiva check (version >= 1)
);

comment on table public.encounters is
  'Los puntos por tratar y lo que se habló una vez con alguien. Cifrado entero, también '
  'qué día fue, con quién y de qué cita. Solo lo lee su dueño.';
comment on table public.people is
  'Las personas a las que alguien acompaña. Cifradas enteras, también el nombre y el '
  'cumpleaños. Solo las lee su dueño: ni su iglesia ni la empresa.';
comment on table public.teachings is
  'Lo que alguien prepara para predicar o enseñar. Cifrado entero, también el día y el '
  'pasaje. Solo lo lee su dueño.';

-- ── Lo que llevan las tres, igual que las demás ──────────────────────────

do $$
declare
  v_tabla text;
begin
  foreach v_tabla in array array['encounters', 'people', 'teachings'] loop
    execute format(
      'create index %I on public.%I (user_id, sync_revision)',
      v_tabla || '_user_revision_idx', v_tabla
    );
    execute format(
      'create index %I on public.%I (deleted_at) where deleted_at is not null',
      v_tabla || '_papelera_idx', v_tabla
    );

    execute format(
      'create trigger %I before update on public.%I
         for each row execute function public.fn_actualizar_updated_at()',
      v_tabla || '_updated_at', v_tabla
    );
    execute format(
      'create trigger %I before update on public.%I
         for each row execute function public.fn_incrementar_version()',
      v_tabla || '_version', v_tabla
    );
    execute format(
      'create trigger %I before insert or update on public.%I
         for each row execute function public.fn_registrar_cambio_sincronizacion()',
      v_tabla || '_sync_log', v_tabla
    );

    -- La papelera, como en todas (0022).
    execute format(
      'create trigger %I before insert or update on public.%I
         for each row execute function public.fn_fechar_papelera()',
      v_tabla || '_papelera', v_tabla
    );
    execute format(
      'create trigger %I after delete on public.%I
         for each row execute function public.fn_anotar_purga()',
      v_tabla || '_purga', v_tabla
    );

    -- **No hay política para el liderazgo de la iglesia, y no debe añadirse ninguna.**
    execute format('alter table public.%I enable row level security', v_tabla);
    execute format('alter table public.%I force row level security', v_tabla);
    execute format(
      'create policy %I on public.%I
         for select using (user_id = (select auth.uid()))',
      v_tabla || '_lectura_propia', v_tabla
    );
    execute format(
      'create policy %I on public.%I
         for insert with check (user_id = (select auth.uid()))',
      v_tabla || '_insercion_propia', v_tabla
    );
    execute format(
      'create policy %I on public.%I
         for update using (user_id = (select auth.uid()))
         with check (user_id = (select auth.uid()))',
      v_tabla || '_actualizacion_propia', v_tabla
    );
    -- Un teléfono retirado no entra tampoco aquí (0024).
    execute format(
      'create policy dispositivo_autorizado on public.%I
         as restrictive for all to authenticated
         using ((select public.fn_dispositivo_autorizado()))',
      v_tabla
    );

    -- Sin `delete`: lo que se borra se marca (invariante 6). `anon`, nada.
    execute format('revoke all on public.%I from anon, authenticated', v_tabla);
    execute format('grant select, insert, update on public.%I to authenticated', v_tabla);
  end loop;
end $$;

-- ───────────────────────────────────────────────────────────
-- 0032_arreglos_de_seguridad.sql
-- ───────────────────────────────────────────────────────────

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

-- ───────────────────────────────────────────────────────────
-- 0033_revisiones_en_orden.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0033 — Las revisiones de una persona se ven en el orden en que se dan.
--
-- Cada teléfono apunta hasta qué revisión ha leído y pide lo que venga después. Eso solo
-- vale si, al ver una, ya no puede aparecer otra menor. Y podía: la revisión se da **al
-- escribir** y no se ve **hasta confirmar**. Dos teléfonos de la misma persona escribiendo
-- a la vez podían recibir la 10 y la 11 y confirmar primero la 11. Quien leyera en ese
-- momento apuntaba la 11, y la 10 no la pedía nunca más.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Un turno por persona, hasta confirmar.** Quien escribe pide el turno antes de
--    recibir la revisión y lo suelta al confirmar. Así las de una misma persona se ven en
--    el orden en que se dieron. Entre personas distintas no hace falta ningún orden, y
--    nadie espera a nadie: cada cual solo lee lo suyo.
--
-- 2. **La purga también lo pide.** Sus avisos llevan revisión de la misma secuencia y se
--    leen con el mismo cursor. Guarda el turno de cada persona de la que quita algo hasta
--    que termina entera: es de madrugada, y quien escriba justo entonces espera un momento.
--
-- 3. **En un solo sitio.** Las dos funciones que daban revisiones la piden a esta. Una
--    tercera que se la saltara volvería a abrir el hueco: lo dice la batería 21.
--
-- Compatible con las versiones anteriores de la aplicación: no cambia ni una columna. Para
-- volver atrás, `fn_registrar_cambio_sincronizacion` de la 0003 y `fn_anotar_purga` de la
-- 0022.

create function public.fn_siguiente_revision(p_usuario uuid)
returns bigint
language plpgsql
set search_path = public, pg_temp
as $$
begin
  -- Antes que la revisión, no a la vez: si no, se podría recibir y luego esperar.
  perform pg_advisory_xact_lock(hashtextextended('sync_revision:' || p_usuario::text, 0));
  return nextval('public.sync_revision_seq');
end
$$;

comment on function public.fn_siguiente_revision(uuid) is
  'La revisión de un cambio de esta persona. Quien la recibe confirma antes de que otro '
  'cambio suyo reciba la siguiente.';

-- Solo la llaman los disparadores. Quien tuviera sesión podría gastar revisiones o dejar
-- esperando a otra persona.
revoke all on function public.fn_siguiente_revision(uuid) from public, anon, authenticated;

-- ── Los cambios (0003) ───────────────────────────────────────────────────

create or replace function public.fn_registrar_cambio_sincronizacion()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_revision bigint;
  v_operacion public.sync_operation;
  v_fila record;
begin
  v_fila := coalesce(new, old);
  v_revision := public.fn_siguiente_revision(v_fila.user_id);

  if tg_op = 'INSERT' then
    v_operacion := 'create';
  elsif tg_op = 'DELETE' then
    v_operacion := 'delete';
  elsif new.deleted_at is not null and old.deleted_at is null then
    -- El borrado normal es lógico: se propaga como delete para que los otros
    -- dispositivos lo retiren de su vista.
    v_operacion := 'delete';
  else
    v_operacion := 'update';
  end if;

  insert into public.sync_change_log (user_id, entity_type, entity_id, operation, revision, device_id)
  values (
    v_fila.user_id,
    tg_table_name,
    v_fila.id,
    v_operacion,
    v_revision,
    v_fila.last_modified_device_id
  );

  if tg_op = 'DELETE' then
    return old;
  end if;

  new.sync_revision := v_revision;
  return new;
end
$$;

-- ── Los avisos de purga (0022) ───────────────────────────────────────────

create or replace function public.fn_anotar_purga()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  -- Si es la cuenta entera la que se va, no queda nadie a quien avisar.
  if exists (select 1 from auth.users where id = old.user_id) then
    insert into public.purged_records (user_id, entity_type, entity_id, revision)
    values (old.user_id, tg_table_name, old.id, public.fn_siguiente_revision(old.user_id))
    on conflict (user_id, entity_type, entity_id)
      do update set revision = excluded.revision, purged_at = now();
  end if;
  return null;
end
$$;

-- ───────────────────────────────────────────────────────────
-- 0034_al_salir_de_la_iglesia.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0034 — Los eventos de la iglesia: salir de ellos y que quepa quien va.
--
-- Quien salía de su iglesia seguía apuntado a lo que hubiera por delante, y quien la
-- dirige lo seguía viendo. Y el aforo se podía escribir, pero no lo miraba nadie.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Al salir se anula lo que no ha pasado.** Lo pasado se queda: ya ocurrió, y
--    borrarlo cambiaría quién estuvo.
--
-- 2. **El aforo se cuenta con la fila del evento bloqueada.** Sin eso, dos personas que
--    se apuntan a la vez a la última plaza se cuentan sin verse, y entran las dos.
--
-- 3. **Se mira después de escribir, no antes.** Las políticas ya han pasado: a quien no
--    es de esa iglesia se le dice que no puede, y no si quedan plazas.
--
-- 4. **Quien ya estaba apuntado no se cae.** Si después se rebaja el aforo, nadie pierde
--    su sitio: solo no entra nadie más.
--
-- 5. **Se dice cuántas plazas quedan, y no quién va.** Es lo único que devuelve
--    `plazas_libres`, y solo a quien ya ve el evento.
--
-- Reversión: devolver `fn_al_salir_de_la_iglesia` a como la deja la 0026 y borrar los dos
-- disparadores y las dos funciones nuevas. Las inscripciones anuladas se quedan así.

-- ── Al salir de la iglesia ───────────────────────────────────────────────

-- La de la 0026, y al final los eventos.
create or replace function public.fn_al_salir_de_la_iglesia()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'UPDATE' then
    if new.membership_status = 'active' then
      return null;
    end if;
  end if;

  update public.group_memberships set status = 'left', role = 'member'
   where user_id = old.user_id and status <> 'left'
     and group_id in (select id from public.church_groups where church_id = old.church_id);
  update public.mentor_relationships set status = 'ended', ended_at = now()
   where church_id = old.church_id and status in ('pending', 'active')
     and old.user_id in (mentor_user_id, mentee_user_id);
  update public.prayer_shares set revoked_at = now()
   where owner_user_id = old.user_id and revoked_at is null
     and shared_via in ('church', 'pastor') and shared_via_id = old.church_id;
  update public.event_registrations set status = 'cancelled'
   where user_id = old.user_id and status = 'registered'
     and event_id in (
       select id from public.church_events
        where church_id = old.church_id and coalesce(ends_at, starts_at) > now()
     );
  return null;
end
$$;

-- Quien se fue antes de esto. Quien está esperando a que le acepten tampoco está dentro.
update public.event_registrations r set status = 'cancelled'
  from public.church_events e
 where e.id = r.event_id and r.status = 'registered'
   and coalesce(e.ends_at, e.starts_at) > now()
   and not exists (
     select 1 from public.church_memberships m
      where m.church_id = e.church_id and m.user_id = r.user_id
        and m.membership_status = 'active'
   );

-- ── El aforo ─────────────────────────────────────────────────────────────

create or replace function public.fn_comprobar_aforo()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_aforo integer;
begin
  -- Quien llegue a la vez espera aquí. Al seguir, ya cuenta a quien se le adelantó.
  select capacity into v_aforo from public.church_events
   where id = new.event_id for no key update;
  if v_aforo is not null and v_aforo < (
    select count(*) from public.event_registrations
     where event_id = new.event_id and status in ('registered', 'attended')
  ) then
    raise exception using errcode = 'PT409', message = 'no quedan plazas';
  end if;
  return null;
end
$$;

revoke all on function public.fn_comprobar_aforo() from public, anon, authenticated;

create trigger event_registrations_aforo
  after insert on public.event_registrations
  for each row when (new.status = 'registered')
  execute function public.fn_comprobar_aforo();

-- Volver a apuntarse a lo que se había anulado. Repetirlo estando dentro no cuenta.
create trigger event_registrations_aforo_al_volver
  after update on public.event_registrations
  for each row when (old.status = 'cancelled' and new.status = 'registered')
  execute function public.fn_comprobar_aforo();

/** Cuántas plazas quedan en lo que está por venir. Lo que no tiene aforo no sale. */
create or replace function public.plazas_libres(p_church_id uuid)
returns table (event_id uuid, libres integer)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform public.fn_dispositivo_autorizado();
  if not public.fn_es_miembro_activo(p_church_id) then
    return;
  end if;
  return query
    select e.id, greatest(0, e.capacity - count(r.id))::integer
      from public.church_events e
      left join public.event_registrations r
        on r.event_id = e.id and r.status in ('registered', 'attended')
     where e.church_id = p_church_id
       and e.capacity is not null and e.deleted_at is null and e.status = 'scheduled'
       and coalesce(e.ends_at, e.starts_at) > now() - interval '1 day'
     group by e.id;
end
$$;

comment on function public.plazas_libres(uuid) is
  'Cuántas plazas quedan en cada evento con aforo. Nunca quién las ocupa.';

revoke all on function public.plazas_libres(uuid) from public, anon;
grant execute on function public.plazas_libres(uuid) to authenticated;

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
  ('0031_lo_de_un_lider'),
  ('0032_arreglos_de_seguridad'),
  ('0033_revisiones_en_orden'),
  ('0034_al_salir_de_la_iglesia')
on conflict (version) do nothing;
