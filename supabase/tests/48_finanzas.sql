-- Las finanzas de cada persona son suyas.
--
-- Las mismas preguntas que a las tablas de la 0046 y la 0047, y dos más: que ni quien lleva la
-- iglesia ni quien acompaña a alguien llegue a saber cuánto da, y que la foto de un recibo se
-- pueda adjuntar sin abrir la puerta a otros orígenes.

\set ON_ERROR_STOP on

create function pg_temp.p48(p_cual integer) returns uuid language sql immutable as $$
  select ('48000000-0000-4000-8000-00000000000' || p_cual)::uuid
$$;
create function pg_temp.debe48(p_que text, p_vale boolean) returns void language plpgsql as $$
begin
  if p_vale is not true then
    raise exception 'FALLO: %', p_que;
  end if;
end $$;
create function pg_temp.soy48(p_cual integer) returns void language sql as $$
  select set_config('request.jwt.claim.sub', pg_temp.p48(p_cual)::text, false)
$$;
/** Que se niegue, y por permisos. Cualquier otro error es otro fallo. */
create function pg_temp.niega48(p_que text, p_orden text) returns void language plpgsql as $$
begin
  begin
    execute p_orden;
  exception
    when insufficient_privilege then return;
  end;
  raise exception 'FALLO GRAVE: %', p_que;
end $$;

-- ── Reparto ──────────────────────────────────────────────────────────────
--
-- 1 Alba lleva sus cuentas. 2 Bruno es su pastor, y la acompaña. Datos ficticios (invariante 15).

insert into auth.users (id, email) values
  (pg_temp.p48(1), 'alba-48@ejemplo.invalid'),
  (pg_temp.p48(2), 'bruno-48@ejemplo.invalid');
insert into public.churches (id, name, slug, timezone) values
  ('48000000-0000-4000-8000-0000000000a1', 'Iglesia de las cuentas', 'iglesia-48', 'UTC');
insert into public.church_memberships (church_id, user_id, role, membership_status) values
  ('48000000-0000-4000-8000-0000000000a1', pg_temp.p48(1), 'member', 'active'),
  ('48000000-0000-4000-8000-0000000000a1', pg_temp.p48(2), 'pastor', 'active');
insert into public.mentor_relationships (mentor_user_id, mentee_user_id, status, started_at) values
  (pg_temp.p48(2), pg_temp.p48(1), 'active', now());

-- ── Cómo es la tabla ─────────────────────────────────────────────────────

do $$
begin
  -- En claro, solo lo que hace falta para sincronizar: ni valor, ni fecha, ni qué es.
  perform pg_temp.debe48('finance_records no tiene columnas que digan nada de nadie', (
    select string_agg(column_name, ',' order by column_name) =
           'content_hash,created_at,deleted_at,encrypted_payload,encryption_version,id,key_id,'
           || 'last_modified_device_id,nonce,sync_revision,updated_at,user_id,version'
      from information_schema.columns
     where table_schema = 'public' and table_name = 'finance_records'));
  perform pg_temp.debe48('fuerza RLS', (
    select relrowsecurity and relforcerowsecurity from pg_class
     where oid = 'public.finance_records'::regclass));
  perform pg_temp.debe48('sin sesión no se llega', not has_table_privilege(
    'anon', 'public.finance_records', 'SELECT, INSERT, UPDATE, DELETE'));
  perform pg_temp.debe48('nadie borra sin pasar por la papelera', not has_table_privilege(
    'authenticated', 'public.finance_records', 'DELETE'));
  perform pg_temp.debe48('un dispositivo retirado no entra', exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'finance_records'
       and policyname = 'dispositivo_autorizado' and permissive = 'RESTRICTIVE'));
  -- Una política de más, aunque sea amable, es una puerta.
  perform pg_temp.debe48('solo las políticas de su dueña', (
    select count(*) = 4 from pg_policies
     where schemaname = 'public' and tablename = 'finance_records'));
end $$;

-- ── Su dueña lleva sus cuentas, y llegan a sus demás teléfonos ───────────

set role authenticated;
select pg_temp.soy48(1);
insert into public.finance_records (id, user_id, encrypted_payload, key_id, nonce) values
  ('48000000-0000-4000-8000-000000000011', pg_temp.p48(1), 'criptograma', gen_random_uuid(), 'n');

do $$
declare
  v_antes record;
  v_despues record;
begin
  select version, sync_revision into v_antes from public.finance_records;
  perform pg_temp.debe48('lo nuevo llega a los demás teléfonos',
    v_antes.version = 1 and v_antes.sync_revision > 0);
  update public.finance_records set encrypted_payload = 'otro'
  returning version, sync_revision into v_despues;
  perform pg_temp.debe48('lo cambiado también',
    v_despues.version = 2 and v_despues.sync_revision > v_antes.sync_revision);
  perform pg_temp.debe48('y queda en la bitácora', exists (
    select 1 from public.sync_change_log where entity_type = 'finance_records'));
  perform pg_temp.niega48('se borra sin papelera', 'delete from public.finance_records');
  perform pg_temp.niega48('se puede regalar', format(
    'update public.finance_records set user_id = %L', pg_temp.p48(2)));
end $$;

-- La foto de un recibo se adjunta. Lo que no está en la lista, no.
do $$
declare
  v_orden constant text := $o$
    insert into public.private_media
      (id, user_id, owner_type, owner_id, storage_path, encrypted_file_key, file_nonce, mime_type,
       file_size_bytes, content_hash, key_id)
    values (%1$L, %2$L, %3$L, '48000000-0000-4000-8000-000000000011', %4$L, 'k', 'n',
            'image/jpeg', 10, %1$L, gen_random_uuid())
  $o$;
  v_id constant uuid := '48000000-0000-4000-8000-000000000021';
  v_otro constant uuid := '48000000-0000-4000-8000-000000000022';
begin
  execute format(v_orden, v_id, pg_temp.p48(1), 'finance', pg_temp.p48(1) || '/' || v_id);
  begin
    execute format(v_orden, v_otro, pg_temp.p48(1), 'otra_cosa', pg_temp.p48(1) || '/' || v_otro);
    raise exception 'FALLO: se adjunta un archivo a algo que no existe';
  exception
    when check_violation then null;
  end;
end $$;

-- Y se pueden apagar los avisos de los pagos, y solo los que existen.
do $$
begin
  insert into public.user_settings (user_id, muted_notification_categories)
    values (auth.uid(), '{finanzas,agenda}')
    on conflict (user_id) do update set muted_notification_categories = '{finanzas,agenda}';
  begin
    update public.user_settings set muted_notification_categories = '{seguridad}';
    raise exception 'FALLO: los avisos de seguridad se pueden apagar';
  exception
    when check_violation then null;
  end;
end $$;

-- ── Nadie más: ni su pastor, ni quien la acompaña ────────────────────────

select pg_temp.soy48(2);
do $$
declare
  v_filas integer;
begin
  perform pg_temp.debe48('quien lleva su iglesia y la acompaña no ve nada',
    not exists (select 1 from public.finance_records)
    and not exists (select 1 from public.private_media where owner_type = 'finance')
    and not exists (select 1 from public.sync_change_log where entity_type = 'finance_records'));
  update public.finance_records set encrypted_payload = 'x';
  get diagnostics v_filas = row_count;
  perform pg_temp.debe48('ni lo cambia', v_filas = 0);
  perform pg_temp.niega48('ni escribe en las cuentas de otra persona', format(
    'insert into public.finance_records (user_id, encrypted_payload, key_id, nonce)
     values (%L, ''x'', gen_random_uuid(), ''n'')', pg_temp.p48(1)));
end $$;
reset role;

-- Ninguna función del servidor lo nombra: tampoco se puede sacar una suma por detrás.
do $$
begin
  perform pg_temp.debe48('ninguna función lee las finanzas de nadie', not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prosrc like '%finance_records%'));
end $$;

-- ── La papelera, y la cuenta que se elimina ──────────────────────────────

set session_replication_role = replica;
update public.finance_records set deleted_at = now() - interval '31 days';
set session_replication_role = origin;
do $$
begin
  perform public.fn_purgar_papelera();
  perform pg_temp.debe48('la purga pasa por aquí, y lo dice',
    not exists (select 1 from public.finance_records)
    and exists (select 1 from public.purged_records where entity_type = 'finance_records'));
end $$;

insert into public.finance_records (user_id, encrypted_payload, key_id, nonce) values
  (pg_temp.p48(1), 'criptograma', gen_random_uuid(), 'n');
delete from auth.users where email like '%-48@ejemplo.invalid';
do $$
begin
  perform pg_temp.debe48('no queda nada de esas cuentas',
    not exists (select 1 from public.finance_records));
end $$;
delete from public.churches where id = '48000000-0000-4000-8000-0000000000a1';
