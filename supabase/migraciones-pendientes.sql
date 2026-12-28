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
  ('0021_eliminacion_de_cuentas'),
  ('0022_papelera'),
  ('0023_contrasena_unica'),
  ('0024_dispositivos_retirados'),
  ('0025_buscar_en_la_biblia')
on conflict (version) do nothing;
