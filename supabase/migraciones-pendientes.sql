-- ═══════════════════════════════════════════════════════════════════════
-- QFaith · Migraciones desde la 0020
--
-- ARCHIVO GENERADO. No lo edites: se regenera desde supabase/migrations/.
-- Solo las migraciones 0020 en adelante. Para una base que ya tiene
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
  if not exists (select 1 from public.schema_migrations where version = '0019_suscripciones') then
    raise exception 'Antes de esto falta aplicar la migración 0019_suscripciones. No se ha cambiado nada.';
  end if;
end $$;

-- ───────────────────────────────────────────────────────────
-- 0020_ajustes_de_notificacion.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0020 — Ajustes de notificación (Documento 13).
--
-- El interruptor general ya estaba; faltaba lo demás: qué se ve en la
-- pantalla bloqueada, el horario de silencio y los techos de frecuencia. La
-- política que los usa vive en el cliente desde hace tiempo y hasta ahora
-- corría siempre con los valores por defecto porque no había dónde guardar la
-- elección de nadie.
--
-- ── Decisiones ────────────────────────────────────────────────────────────
--
-- 1. **Van aquí y no solo en el teléfono.** Son preferencias, no contenido, y
--    quien las ajusta espera encontrárselas al cambiar de dispositivo. La
--    alternativa —guardarlas en local— obligaría a reconfigurarlas en cada
--    teléfono y a que dos dispositivos de la misma persona avisaran distinto.
--
-- 2. **Qué revelan, dicho claramente.** El horario de silencio dice a qué
--    hora duerme una persona. Es un dato y conviene no fingir lo contrario.
--    Se acepta porque las horas de recordatorio de cada hábito ya viajan en
--    claro —hacen falta en claro para poder programar sin descifrar la base
--    entera en cada arranque— y esto no añade nada que no se dedujera de
--    ellas. Lo que **no** está aquí es de qué son los avisos: eso sigue
--    viniendo del catálogo cerrado del cliente.
--
-- 3. **Los techos se guardan, pero el máximo lo pone el cliente.** La columna
--    admite números y la restricción de rango los acota, pero quien impide
--    subirlos por encima de lo que permite el Documento 13 es
--    `limitesValidos` en el cliente. Guardar aquí un tres no significa que se
--    puedan enviar tres: significa que la persona no ha pedido menos.
--
-- 4. **Nada de esto abre una puerta nueva.** La tabla ya tiene su RLS desde
--    la migración 0002 y estas columnas la heredan. No hay política nueva
--    porque no hace falta ninguna.

alter table public.user_settings
  -- Cuánto se nombra en la pantalla bloqueada. `generico` no dice ni de qué
  -- módulo es; `area` dice «tu momento de oración» y nada más. Por defecto el
  -- discreto: la vista previa la enciende quien quiere (Documento 13).
  add column notification_detail varchar(10) not null default 'generico',

  -- Minutos desde medianoche, hora local. 22:00 a 07:00 por defecto: nadie
  -- quiere un devocional de madrugada.
  add column quiet_from_minute integer not null default 1320,
  add column quiet_to_minute integer not null default 420,

  -- Techos de frecuencia. Los del Documento 13 como valor de partida; la
  -- persona puede bajarlos.
  add column max_spiritual_per_day integer not null default 3,
  add column max_summaries_per_day integer not null default 1,
  add column max_promotional_per_week integer not null default 1,

  -- Los promocionales exigen consentimiento explícito, así que empiezan en
  -- «no» aunque el interruptor general esté encendido.
  add column promotional_consent boolean not null default false;

alter table public.user_settings
  add constraint user_settings_detalle_valido
    check (notification_detail in ('generico', 'area')),
  -- 1440 es el día entero. Un minuto fuera de rango dejaría el horario de
  -- silencio en un estado que el cliente no sabe interpretar.
  add constraint user_settings_silencio_valido
    check (quiet_from_minute between 0 and 1439 and quiet_to_minute between 0 and 1439),
  -- Cero es una elección válida: «no quiero ninguno». El tope de arriba es el
  -- del documento, y existe para que una fila manipulada no pueda pedir más.
  add constraint user_settings_limites_validos
    check (
      max_spiritual_per_day between 0 and 3
      and max_summaries_per_day between 0 and 1
      and max_promotional_per_week between 0 and 1
    );

comment on column public.user_settings.notification_detail is
  'Cuánto se nombra en la pantalla bloqueada. Nunca contenido: el texto sale de un catálogo cerrado.';
comment on column public.user_settings.quiet_from_minute is
  'Inicio del horario de silencio, en minutos locales. Solo lo atraviesan los avisos críticos de seguridad.';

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
-- 0022_papelera.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0022 — La papelera se vacía a los 30 días (Documentos 4, 7 y 12).
--
-- Lo que se borra se marca con `deleted_at` desde la 0003, y los documentos
-- dicen que a los 30 días desaparece. Nadie lo hacía desaparecer: el servidor
-- lo guardaba para siempre, y en la aplicación tampoco se podía recuperar.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **La fecha la pone el servidor.** La mandaba el cliente. Mientras nadie
--    purgaba daba igual; ahora, un teléfono con el reloj adelantado —o quien
--    robara una sesión— podría hacer que lo borrado desapareciera esa misma
--    noche. Y una vez puesta no se mueve: corregir algo que ya estaba en la
--    papelera no le alarga ni le acorta la espera.
--
-- 2. **Lo que ya estaba en la papelera cumple el plazo entero desde hoy.**
--    Nunca hubo dónde recuperarlo. Contar desde que se borró sería destruirlo
--    sin haber dado la oportunidad que se prometió.
--
-- 3. **De lo purgado queda el identificador, y nada más.** Los demás
--    dispositivos tienen su copia cifrada y hay que decirles que la quiten: un
--    registro que ya no está no aparece en ninguna descarga. Solo lo lee su
--    dueño, no dice qué era, y se va con la cuenta.
--
-- 4. **Se anota con un disparador y no en la función que purga.** Borrar una
--    petición se lleva sus avances en cascada, y de esos también hay que
--    avisar. El disparador los ve todos, vengan de donde vengan.
--
-- 5. **Cada tabla va por separado.** Que una falle no puede dejar las demás
--    sin purgar. Lo que falte se reintenta al día siguiente.
--
-- 6. **Los archivos van aparte**, como en la 0021: SQL no puede borrarlos de
--    Storage. Se borran los de las fichas **purgadas**, no los que no tienen
--    ficha: un archivo sin ficha puede ser uno que está terminando de subir.
--
-- Reversión: `select cron.unschedule('qfaith-purgar-papelera');` detiene el
-- proceso. Lo ya purgado no se puede recuperar, que es de lo que se trata.

-- ── La fecha la pone el servidor ─────────────────────────────────────────

create or replace function public.fn_fechar_papelera()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.deleted_at is null then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    if old.deleted_at is not null then
      new.deleted_at := old.deleted_at;
      return new;
    end if;
  end if;
  new.deleted_at := now();
  return new;
end
$$;

-- ── Lo que queda después ─────────────────────────────────────────────────

create table public.purged_records (
  user_id uuid not null references auth.users (id) on delete cascade,
  entity_type varchar(40) not null,
  entity_id uuid not null,
  -- De la misma secuencia que los registros: con un solo cursor, cada
  -- dispositivo sabe hasta dónde ha leído de lo uno y de lo otro.
  revision bigint not null,
  purged_at timestamptz not null default now(),
  -- Lo mismo se puede purgar dos veces: alguien lo recupera desde un teléfono
  -- que llevaba meses sin conexión y lo vuelve a borrar. Vale el último aviso.
  primary key (user_id, entity_type, entity_id)
);

comment on table public.purged_records is
  'Qué registros han desaparecido de la papelera, para que los demás dispositivos '
  'quiten su copia. Solo identificadores: nunca qué decían.';

create index purged_records_user_revision_idx on public.purged_records (user_id, revision);

alter table public.purged_records enable row level security;
alter table public.purged_records force row level security;
revoke all on public.purged_records from anon, authenticated;
grant select on public.purged_records to authenticated;

create policy purged_records_lectura_propia on public.purged_records
  for select using (user_id = (select auth.uid()));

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
    values (old.user_id, tg_table_name, old.id, nextval('public.sync_revision_seq'))
    on conflict (user_id, entity_type, entity_id)
      do update set revision = excluded.revision, purged_at = now();
  end if;
  return null;
end
$$;

revoke all on function public.fn_anotar_purga() from public, anon, authenticated;

-- ── En cada tabla ────────────────────────────────────────────────────────
--
-- Una tabla sincronizable nueva necesita sus dos disparadores. Si se olvidan,
-- lo dice la batería 10.

do $$
declare
  v_tabla text;
begin
  foreach v_tabla in array array[
    'journal_entries', 'prayers', 'prayer_updates', 'habits', 'habit_logs',
    'bible_notes', 'bible_highlights', 'bible_bookmarks', 'life_library_items',
    'memorials', 'ai_conversations', 'ai_messages', 'sermon_notes', 'sermon_actions',
    'spiritual_pulses', 'user_reading_plans', 'reading_progress', 'private_media'
  ] loop
    -- Ver decisión 2. Antes de poner el disparador, que ya no dejaría mover la
    -- fecha. La revisión sube sola, así que los dispositivos se enteran.
    execute format(
      'update public.%I set deleted_at = now() where deleted_at is not null', v_tabla);

    execute format(
      'create trigger %I before insert or update on public.%I
         for each row execute function public.fn_fechar_papelera()',
      v_tabla || '_papelera', v_tabla);
    execute format(
      'create trigger %I after delete on public.%I
         for each row execute function public.fn_anotar_purga()',
      v_tabla || '_purga', v_tabla);

    -- Sin él, la purga recorrería cada noche todo lo de todo el mundo para
    -- encontrar lo poco que hay borrado.
    execute format(
      'create index if not exists %I on public.%I (deleted_at) where deleted_at is not null',
      v_tabla || '_papelera_idx', v_tabla);
  end loop;
end
$$;

-- Purgar una petición se lleva en cascada lo que se compartió de ella, y este
-- era el único de esos enlaces que se buscaba recorriendo la tabla entera.
create index if not exists prayer_shares_prayer_idx on public.prayer_shares (prayer_id);

-- ── La purga ─────────────────────────────────────────────────────────────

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
      execute format(
        'with vencidos as (
           select id from %1$s
            where deleted_at <= now() - interval ''30 days''
            order by deleted_at
            limit $1
              for update skip locked
         )
         delete from %1$s registro using vencidos where registro.id = vencidos.id',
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

comment on function public.fn_purgar_papelera(integer) is
  'Borra lo que lleva 30 días en la papelera. El plazo es el mismo que enseña la '
  'aplicación (DIAS_DE_PAPELERA): si cambia aquí, cambia allí.';

-- Nadie con sesión: lo que alguien borra puede sacarlo de la papelera, y si
-- pudiera vaciarla, quien robara la sesión también.
revoke all on function public.fn_purgar_papelera(integer) from public, anon, authenticated;
grant execute on function public.fn_purgar_papelera(integer) to service_role;

-- ── Los archivos de las fichas purgadas ──────────────────────────────────
--
-- La misma función que ya llama `limpieza`, con el mismo nombre para no tener
-- que volver a desplegarla.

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
     and (
       not exists (
         select 1 from auth.users usuario
          where usuario.id::text = split_part(objeto.name, '/', 1)
       )
       or (
         -- La ruta es siempre {user_id}/{id} (0016).
         objeto.name in (
           select purgado.user_id::text || '/' || purgado.entity_id::text
             from public.purged_records purgado
            where purgado.entity_type = 'private_media'
         )
         -- Purgada y vuelta a subir desde otro dispositivo: vuelve a usarse.
         and not exists (
           select 1 from public.private_media ficha where ficha.storage_path = objeto.name
         )
       )
     )
   order by objeto.name
   limit p_maximo;
$$;

comment on function public.fn_archivos_sin_cuenta(integer) is
  'Archivos cuyo dueño ya no existe o cuya ficha se purgó. Los borra la función '
  'Edge `limpieza`.';

revoke all on function public.fn_archivos_sin_cuenta(integer) from public, anon, authenticated;
grant execute on function public.fn_archivos_sin_cuenta(integer) to service_role;

-- ── Todos los días ───────────────────────────────────────────────────────
--
-- Después de eliminar cuentas (03:17) y antes de que `limpieza` pase por los
-- archivos (03:47). Igual que en la 0021: en local se salta con un aviso, y en
-- el proyecto real la migración falla entera si no se puede programar.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule(
      'qfaith-purgar-papelera',
      '37 3 * * *',
      'select * from public.fn_purgar_papelera()'
    );
  else
    raise notice 'pg_cron no está disponible: la papelera no se vaciará sola.';
  end if;
end
$$;

-- ───────────────────────────────────────────────────────────
-- 0023_contrasena_unica.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0023 — El contenido se abre con la contraseña (Documento 5).
--
-- Antes la clave maestra se cerraba con una frase de 24 palabras. Ahora se
-- cierra con una llave que sale de la contraseña, en el teléfono.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **El servidor sigue sin poder abrir nada.** Lo que recibe Supabase Auth ya
--    no es la contraseña de la persona, sino un secreto derivado de ella, y con
--    ese secreto no se puede calcular la llave del sobre. Ver
--    `src/shared/services/crypto/contrasena.ts`.
--
-- 2. **`frase` se sigue admitiendo.** Rechazarla haría fallar esta migración si
--    queda alguna cuenta de prueba, y esa fila se sustituye sola la primera vez
--    que su dueño entra.
--
-- 3. **Los mínimos de Argon2id no se tocan.** Ahora importan más: la contraseña
--    la elige una persona y la frase la elegía el azar.
--
-- Reversión: volver a poner la restricción con solo 'frase' exige que antes no
-- quede ninguna fila con 'contrasena'. No se debe hacer con cuentas reales.

alter table public.recovery_configurations
  drop constraint recovery_configurations_metodo_valido;

alter table public.recovery_configurations
  add constraint recovery_configurations_metodo_valido
    check (recovery_method in ('contrasena', 'frase'));

alter table public.recovery_configurations
  alter column recovery_method set default 'contrasena';

comment on table public.recovery_configurations is
  'La clave maestra cerrada con la contraseña, y cómo se derivó. Nunca la contraseña.';
comment on column public.recovery_configurations.encrypted_recovery_envelope is
  'Lo abre una llave derivada de la contraseña que nunca sale del teléfono.';
comment on column public.user_key_envelopes.key_type is
  'contenido: clave de un tipo de contenido. maestra_envuelta: una clave maestra anterior cerrada con la actual.';

-- ───────────────────────────────────────────────────────────
-- 0024_dispositivos_retirados.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0024 — Un dispositivo retirado deja de poder entrar (Documento 5).
--
-- «Un dispositivo revocado no puede sincronizar.» Hasta ahora retirar uno solo
-- cambiaba una palabra en la lista: ese teléfono seguía teniendo su sesión, y con
-- ella leía y escribía igual que antes.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Se ata cada dispositivo a la sesión con la que habla.** El identificador
--    de la sesión va dentro del token y lo firma Supabase, así que el dispositivo
--    no lo puede inventar ni callar. Un campo mandado por el cliente sí podría.
--
-- 2. **Al retirarlo se borra su sesión.** Con eso no puede renovar el token ni
--    cambiar la contraseña o el correo de la cuenta, que es lo peor que podría
--    hacer quien se encuentre un teléfono.
--
-- 3. **Y además se le cierran las tablas.** Un token ya emitido vale hasta una
--    hora aunque su sesión no exista. La política es restrictiva: se suma a las
--    que hay y no puede abrir nada que ellas cierren.
--
-- 4. **Da un error en lugar de cero filas.** Un teléfono que lee «no hay nada»
--    puede creer que la cuenta está vacía y actuar en consecuencia.
--
-- 5. **Retirar no tiene vuelta atrás.** Quien vuelve a entrar en ese teléfono con
--    la contraseña estrena otra fila. Si se pudiera reactivar, bastaría con que
--    la aplicación se diera de alta otra vez para saltárselo.
--
-- 6. **El teléfono retirado puede preguntarlo sin sesión.** Tiene que saber que no
--    es una sesión caducada sin más, porque entonces además borra la clave que
--    guarda. Pregunta con su identificador, que es aleatorio y solo conocen los
--    dispositivos de esa cuenta.
--
-- Reversión: borrar las políticas `dispositivo_autorizado`, el disparador
-- `devices_sesion` y las tres funciones. Lo retirado sigue marcado.

alter table public.devices add column session_id uuid;

comment on column public.devices.session_id is
  'Sesión de Supabase Auth con la que habló por última vez. Lo pone el servidor.';

-- Para mirar en cada consulta si la sesión es de uno retirado.
create index devices_retirados_idx on public.devices (session_id) where status = 'revoked';

create or replace function public.fn_atar_dispositivo_a_su_sesion()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_sesion uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
begin
  if tg_op = 'INSERT' then
    new.session_id := v_sesion;
    return new;
  end if;

  if old.status = 'revoked' then
    return old;
  end if;

  -- Quien retira un teléfono es otro, y no puede dejarle puesta su sesión. Lo
  -- único que distingue al propio dispositivo es que anuncia que está ahí.
  if v_sesion is not null and new.last_seen_at is distinct from old.last_seen_at then
    new.session_id := v_sesion;
  else
    new.session_id := old.session_id;
  end if;

  if new.status = 'revoked' then
    new.session_id := old.session_id;
    new.push_token := null;
    begin
      delete from auth.sessions where id = old.session_id and user_id = old.user_id;
    exception
      -- Si la plataforma dejara de permitirlo, retirar tiene que seguir
      -- funcionando: las tablas se le cierran igual.
      when insufficient_privilege then null;
    end;
  end if;
  return new;
end
$$;

revoke all on function public.fn_atar_dispositivo_a_su_sesion() from public, anon, authenticated;

create trigger devices_sesion
  before insert or update on public.devices
  for each row execute function public.fn_atar_dispositivo_a_su_sesion();

-- `security definer` porque `devices` tiene esta misma política: preguntarle como
-- usuario volvería a llamar aquí.
create or replace function public.fn_dispositivo_autorizado()
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if exists (
    select 1 from public.devices
     where session_id = nullif(auth.jwt() ->> 'session_id', '')::uuid
       and user_id = auth.uid()
       and status = 'revoked'
  ) then
    -- PostgREST convierte `PTnnn` en ese código HTTP. La aplicación lo reconoce
    -- y cierra la sesión de ese teléfono.
    raise exception using errcode = 'PT401', message = 'dispositivo retirado';
  end if;
  return true;
end
$$;

revoke all on function public.fn_dispositivo_autorizado() from public, anon;
grant execute on function public.fn_dispositivo_autorizado() to authenticated;

create or replace function public.fn_dispositivos_retirados(p_dispositivos uuid[])
returns setof uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select id from public.devices where id = any (p_dispositivos[1:20]) and status = 'revoked';
$$;

revoke all on function public.fn_dispositivos_retirados(uuid[]) from public;
grant execute on function public.fn_dispositivos_retirados(uuid[]) to anon, authenticated;

-- ── En cada tabla ────────────────────────────────────────────────────────
--
-- En todas, también en las que no son privadas: es más fácil comprobar que no
-- falta ninguna que razonar cuáles sobran. Una tabla nueva necesita la suya; si
-- se olvida, lo dice la batería 11.

do $$
declare
  v_tabla text;
begin
  for v_tabla in
    select c.relname from pg_class c
     where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relrowsecurity
  loop
    execute format(
      'create policy dispositivo_autorizado on public.%I as restrictive for all to authenticated '
      'using ((select public.fn_dispositivo_autorizado()))', v_tabla);
  end loop;
end $$;

create policy dispositivo_autorizado on storage.objects
  as restrictive for all to authenticated
  using (bucket_id <> 'archivos-privados' or (select public.fn_dispositivo_autorizado()));

-- ───────────────────────────────────────────────────────────
-- 0025_buscar_en_la_biblia.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0025 — Buscar palabras en el texto bíblico (Documentos 10 y 12).
--
-- `bible_verses.search_vector` y su índice existen desde la 0008, pero nadie los
-- rellenaba: buscar no habría encontrado nada.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **La columna se calcula sola.** Quien carga una traducción no tiene que
--    acordarse de nada, y no puede quedar un versículo sin buscar.
--
-- 2. **Las mismas reglas que en el teléfono**: sin tildes ni mayúsculas, y por el
--    principio de cada palabra. Con la traducción descargada se busca allí, y no
--    puede salir otra cosa según haya o no conexión. Por eso no se usan las raíces
--    de cada idioma, que además dejarían fuera palabras como «no» o «yo».
--
-- 3. **Una función y no un filtro en la dirección.** Las direcciones quedan escritas
--    en los registros de acceso. Lo que alguien busca en la Biblia dice cómo está,
--    así que va en el cuerpo, y aquí no se guarda.
--
-- 4. **Se busca con los permisos de quien pregunta.** El texto es público, pero si un
--    día una traducción deja de serlo bastará con cambiar su política.
--
-- Reversión: `drop function public.buscar_versiculos`, y devolver `search_vector` a
-- una columna corriente. No contiene nada que no esté en `verse_text`.

-- Lo mismo que hace `palabrasDe` en el dispositivo.
create or replace function public.fn_texto_para_buscar(p_texto text)
returns text
language sql
immutable
strict
parallel safe
set search_path = pg_catalog, pg_temp
as $$
  select regexp_replace(normalize(lower(p_texto), nfd), '[\u0300-\u036f]', '', 'g');
$$;

-- No hay nada que perder: estaba vacía. Al quitarla se va también su índice.
alter table public.bible_verses drop column search_vector;
alter table public.bible_verses
  add column search_vector tsvector
  generated always as (to_tsvector('simple', public.fn_texto_para_buscar(verse_text))) stored;
create index bible_verses_busqueda_idx on public.bible_verses using gin (search_vector);

create or replace function public.buscar_versiculos(
  p_traduccion uuid,
  p_palabras text[],
  p_limite integer default 100
)
returns table (
  book_code varchar,
  chapter_number smallint,
  verse_number smallint,
  verse_text text
)
language plpgsql
stable
security invoker
set search_path = public, pg_temp
as $$
declare
  v_consulta tsquery;
begin
  -- Cada palabra va entre comillas: dentro, los signos de la consulta no significan
  -- nada. Las comillas y las barras, que sí, se quitan.
  select to_tsquery('simple', string_agg(quote_literal(limpia) || ':*', ' & '))
    into v_consulta
    from (
      select regexp_replace(public.fn_texto_para_buscar(palabra), '[''\\]', '', 'g') as limpia
        from unnest(p_palabras[1:10]) as palabra
    ) as palabras
   where limpia <> '';

  if v_consulta is null or numnode(v_consulta) = 0 then
    return;
  end if;

  return query
    select v.book_code, v.chapter_number, v.verse_number, v.verse_text
      from public.bible_verses v
      join public.bible_books b
        on b.translation_id = v.translation_id and b.book_code = v.book_code
     where v.translation_id = p_traduccion
       and v.search_vector @@ v_consulta
     order by b.book_order, v.chapter_number, v.verse_number
     limit least(greatest(coalesce(p_limite, 100), 1), 100);
end;
$$;

comment on function public.buscar_versiculos(uuid, text[], integer) is
  'Versículos con todas esas palabras. No guarda lo que se busca.';

revoke all on function public.buscar_versiculos(uuid, text[], integer) from public, anon;
grant execute on function public.buscar_versiculos(uuid, text[], integer) to authenticated;

-- ───────────────────────────────────────────────────────────
-- 0026_compartir_en_la_iglesia.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0026 — Compartir una petición con la iglesia (Documentos 8 y 12).
--
-- Compartir es sellar una copia para cada persona, así que lo primero es que sea
-- cierto quién está en cada sitio. No lo era: las políticas de la 0012 comprueban
-- de quién es la fila, pero no qué se escribe en ella, y cualquiera con cuenta
-- podía apuntarse a una iglesia como pastor en activo, a un grupo como líder, o
-- declararse mentor de alguien que nunca lo aceptó.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Entrar en un sitio son dos actos de dos personas.** Quien entra lo pide y
--    quien lidera lo acepta; un acompañamiento lo pide quien va a ser acompañado y
--    lo acepta quien acompaña. Lo comprueban disparadores, porque una política no
--    ve a la vez la fila de antes y la de después.
--
-- 2. **Los roles no se dan desde la aplicación.** No hay pantalla para hacerlo, y
--    sin pantalla no hay motivo para que una petición suelta pueda. Quien lidera
--    tampoco puede sacar a otra persona que lidera.
--
-- 3. **Cada copia dice por dónde llega**: la iglesia, el grupo, el acompañamiento o
--    el pastor. Se lee solo mientras las dos personas sigan allí. Si alguien se va,
--    deja de leer, y lo que esa persona compartió por ese camino se retira.
--
-- 4. **Retirar borra.** Hasta ahora ponía una fecha y dejaba la copia guardada, con
--    lo que retirar dependía de que una política siguiera bien escrita. Ahora la
--    copia desaparece en ese momento, y no tiene vuelta atrás.
--
-- 5. **Las claves públicas dejan de poder listarse.** Con ellas iba el identificador
--    de todas las cuentas. Se entregan con una función, y solo las de las personas a
--    las que quien pregunta puede compartir algo por ese camino.
--
-- 6. **El nombre es el que cada persona pone para esa iglesia.** Hace falta para
--    saber a quién se acepta y de quién es una petición. No se abre `profiles`, que
--    lleva además el país y el año de nacimiento. Al salir se borra.
--
-- Lo que esto **no** resuelve: las claves públicas las reparte el servidor, y un
-- servidor que mintiera podría dar la suya en lugar de la de alguien. Afecta solo a
-- lo que se comparta a partir de ahí, nunca a lo privado. Está anotado en la skill
-- `qfaith-seguridad`.
--
-- Reversión: borrar los disparadores y las funciones de este archivo, y volver a
-- crear las políticas de la 0012. Lo retirado no se recupera.

-- ── Pertenecer a una iglesia ─────────────────────────────────────────────

alter table public.church_memberships
  add column display_name text,
  add constraint church_memberships_nombre_valido
    check (display_name is null or length(trim(display_name)) between 1 and 80);

comment on column public.church_memberships.display_name is
  'Con qué nombre quiere que le vean en esta iglesia. Lo escribe la propia persona.';

create or replace function public.fn_proteger_membresia()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  -- El panel de Supabase y los procesos del servidor no pasan por aquí: es donde
  -- se nombra a la primera persona que lidera una iglesia.
  if current_user <> 'authenticated' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.role := 'member';
    new.membership_status := 'pending';
    new.joined_at := null;
    new.invited_by := null;
    return new;
  end if;

  if (new.church_id, new.user_id, new.role, new.joined_at, new.invited_by)
     is distinct from (old.church_id, old.user_id, old.role, old.joined_at, old.invited_by) then
    raise insufficient_privilege using message = 'eso no se cambia desde la aplicación';
  end if;

  if new.user_id = (select auth.uid()) then
    if old.membership_status = 'active' and new.membership_status = 'pending' then
      -- Pedirlo otra vez no saca a quien ya está dentro.
      new.membership_status := 'active';
    elsif new.membership_status is distinct from old.membership_status
          and new.membership_status not in ('left', 'pending') then
      raise insufficient_privilege using message = 'nadie se acepta a sí mismo';
    end if;
  elsif old.membership_status = 'left'
        or old.role in ('leader', 'pastor', 'administrator')
        or new.membership_status not in ('active', 'inactive')
        or new.display_name is distinct from old.display_name then
    raise insufficient_privilege using message = 'eso lo decide la otra persona';
  end if;

  if new.membership_status = 'active' and old.membership_status <> 'active' then
    new.joined_at := now();
  elsif new.membership_status in ('left', 'inactive') then
    -- Quien vuelva lo hará como cualquiera, no con el rol que tuvo.
    new.role := 'member';
  end if;
  if new.membership_status = 'left' then
    new.display_name := null;
  end if;
  return new;
end
$$;

create trigger church_memberships_proteger
  before insert or update on public.church_memberships
  for each row execute function public.fn_proteger_membresia();

-- Quien está dentro ve a quien está dentro. Quien ha pedido entrar solo lo ven las
-- personas que tienen que contestar, y quien se fue, nadie.
drop policy church_memberships_lectura on public.church_memberships;
create policy church_memberships_lectura on public.church_memberships
  for select using (
    user_id = (select auth.uid())
    or (membership_status = 'active' and public.fn_es_miembro_activo(church_id))
    or (membership_status <> 'left' and public.fn_lidera_iglesia(church_id))
  );

-- ── Pertenecer a un grupo ────────────────────────────────────────────────

create or replace function public.fn_lidera_grupo(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.church_groups g
     where g.id = p_group_id
       and public.fn_es_miembro_activo(g.church_id)
       and (
         g.leader_user_id = (select auth.uid())
         or public.fn_lidera_iglesia(g.church_id)
         or exists (
           select 1 from public.group_memberships m
            where m.group_id = g.id and m.user_id = (select auth.uid())
              and m.status = 'active' and m.role = 'leader'
         )
       )
  );
$$;

comment on function public.fn_lidera_grupo(uuid) is
  'Permite aceptar a quien pide entrar. NUNCA leer contenido privado de nadie.';

revoke all on function public.fn_lidera_grupo(uuid) from public, anon;
grant execute on function public.fn_lidera_grupo(uuid) to authenticated;

create or replace function public.fn_proteger_membresia_de_grupo()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.role := 'member';
    new.status := 'pending';
    new.joined_at := null;
    return new;
  end if;

  if (new.group_id, new.user_id, new.role, new.joined_at)
     is distinct from (old.group_id, old.user_id, old.role, old.joined_at) then
    raise insufficient_privilege using message = 'eso no se cambia desde la aplicación';
  end if;

  if new.user_id = (select auth.uid()) then
    if old.status = 'active' and new.status = 'pending' then
      new.status := 'active';
    elsif new.status is distinct from old.status and new.status = 'active' then
      raise insufficient_privilege using message = 'nadie se acepta a sí mismo';
    end if;
  elsif old.status = 'left' or old.role = 'leader' or new.status = 'pending' then
    raise insufficient_privilege using message = 'eso lo decide la otra persona';
  end if;

  if new.status = 'active' and old.status <> 'active' then
    new.joined_at := now();
  elsif new.status = 'left' then
    new.role := 'member';
  end if;
  return new;
end
$$;

create trigger group_memberships_proteger
  before insert or update on public.group_memberships
  for each row execute function public.fn_proteger_membresia_de_grupo();

drop policy group_memberships_lectura on public.group_memberships;
create policy group_memberships_lectura on public.group_memberships
  for select using (
    user_id = (select auth.uid())
    or (status = 'active' and public.fn_pertenece_al_grupo(group_id))
    or public.fn_lidera_grupo(group_id)
  );

-- Los grupos solo los ve quien está en la iglesia, así que esto lo exige.
drop policy group_memberships_insercion_propia on public.group_memberships;
create policy group_memberships_insercion_propia on public.group_memberships
  for insert with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.church_groups g where g.id = group_id and g.status = 'active')
  );

drop policy group_memberships_actualizacion_propia on public.group_memberships;
create policy group_memberships_actualizacion on public.group_memberships
  for update using (user_id = (select auth.uid()) or public.fn_lidera_grupo(group_id))
  with check (user_id = (select auth.uid()) or public.fn_lidera_grupo(group_id));

-- ── Acompañar a alguien ──────────────────────────────────────────────────

create unique index mentor_relationships_una_abierta
  on public.mentor_relationships (mentor_user_id, mentee_user_id)
  where status in ('pending', 'active');

create or replace function public.fn_proteger_mentoria()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.started_at := null;
    new.ended_at := null;
    return new;
  end if;

  if (new.church_id, new.mentor_user_id, new.mentee_user_id, new.started_at)
     is distinct from (old.church_id, old.mentor_user_id, old.mentee_user_id, old.started_at) then
    raise insufficient_privilege using message = 'eso no se cambia desde la aplicación';
  end if;

  if new.status is distinct from old.status and not (
    (new.status = 'ended' and old.status in ('pending', 'active'))
    or (new.status in ('active', 'rejected') and old.status = 'pending'
        and new.mentor_user_id = (select auth.uid()))
  ) then
    raise insufficient_privilege using message = 'eso lo decide la otra persona';
  end if;
  if new.permissions is distinct from old.permissions
     and new.mentee_user_id <> (select auth.uid()) then
    raise insufficient_privilege using message = 'los permisos los da quien es acompañado';
  end if;

  if new.status = 'active' and old.status = 'pending' then
    new.started_at := now();
  end if;
  return new;
end
$$;

create trigger mentor_relationships_proteger
  before insert or update on public.mentor_relationships
  for each row execute function public.fn_proteger_mentoria();

-- «Cada usuario podrá elegir un mentor»: lo elige quien va a ser acompañado, entre
-- quienes su iglesia ha nombrado para eso. Las membresías solo las ve quien está en
-- esa iglesia, así que esto exige además estar en ella.
drop policy mentor_relationships_insercion on public.mentor_relationships;
create policy mentor_relationships_insercion on public.mentor_relationships
  for insert with check (
    mentee_user_id = (select auth.uid())
    and exists (
      select 1 from public.church_memberships m
       where m.church_id = mentor_relationships.church_id
         and m.user_id = mentor_relationships.mentor_user_id
         and m.membership_status = 'active'
         and m.role not in ('visitor', 'member')
    )
  );

-- ── Por dónde llega una copia ────────────────────────────────────────────

alter table public.prayer_shares
  add column shared_via varchar(20),
  add column shared_via_id uuid,
  add constraint prayer_shares_via_valida
    check (shared_via is null or shared_via in ('church', 'group', 'mentor', 'pastor')),
  add constraint prayer_shares_via_completa
    check ((shared_via is null) = (shared_via_id is null)),
  -- Va una por persona: lo que se manda a una iglesia entera se multiplica por
  -- quinientas. La aplicación deja escribir 2.200 letras, y esto le sobra.
  add constraint prayer_shares_tamano
    check (length(encrypted_shared_payload) <= 20000);

comment on column public.prayer_shares.shared_via is
  'Por dónde llega: la iglesia, un grupo, un acompañamiento o el pastor. La copia '
  'solo se lee mientras las dos personas sigan ahí.';

create index prayer_shares_via_idx
  on public.prayer_shares (shared_via_id, owner_user_id) where revoked_at is null;

/**
 * ¿Están las dos personas en ese camino, y en la dirección que toca?
 *
 * Solo contesta a una de las dos. Si contestara a cualquiera, serviría para
 * averiguar quién pertenece a qué iglesia.
 */
create or replace function public.fn_llega_por(
  p_via text,
  p_via_id uuid,
  p_de uuid,
  p_para uuid
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p_de <> p_para
     and (select auth.uid()) in (p_de, p_para)
     and case
       when p_via in ('church', 'pastor') then
         exists (
           select 1 from public.church_memberships
            where church_id = p_via_id and user_id = p_de and membership_status = 'active')
         and exists (
           select 1 from public.church_memberships
            where church_id = p_via_id and user_id = p_para and membership_status = 'active'
              and (p_via = 'church' or role = 'pastor'))
       when p_via = 'group' then
         exists (
           select 1 from public.group_memberships
            where group_id = p_via_id and user_id = p_de and status = 'active')
         and exists (
           select 1 from public.group_memberships
            where group_id = p_via_id and user_id = p_para and status = 'active')
       when p_via = 'mentor' then
         exists (
           select 1 from public.mentor_relationships
            where id = p_via_id and status = 'active'
              and mentee_user_id = p_de and mentor_user_id = p_para)
       else false
     end;
$$;

revoke all on function public.fn_llega_por(text, uuid, uuid, uuid) from public, anon;
grant execute on function public.fn_llega_por(text, uuid, uuid, uuid) to authenticated;

-- Usa la hora, así que no es `immutable`: con esa palabra el servidor puede
-- guardarse la respuesta de una vez para otra.
alter function public.fn_comparticion_vigente(timestamptz, timestamptz) stable;

drop policy prayer_shares_lectura_destinatario on public.prayer_shares;
create policy prayer_shares_lectura_destinatario on public.prayer_shares
  for select using (
    recipient_user_id = (select auth.uid())
    and public.fn_comparticion_vigente(revoked_at, expires_at)
    and public.fn_llega_por(shared_via, shared_via_id, owner_user_id, recipient_user_id)
  );

drop policy prayer_shares_insercion_propia on public.prayer_shares;
create policy prayer_shares_insercion_propia on public.prayer_shares
  for insert with check (
    owner_user_id = (select auth.uid())
    and exists (
      select 1 from public.prayers p
       where p.id = prayer_id and p.user_id = (select auth.uid()) and p.deleted_at is null
    )
    and public.fn_llega_por(shared_via, shared_via_id, owner_user_id, recipient_user_id)
  );

-- Después de enviarla solo se puede retirar o acortar. Si se pudiera cambiar a
-- quién va, lo que comprueba la política anterior no serviría de nada.
revoke insert, update on public.prayer_shares from authenticated;
grant insert (id, prayer_id, owner_user_id, recipient_user_id, shared_via, shared_via_id,
              encrypted_shared_payload, encrypted_content_key, nonce, expires_at)
  on public.prayer_shares to authenticated;
grant update (revoked_at, expires_at) on public.prayer_shares to authenticated;

-- ── Retirar ──────────────────────────────────────────────────────────────

create or replace function public.fn_borrar_copia_retirada()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if old.revoked_at is not null then
    return old;
  end if;
  if new.revoked_at is not null then
    new.revoked_at := now();
    new.encrypted_shared_payload := 'retirada';
    new.encrypted_content_key := 'retirada';
    new.nonce := 'retirada';
  end if;
  return new;
end
$$;

-- Las que ya estuvieran retiradas, antes de poner el disparador: después no se tocan.
update public.prayer_shares
   set encrypted_shared_payload = 'retirada', encrypted_content_key = 'retirada', nonce = 'retirada'
 where revoked_at is not null;

create trigger prayer_shares_retirar
  before update on public.prayer_shares
  for each row execute function public.fn_borrar_copia_retirada();

-- Quien sale de un sitio deja de estar en lo que cuelga de él, y retira lo que
-- compartió por ahí. `security definer` porque toca filas de las dos partes.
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
  return null;
end
$$;

create trigger church_memberships_al_salir
  after update or delete on public.church_memberships
  for each row when (old.membership_status = 'active')
  execute function public.fn_al_salir_de_la_iglesia();

create or replace function public.fn_al_salir_del_grupo()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'UPDATE' then
    if new.status = 'active' then
      return null;
    end if;
  end if;
  update public.prayer_shares set revoked_at = now()
   where owner_user_id = old.user_id and revoked_at is null
     and shared_via = 'group' and shared_via_id = old.group_id;
  return null;
end
$$;

create trigger group_memberships_al_salir
  after update or delete on public.group_memberships
  for each row when (old.status = 'active')
  execute function public.fn_al_salir_del_grupo();

create or replace function public.fn_al_terminar_la_mentoria()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'UPDATE' then
    if new.status = 'active' then
      return null;
    end if;
  end if;
  update public.prayer_shares set revoked_at = now()
   where owner_user_id = old.mentee_user_id and revoked_at is null
     and shared_via = 'mentor' and shared_via_id = old.id;
  return null;
end
$$;

create trigger mentor_relationships_al_terminar
  after update or delete on public.mentor_relationships
  for each row when (old.status = 'active')
  execute function public.fn_al_terminar_la_mentoria();

-- Una petición en la papelera deja de estar compartida, también si se borró sin
-- conexión y llega más tarde. Sacarla de ahí no la vuelve a compartir.
create or replace function public.fn_al_borrar_la_peticion()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.prayer_shares set revoked_at = now()
   where prayer_id = new.id and revoked_at is null;
  return null;
end
$$;

create trigger prayers_al_borrar
  after update of deleted_at on public.prayers
  for each row when (old.deleted_at is null and new.deleted_at is not null)
  execute function public.fn_al_borrar_la_peticion();

-- Quien pide eliminar su cuenta tiene 30 días para arrepentirse, pero lo que los
-- demás ven de esa persona deja de verse ya.
create or replace function public.fn_al_pedir_la_eliminacion()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.prayer_shares set revoked_at = now()
   where owner_user_id = new.user_id and revoked_at is null;
  return null;
end
$$;

create trigger account_deletion_requests_comparticiones
  after insert on public.account_deletion_requests
  for each row execute function public.fn_al_pedir_la_eliminacion();

revoke all on function public.fn_al_salir_de_la_iglesia() from public, anon, authenticated;
revoke all on function public.fn_al_salir_del_grupo() from public, anon, authenticated;
revoke all on function public.fn_al_terminar_la_mentoria() from public, anon, authenticated;
revoke all on function public.fn_al_borrar_la_peticion() from public, anon, authenticated;
revoke all on function public.fn_al_pedir_la_eliminacion() from public, anon, authenticated;

-- ── A quién se le puede sellar algo ──────────────────────────────────────

drop policy user_sharing_keys_lectura on public.user_sharing_keys;
create policy user_sharing_keys_lectura_propia on public.user_sharing_keys
  for select using (user_id = (select auth.uid()));

-- Devuelve también a quien todavía no tiene clave, para poder decir que a esa
-- persona no le llegará. La persona de más sirve para saber que son demasiadas:
-- cortar la lista sin avisar dejaría fuera a alguien sin que nadie lo supiera.
create or replace function public.destinatarios_de_comparticion(p_via text, p_via_id uuid)
returns table (user_id uuid, public_key text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform public.fn_dispositivo_autorizado();
  return query
    select personas.id, claves.public_key
      from (
        select m.user_id as id from public.church_memberships m
         where p_via in ('church', 'pastor') and m.church_id = p_via_id
        union
        select g.user_id from public.group_memberships g
         where p_via = 'group' and g.group_id = p_via_id
        union
        select r.mentor_user_id from public.mentor_relationships r
         where p_via = 'mentor' and r.id = p_via_id
      ) personas
      left join public.user_sharing_keys claves on claves.user_id = personas.id
     where public.fn_llega_por(p_via, p_via_id, auth.uid(), personas.id)
     order by personas.id
     limit 501;
end
$$;

revoke all on function public.destinatarios_de_comparticion(text, uuid) from public, anon;
grant execute on function public.destinatarios_de_comparticion(text, uuid) to authenticated;

-- ── Inscribirse solo en lo que se puede ver ──────────────────────────────

drop policy event_registrations_insercion_propia on public.event_registrations;
create policy event_registrations_insercion_propia on public.event_registrations
  for insert with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.church_events e where e.id = event_id)
  );

-- ── Lo caducado y lo retirado ────────────────────────────────────────────

create or replace function public.fn_limpiar_comparticiones()
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  update public.prayer_shares set revoked_at = now()
   where revoked_at is null and expires_at <= now();
  delete from public.prayer_shares where revoked_at < now() - interval '30 days';
$$;

revoke all on function public.fn_limpiar_comparticiones() from public, anon, authenticated;
grant execute on function public.fn_limpiar_comparticiones() to service_role;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule(
      'qfaith-limpiar-comparticiones',
      '47 3 * * *',
      'select public.fn_limpiar_comparticiones()'
    );
  else
    raise notice 'pg_cron no está disponible: lo caducado no se borrará solo.';
  end if;
end
$$;

-- ───────────────────────────────────────────────────────────
-- 0027_dejar_de_recibir.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0027 — Dejar de recibir de una persona, y avisar de un abuso.
--
-- Desde la 0026 unas personas leen lo que escriben otras. Quien recibe tiene que
-- poder decir que no, y las tiendas lo exigen para publicar.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Quien envía no se entera.** Dejar de recibir se aplica al leer, no al
--    enviar: si esa persona desapareciera de los destinatarios, a quien comparte le
--    bastaría contar para saberlo. Lo mismo con quitar algo de la lista.
--
-- 2. **Es para los dos lados.** Quien deja de recibir de alguien tampoco le envía,
--    y lo que ya le había compartido se retira. Eso sí se nota, y es igual que
--    retirarlo a mano. Si una acompañaba a la otra, se termina.
--
-- 3. **No toca la vida de la iglesia.** Quien lidera sigue viendo quién pide
--    entrar, y nadie deja de figurar en ningún sitio.
--
-- 4. **El aviso no lleva el texto.** Va cifrado para quien lo recibió y aquí no se
--    puede leer; pedirlo abierto rompería lo que se promete al compartir. Lleva
--    quién, por dónde, por qué y cuándo. La persona de la que se avisa la pone el
--    servidor a partir de la copia: nadie puede señalar a quien no le ha escrito.
--
-- 5. **Suspender es solo para compartir.** Quien está suspendido no envía, y lo
--    que envió deja de verse. Su diario y lo demás no se tocan: moderar no puede
--    servir para quitarle a nadie lo suyo. No se usa `profiles.account_status`
--    porque esa columna la puede cambiar cada persona en su fila.
--
-- Reversión: devolver `fn_llega_por`, `destinatarios_de_comparticion`,
-- `fn_limpiar_comparticiones` y las tres políticas a como las deja la 0026, y borrar
-- las cuatro tablas y las cuatro funciones nuevas. Se perdería a quién se había
-- dejado de recibir.

-- ── Tablas ───────────────────────────────────────────────────────────────

create table public.user_blocks (
  user_id uuid not null references auth.users (id) on delete cascade,
  blocked_user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),

  primary key (user_id, blocked_user_id),
  constraint user_blocks_distintos check (user_id <> blocked_user_id)
);

create index user_blocks_blocked_idx on public.user_blocks (blocked_user_id);

comment on table public.user_blocks is
  'De quién no se quiere recibir nada. Solo lo ve quien lo decide.';

create table public.hidden_prayer_shares (
  user_id uuid not null references auth.users (id) on delete cascade,
  prayer_share_id uuid not null references public.prayer_shares (id) on delete cascade,
  created_at timestamptz not null default now(),

  primary key (user_id, prayer_share_id)
);

create index hidden_prayer_shares_share_idx on public.hidden_prayer_shares (prayer_share_id);

comment on table public.hidden_prayer_shares is
  'Copias recibidas que se han quitado de la lista. Quien las compartió no lo ve.';

create table public.abuse_reports (
  id uuid primary key default gen_random_uuid(),
  -- Quien avisa puede irse sin llevarse el aviso; con la otra cuenta, sobra.
  reporter_user_id uuid references auth.users (id) on delete set null,
  reported_user_id uuid not null references auth.users (id) on delete cascade,
  -- Sin clave ajena: la copia se borra antes de que se mire el aviso.
  prayer_id uuid not null,
  shared_via varchar(20),
  shared_via_id uuid,
  reason varchar(20) not null,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,

  constraint abuse_reports_uno_por_peticion unique (reporter_user_id, prayer_id),
  constraint abuse_reports_motivo_valido
    check (reason in ('harassment', 'hate', 'sexual', 'privacy', 'fraud', 'other'))
);

create index abuse_reports_por_revisar_idx
  on public.abuse_reports (created_at) where reviewed_at is null;
create index abuse_reports_reported_idx on public.abuse_reports (reported_user_id);

comment on table public.abuse_reports is
  'Avisos de abuso, sin el texto. Se revisan desde el panel; la aplicación no los lee.';

create table public.sharing_suspensions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  -- Sin fecha, hasta que se quite.
  suspended_until timestamptz
);

comment on table public.sharing_suspensions is
  'Quién no puede compartir. Se escribe desde el panel. No afecta a nada privado.';

do $$
declare
  v_tabla text;
begin
  foreach v_tabla in array array[
    'user_blocks', 'hidden_prayer_shares', 'abuse_reports', 'sharing_suspensions'
  ] loop
    execute format('alter table public.%I enable row level security', v_tabla);
    execute format('alter table public.%I force row level security', v_tabla);
    execute format('revoke all on public.%I from anon, authenticated', v_tabla);
    execute format(
      'create policy dispositivo_autorizado on public.%I as restrictive for all to authenticated '
      'using ((select public.fn_dispositivo_autorizado()))', v_tabla);
  end loop;
end
$$;

-- Las dos primeras se leen y nada más: se escriben con las funciones de abajo. Las
-- otras dos no tienen ni política ni privilegio.
grant select on public.user_blocks, public.hidden_prayer_shares to authenticated;

create policy user_blocks_lectura_propia on public.user_blocks
  for select using (user_id = (select auth.uid()));
create policy hidden_prayer_shares_lectura_propia on public.hidden_prayer_shares
  for select using (user_id = (select auth.uid()));

-- ── Qué cambia al compartir ──────────────────────────────────────────────

create or replace function public.fn_puede_compartir(p_quien uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select not exists (
    select 1 from public.sharing_suspensions
     where user_id = p_quien and (suspended_until is null or suspended_until > now()));
$$;

-- Solo la usan otras funciones: suelta, serviría para preguntar por cualquiera.
revoke all on function public.fn_puede_compartir(uuid) from public, anon, authenticated;

create or replace function public.fn_llega_por(
  p_via text,
  p_via_id uuid,
  p_de uuid,
  p_para uuid
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p_de <> p_para
     and (select auth.uid()) in (p_de, p_para)
     and public.fn_puede_compartir(p_de)
     and case
       when p_via in ('church', 'pastor') then
         exists (
           select 1 from public.church_memberships
            where church_id = p_via_id and user_id = p_de and membership_status = 'active')
         and exists (
           select 1 from public.church_memberships
            where church_id = p_via_id and user_id = p_para and membership_status = 'active'
              and (p_via = 'church' or role = 'pastor'))
       when p_via = 'group' then
         exists (
           select 1 from public.group_memberships
            where group_id = p_via_id and user_id = p_de and status = 'active')
         and exists (
           select 1 from public.group_memberships
            where group_id = p_via_id and user_id = p_para and status = 'active')
       when p_via = 'mentor' then
         exists (
           select 1 from public.mentor_relationships
            where id = p_via_id and status = 'active'
              and mentee_user_id = p_de and mentor_user_id = p_para)
       else false
     end;
$$;

drop policy prayer_shares_lectura_destinatario on public.prayer_shares;
create policy prayer_shares_lectura_destinatario on public.prayer_shares
  for select using (
    recipient_user_id = (select auth.uid())
    and public.fn_comparticion_vigente(revoked_at, expires_at)
    and public.fn_llega_por(shared_via, shared_via_id, owner_user_id, recipient_user_id)
    and not exists (
      select 1 from public.user_blocks b
       where b.user_id = (select auth.uid()) and b.blocked_user_id = owner_user_id
    )
    and not exists (
      select 1 from public.hidden_prayer_shares h
       where h.user_id = (select auth.uid()) and h.prayer_share_id = prayer_shares.id
    )
  );

drop policy prayer_shares_insercion_propia on public.prayer_shares;
create policy prayer_shares_insercion_propia on public.prayer_shares
  for insert with check (
    owner_user_id = (select auth.uid())
    and exists (
      select 1 from public.prayers p
       where p.id = prayer_id and p.user_id = (select auth.uid()) and p.deleted_at is null
    )
    and public.fn_llega_por(shared_via, shared_via_id, owner_user_id, recipient_user_id)
    and not exists (
      select 1 from public.user_blocks b
       where b.user_id = (select auth.uid()) and b.blocked_user_id = recipient_user_id
    )
  );

-- Lo que pide alguien de quien no se quiere recibir nada no llega. A quien lo pide
-- le sigue apareciendo sin contestar, que es lo que pasaría si nadie contestara.
drop policy mentor_relationships_lectura on public.mentor_relationships;
create policy mentor_relationships_lectura on public.mentor_relationships
  for select using (
    mentee_user_id = (select auth.uid())
    or (
      mentor_user_id = (select auth.uid())
      and not (
        status = 'pending'
        and exists (
          select 1 from public.user_blocks b
           where b.user_id = (select auth.uid()) and b.blocked_user_id = mentee_user_id
        )
      )
    )
  );

create or replace function public.destinatarios_de_comparticion(p_via text, p_via_id uuid)
returns table (user_id uuid, public_key text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform public.fn_dispositivo_autorizado();
  -- Se dice, en vez de enseñar una lista vacía que haría pensar que no hay nadie.
  if not public.fn_puede_compartir(auth.uid()) then
    raise exception using errcode = 'PT403', message = 'compartir está suspendido';
  end if;
  return query
    select personas.id, claves.public_key
      from (
        select m.user_id as id from public.church_memberships m
         where p_via in ('church', 'pastor') and m.church_id = p_via_id
        union
        select g.user_id from public.group_memberships g
         where p_via = 'group' and g.group_id = p_via_id
        union
        select r.mentor_user_id from public.mentor_relationships r
         where p_via = 'mentor' and r.id = p_via_id
      ) personas
      left join public.user_sharing_keys claves on claves.user_id = personas.id
     where public.fn_llega_por(p_via, p_via_id, auth.uid(), personas.id)
       and not exists (
         select 1 from public.user_blocks b
          where b.user_id = auth.uid() and b.blocked_user_id = personas.id)
     order by personas.id
     limit 501;
end
$$;

-- ── Lo que hace quien recibe ─────────────────────────────────────────────
--
-- Todo parte de una copia recibida y se puede repetir sin que cambie nada: la
-- respuesta se puede perder por el camino. Vale también si la copia ya se retiró:
-- retirar deprisa no puede impedir que se avise.

create or replace function public.quitar_de_mi_lista(p_copias uuid[])
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.fn_dispositivo_autorizado();
  insert into public.hidden_prayer_shares (user_id, prayer_share_id)
    select auth.uid(), s.id from public.prayer_shares s
     where s.id = any (p_copias[1:200]) and s.recipient_user_id = auth.uid()
    on conflict do nothing;
end
$$;

create or replace function public.dejar_de_recibir(p_copia uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := auth.uid();
  v_otra uuid;
begin
  perform public.fn_dispositivo_autorizado();
  select owner_user_id into v_otra from public.prayer_shares
   where id = p_copia and recipient_user_id = v_yo;
  if v_otra is null then
    raise exception using errcode = 'PT404', message = 'esa copia ya no está';
  end if;

  insert into public.user_blocks (user_id, blocked_user_id) values (v_yo, v_otra)
    on conflict do nothing;
  update public.mentor_relationships set status = 'ended', ended_at = now()
   where status in ('pending', 'active')
     and ((mentor_user_id = v_yo and mentee_user_id = v_otra)
       or (mentor_user_id = v_otra and mentee_user_id = v_yo));
  update public.prayer_shares set revoked_at = now()
   where owner_user_id = v_yo and recipient_user_id = v_otra and revoked_at is null;
end
$$;

create or replace function public.volver_a_recibir(p_persona uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.fn_dispositivo_autorizado();
  delete from public.user_blocks where user_id = auth.uid() and blocked_user_id = p_persona;
end
$$;

-- Lo avisado deja de verse también, y todo va junto: o se hace entero o no se hace.
create or replace function public.avisar_de_abuso(
  p_copia uuid,
  p_motivo text,
  p_dejar_de_recibir boolean
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := auth.uid();
  v_copia public.prayer_shares;
begin
  perform public.fn_dispositivo_autorizado();
  select * into v_copia from public.prayer_shares
   where id = p_copia and recipient_user_id = v_yo;
  if v_copia.id is null then
    raise exception using errcode = 'PT404', message = 'esa copia ya no está';
  end if;

  insert into public.abuse_reports
      (reporter_user_id, reported_user_id, prayer_id, shared_via, shared_via_id, reason)
    values (v_yo, v_copia.owner_user_id, v_copia.prayer_id,
            v_copia.shared_via, v_copia.shared_via_id, p_motivo)
    on conflict (reporter_user_id, prayer_id) do update set reason = excluded.reason;

  insert into public.hidden_prayer_shares (user_id, prayer_share_id)
    select v_yo, id from public.prayer_shares
     where prayer_id = v_copia.prayer_id and recipient_user_id = v_yo
    on conflict do nothing;

  if p_dejar_de_recibir then
    perform public.dejar_de_recibir(p_copia);
  end if;
end
$$;

revoke all on function public.quitar_de_mi_lista(uuid[]) from public, anon;
revoke all on function public.dejar_de_recibir(uuid) from public, anon;
revoke all on function public.volver_a_recibir(uuid) from public, anon;
revoke all on function public.avisar_de_abuso(uuid, text, boolean) from public, anon;
grant execute on function public.quitar_de_mi_lista(uuid[]) to authenticated;
grant execute on function public.dejar_de_recibir(uuid) to authenticated;
grant execute on function public.volver_a_recibir(uuid) to authenticated;
grant execute on function public.avisar_de_abuso(uuid, text, boolean) to authenticated;

-- ── Los avisos viejos ────────────────────────────────────────────────────

create or replace function public.fn_limpiar_comparticiones()
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  update public.prayer_shares set revoked_at = now()
   where revoked_at is null and expires_at <= now();
  delete from public.prayer_shares where revoked_at < now() - interval '30 days';
  -- Lo revisado se guarda un año, por si se repite. Lo que nadie ha mirado, no se borra.
  delete from public.abuse_reports where reviewed_at < now() - interval '1 year';
$$;

-- ───────────────────────────────────────────────────────────
-- 0028_estado_de_la_cuenta.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0028 — El estado de una cuenta no lo pone su dueño.
--
-- `profiles` se podía escribir entera, `account_status` incluida: a quien se le
-- suspendiera la cuenta le bastaría con volver a ponerla activa. Hoy ninguna política
-- la mira, así que nadie ha ganado nada con ello, pero el día en que una lo haga
-- tiene que poder fiarse.
--
-- Se conceden una a una las columnas que rellena la persona. `id` está entre las que
-- se pueden actualizar porque la aplicación guarda con «inserta o actualiza», que las
-- reescribe todas; a otra persona no se la puede llevar, porque la política lo impide.
--
-- Compatible con cualquier versión de la aplicación: ninguna escribe las demás.
--
-- Para volver atrás: grant insert, update on public.profiles to authenticated;

revoke insert, update on public.profiles from authenticated;
grant insert (id, display_name, avatar_path, language_code, timezone, country_code,
              birth_year, onboarding_completed)
  on public.profiles to authenticated;
grant update (id, display_name, avatar_path, language_code, timezone, country_code,
              birth_year, onboarding_completed)
  on public.profiles to authenticated;

-- ───────────────────────────────────────────────────────────
-- 0029_correcciones_del_texto_biblico.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0029 — Que corregir un versículo llegue a los teléfonos que lo tienen.
--
-- Quien ha descargado una traducción la lee de su teléfono y no vuelve a pedirla. Una
-- vez al día pregunta por ella, y si `updated_at` ha cambiado la baja de nuevo. Para
-- que quien corrige no tenga que acordarse de nada, tocar los versículos o los libros
-- cambia también la fecha de su traducción.
--
-- Una vez por orden y no por fila: cargar una Biblia son más de treinta mil.
--
-- Compatible con cualquier versión de la aplicación. Para volver atrás: quitar los seis
-- disparadores y la función.

create function public.fn_anotar_correccion_biblica()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  update public.bible_translations set updated_at = now()
   where id in (select translation_id from tocadas);
  return null;
end
$$;

revoke all on function public.fn_anotar_correccion_biblica() from public, anon, authenticated;

create trigger bible_verses_correccion_alta after insert on public.bible_verses
  referencing new table as tocadas
  for each statement execute function public.fn_anotar_correccion_biblica();
create trigger bible_verses_correccion_cambio after update on public.bible_verses
  referencing new table as tocadas
  for each statement execute function public.fn_anotar_correccion_biblica();
create trigger bible_verses_correccion_baja after delete on public.bible_verses
  referencing old table as tocadas
  for each statement execute function public.fn_anotar_correccion_biblica();
create trigger bible_books_correccion_alta after insert on public.bible_books
  referencing new table as tocadas
  for each statement execute function public.fn_anotar_correccion_biblica();
create trigger bible_books_correccion_cambio after update on public.bible_books
  referencing new table as tocadas
  for each statement execute function public.fn_anotar_correccion_biblica();
create trigger bible_books_correccion_baja after delete on public.bible_books
  referencing old table as tocadas
  for each statement execute function public.fn_anotar_correccion_biblica();

-- ───────────────────────────────────────────────────────────
-- 0030_agenda.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0030 — La agenda: citas y tareas de la persona.
--
-- El Documento 12 no tenía dónde guardarlas: había hábitos, recordatorios de oración y
-- propósitos de un sermón, pero ninguna tabla para «Café con Marta el jueves a las 5».
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Una tabla para las dos cosas.** Una cita y una tarea tienen lo mismo —un título,
--    quizá un día, quizá una hora— y una se convierte en la otra con un toque. Cuál de
--    las dos es, va cifrado.
--
-- 2. **El día y la hora también van cifrados.** En otras tablas la fecha está en claro
--    porque algo del servidor la necesitaba. Aquí nada la necesita: avisa el teléfono. Y
--    un calendario sin títulos sigue contando la vida de alguien: a qué horas se reúne,
--    cada cuánto, qué noches no está en casa.
--
-- 3. **`completed_at` en claro.** Es el único dato suelto. Permite marcar una tarea en un
--    teléfono mientras se corrige en otro sin tener que elegir entre las dos versiones, y
--    no dice nada que no diga ya `updated_at`. De una tarea que se repite, qué días se
--    hizo va dentro de lo cifrado.
--
-- 4. **Sin relación con ninguna otra tabla.** Lo que viene de los hábitos, las oraciones,
--    los sermones y la iglesia se lee de donde está y se junta en el teléfono. Copiarlo
--    aquí sería tenerlo dos veces y que un día no dijeran lo mismo.
--
-- Compatible con las versiones anteriores de la aplicación, que no la conocen. Para
-- volver atrás: `drop table public.agenda_items`, que borra lo que cada cual haya apuntado.

create table public.agenda_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,

  -- Todo: qué es, el título, el día, la hora, el sitio, las personas, las notas, cuándo
  -- avisa y cómo se repite.
  encrypted_payload text not null,
  encryption_version smallint not null default 1,
  key_id uuid not null,
  nonce text not null,
  content_hash text,

  completed_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version bigint not null default 1,
  last_modified_device_id uuid references public.devices (id) on delete set null,
  sync_revision bigint not null default 0,

  constraint agenda_items_payload_no_vacio check (length(encrypted_payload) > 0),
  constraint agenda_items_nonce_no_vacio check (length(nonce) > 0),
  constraint agenda_items_version_positiva check (version >= 1)
);

comment on table public.agenda_items is
  'Citas y tareas de la persona. Cifradas enteras, también el día y la hora. Solo las lee '
  'su dueño: ni su iglesia ni la empresa.';

create index agenda_items_user_revision_idx on public.agenda_items (user_id, sync_revision);

create trigger agenda_items_updated_at
  before update on public.agenda_items
  for each row execute function public.fn_actualizar_updated_at();

create trigger agenda_items_version
  before update on public.agenda_items
  for each row execute function public.fn_incrementar_version();

create trigger agenda_items_sync_log
  before insert or update on public.agenda_items
  for each row execute function public.fn_registrar_cambio_sincronizacion();

-- ── La papelera, como en todas (0022) ────────────────────────────────────

create trigger agenda_items_papelera
  before insert or update on public.agenda_items
  for each row execute function public.fn_fechar_papelera();

create trigger agenda_items_purga
  after delete on public.agenda_items
  for each row execute function public.fn_anotar_purga();

create index agenda_items_papelera_idx
  on public.agenda_items (deleted_at) where deleted_at is not null;

-- ── Row Level Security ───────────────────────────────────────────────────
--
-- **No hay política para el liderazgo de la iglesia, y no debe añadirse ninguna.**

alter table public.agenda_items enable row level security;
alter table public.agenda_items force row level security;

create policy agenda_items_lectura_propia on public.agenda_items
  for select using (user_id = (select auth.uid()));
create policy agenda_items_insercion_propia on public.agenda_items
  for insert with check (user_id = (select auth.uid()));
create policy agenda_items_actualizacion_propia on public.agenda_items
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Un teléfono retirado no entra tampoco aquí (0024).
create policy dispositivo_autorizado on public.agenda_items
  as restrictive for all to authenticated
  using ((select public.fn_dispositivo_autorizado()));

-- Sin `delete`: lo que se borra se marca (invariante 6). `anon`, nada.
revoke all on public.agenda_items from anon, authenticated;
grant select, insert, update on public.agenda_items to authenticated;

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
  ('0020_ajustes_de_notificacion'),
  ('0021_eliminacion_de_cuentas'),
  ('0022_papelera'),
  ('0023_contrasena_unica'),
  ('0024_dispositivos_retirados'),
  ('0025_buscar_en_la_biblia'),
  ('0026_compartir_en_la_iglesia'),
  ('0027_dejar_de_recibir'),
  ('0028_estado_de_la_cuenta'),
  ('0029_correcciones_del_texto_biblico'),
  ('0030_agenda')
on conflict (version) do nothing;
