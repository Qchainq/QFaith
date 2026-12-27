-- Eliminación de cuenta.
--
-- Dos preguntas, y la segunda importa tanto como la primera: que cuando toca
-- se borre **todo**, y que no se borre **nada** cuando no toca.

\set ON_ERROR_STOP on

-- ── Reparto ──────────────────────────────────────────────────────────────
--
-- Clara se va. Bruno se queda. Datos ficticios (invariante 15).

insert into auth.users (id, email) values
  ('c1a7a000-0000-4000-8000-000000000001', 'clara@ejemplo.invalid'),
  ('b7000000-0000-4000-8000-000000000002', 'bruno@ejemplo.invalid');

-- ── El plazo no lo decide quien pregunta ─────────────────────────────────

set role authenticated;
select set_config('request.jwt.claim.sub', 'c1a7a000-0000-4000-8000-000000000001', false);

insert into public.account_deletion_requests
  (id, user_id, requested_at, scheduled_for, completed_at)
values ('50110000-0000-4000-8000-000000000001', 'c1a7a000-0000-4000-8000-000000000001',
        now() - interval '1 year', now() - interval '1 year' + interval '1 second', now());

do $$
declare
  v public.account_deletion_requests;
begin
  select * into v from public.account_deletion_requests
   where id = '50110000-0000-4000-8000-000000000001';
  if v.scheduled_for < now() + interval '29 days' or v.completed_at is not null then
    raise exception 'FALLO GRAVE: el cliente puede acortar el plazo de su eliminación';
  end if;

  begin
    update public.account_deletion_requests set scheduled_for = now() where id = v.id;
    raise exception 'FALLO GRAVE: el cliente puede mover la fecha de su eliminación';
  exception
    when insufficient_privilege then null;
  end;

  -- Y no solo por la política: la columna tampoco está concedida.
  if has_column_privilege('public.account_deletion_requests', 'scheduled_for', 'UPDATE') then
    raise exception 'El cliente tiene concedido el permiso de mover la fecha';
  end if;

  begin
    update public.account_deletion_requests set status = 'completada' where id = v.id;
    raise exception 'El cliente no puede dar por hecha su eliminación';
  exception
    when insufficient_privilege then null;
  end;
end $$;

-- ── Cancelar funciona, y es definitivo para esa solicitud ────────────────

do $$
declare
  v_filas integer;
begin
  update public.account_deletion_requests
     set status = 'cancelada', cancelled_at = now()
   where id = '50110000-0000-4000-8000-000000000001';
  get diagnostics v_filas = row_count;
  if v_filas <> 1 then
    raise exception 'No se ha podido cancelar una eliminación pendiente';
  end if;

  -- Reactivarla recuperaría la fecha antigua y se saltaría el plazo.
  begin
    update public.account_deletion_requests set status = 'pendiente'
     where id = '50110000-0000-4000-8000-000000000001';
    get diagnostics v_filas = row_count;
  exception
    when insufficient_privilege then v_filas := 0;
  end;
  if v_filas <> 0 then
    raise exception 'FALLO GRAVE: una eliminación cancelada se puede reactivar';
  end if;
end $$;

insert into public.account_deletion_requests (id, user_id, scheduled_for)
values ('50110000-0000-4000-8000-000000000002', 'c1a7a000-0000-4000-8000-000000000001',
        now() + interval '1 day');

-- ── Nadie con sesión puede lanzar el borrado ni ver los archivos ─────────

do $$
declare
  v_rol text;
  v_funcion text;
begin
  foreach v_rol in array array['anon', 'authenticated'] loop
    foreach v_funcion in array array[
      'public.fn_eliminar_cuentas_vencidas(integer)',
      'public.fn_archivos_sin_cuenta(integer)'
    ] loop
      if has_function_privilege(v_rol, v_funcion, 'EXECUTE') then
        raise exception 'FALLO GRAVE: % puede ejecutar %', v_rol, v_funcion;
      end if;
    end loop;
    if has_table_privilege(v_rol, 'public.completed_account_deletions', 'SELECT') then
      raise exception '% puede leer las eliminaciones ejecutadas', v_rol;
    end if;
  end loop;
end $$;

-- ── Lo que hay antes de borrar ───────────────────────────────────────────

reset role;

insert into public.devices (id, user_id, device_public_id, device_name, platform)
select ('de000000-0000-4000-8000-00000000000' || n)::uuid, u, 'eliminacion-' || n, 'x', 'ios'
  from (values (1, 'c1a7a000-0000-4000-8000-000000000001'::uuid),
               (2, 'b7000000-0000-4000-8000-000000000002'::uuid)) as t (n, u);

insert into public.profiles (id) values
  ('c1a7a000-0000-4000-8000-000000000001'), ('b7000000-0000-4000-8000-000000000002');
insert into public.user_settings (user_id) values
  ('c1a7a000-0000-4000-8000-000000000001'), ('b7000000-0000-4000-8000-000000000002');

-- Encadenadas entre sí y con el dispositivo: son las que podrían tropezar
-- unas con otras al caer todas a la vez.
insert into public.journal_entries
  (user_id, last_modified_device_id, entry_date, encrypted_payload, key_id, nonce)
values
  ('c1a7a000-0000-4000-8000-000000000001', 'de000000-0000-4000-8000-000000000001',
   current_date, 'criptograma', gen_random_uuid(), 'n'),
  ('b7000000-0000-4000-8000-000000000002', 'de000000-0000-4000-8000-000000000002',
   current_date, 'criptograma', gen_random_uuid(), 'n');

insert into public.prayers
  (id, user_id, last_modified_device_id, encrypted_payload, key_id, nonce)
values ('0a000000-0000-4000-8000-000000000001', 'c1a7a000-0000-4000-8000-000000000001',
        'de000000-0000-4000-8000-000000000001', 'criptograma', gen_random_uuid(), 'n');
insert into public.memorials
  (user_id, last_modified_device_id, prayer_id, encrypted_payload, key_id, nonce)
values ('c1a7a000-0000-4000-8000-000000000001', 'de000000-0000-4000-8000-000000000001',
        '0a000000-0000-4000-8000-000000000001', 'criptograma',
        gen_random_uuid(), 'n');

insert into public.audit_events (user_id, device_id, event_type, ip_hash, metadata)
values ('c1a7a000-0000-4000-8000-000000000001', 'de000000-0000-4000-8000-000000000001',
        'prueba_eliminacion', 'hash-de-ip', '{"version": "1.0"}');

insert into storage.objects (bucket_id, name) values
  ('archivos-privados', 'c1a7a000-0000-4000-8000-000000000001/aaaaaaaa-0000-4000-8000-000000000001'),
  ('archivos-privados', 'b7000000-0000-4000-8000-000000000002/bbbbbbbb-0000-4000-8000-000000000002');

-- ── Antes de tiempo no pasa nada ─────────────────────────────────────────

do $$
declare
  v record;
begin
  -- Bruno la pidió hace mucho y la canceló.
  insert into public.account_deletion_requests (id, user_id, scheduled_for)
  values ('50110000-0000-4000-8000-000000000003', 'b7000000-0000-4000-8000-000000000002', now());
  update public.account_deletion_requests
     set requested_at = now() - interval '60 days', scheduled_for = now() - interval '30 days',
         status = 'cancelada', cancelled_at = now() - interval '40 days'
   where id = '50110000-0000-4000-8000-000000000003';

  select * into v from public.fn_eliminar_cuentas_vencidas();
  if v.eliminadas <> 0 or v.fallidas <> 0
     or (select count(*) from auth.users where email in
           ('clara@ejemplo.invalid', 'bruno@ejemplo.invalid')) <> 2 then
    raise exception 'FALLO GRAVE: se ha borrado una cuenta antes de tiempo o cancelada';
  end if;
  if exists (select 1 from public.fn_archivos_sin_cuenta()
              where fn_archivos_sin_cuenta like 'c1a7a000%') then
    raise exception 'FALLO GRAVE: se daría por huérfano el archivo de alguien que sigue aquí';
  end if;
end $$;

-- ── Llega el día ─────────────────────────────────────────────────────────

update public.account_deletion_requests
   set requested_at = now() - interval '31 days', scheduled_for = now() - interval '1 day'
 where id = '50110000-0000-4000-8000-000000000002';

-- Como la llamaría el servidor, no como superusuario.
set role service_role;
do $$
declare
  v record;
begin
  select * into v from public.fn_eliminar_cuentas_vencidas();
  if v.eliminadas <> 1 or v.fallidas <> 0 then
    raise exception 'La cuenta vencida no se ha eliminado (% / %)', v.eliminadas, v.fallidas;
  end if;
end $$;
reset role;

-- No queda nada. Se busca su identificador en **todas** las columnas que
-- podrían llevarlo, no en una lista: una tabla nueva que se olvidara de colgar
-- de la cuenta aparecería aquí.
do $$
declare
  v_columna record;
  v_filas bigint;
begin
  for v_columna in
    select c.table_name, c.column_name
      from information_schema.columns c
      join information_schema.tables t using (table_schema, table_name)
     where c.table_schema = 'public' and t.table_type = 'BASE TABLE' and c.data_type = 'uuid'
  loop
    execute format('select count(*) from public.%I where %I = $1',
                   v_columna.table_name, v_columna.column_name)
      into v_filas using 'c1a7a000-0000-4000-8000-000000000001'::uuid;
    if v_filas > 0 then
      raise exception 'FALLO GRAVE: quedan datos de una cuenta eliminada en %.%',
        v_columna.table_name, v_columna.column_name;
    end if;
  end loop;

  if exists (select 1 from auth.users where id = 'c1a7a000-0000-4000-8000-000000000001') then
    raise exception 'FALLO GRAVE: la cuenta sigue existiendo';
  end if;

  if exists (select 1 from public.audit_events
              where event_type = 'prueba_eliminacion'
                and (user_id is not null or ip_hash is not null or metadata <> '{}'::jsonb)) then
    raise exception 'La auditoría sigue señalando a alguien que se fue';
  end if;
end $$;

-- Y toda tabla con dueño cuelga de la cuenta. Es lo que hace cierta la
-- comprobación anterior también para las tablas que aquí no tienen filas.
do $$
declare
  v_tabla text;
begin
  for v_tabla in
    select c.table_name
      from information_schema.columns c
      join information_schema.tables t using (table_schema, table_name)
     where c.table_schema = 'public' and t.table_type = 'BASE TABLE' and c.column_name = 'user_id'
       and not exists (
         select 1 from pg_constraint k
          where k.contype = 'f' and k.confrelid = 'auth.users'::regclass
            and k.conrelid = format('public.%I', c.table_name)::regclass
            and k.confdeltype in ('c', 'n'))
  loop
    raise exception 'public.% no se borra con la cuenta', v_tabla;
  end loop;

  if exists (select 1 from pg_constraint
              where contype = 'f' and confrelid = 'auth.users'::regclass
                and confdeltype not in ('c', 'n')) then
    raise exception 'Hay una tabla que impediría eliminar una cuenta';
  end if;
end $$;

-- ── Quien se queda no nota nada ──────────────────────────────────────────

do $$
begin
  if (select count(*) from public.journal_entries
       where user_id = 'b7000000-0000-4000-8000-000000000002') <> 1
     or (select count(*) from public.devices
          where user_id = 'b7000000-0000-4000-8000-000000000002') <> 1 then
    raise exception 'FALLO GRAVE: eliminar una cuenta ha tocado la de otra persona';
  end if;
end $$;

-- ── Los archivos quedan señalados para la función Edge ───────────────────

set role service_role;
do $$
declare
  v_archivos text[];
begin
  select array_agg(a) into v_archivos from public.fn_archivos_sin_cuenta() a
   where a like 'c1a7a000%' or a like 'b7000000%';
  if v_archivos is distinct from array[
    'c1a7a000-0000-4000-8000-000000000001/aaaaaaaa-0000-4000-8000-000000000001'
  ] then
    raise exception 'Los archivos sin cuenta no son los que tocan: %', v_archivos;
  end if;
end $$;

-- ── El teléfono puede preguntar, sin sesión y solo por lo suyo ───────────

reset role;
-- La de otra persona, por la que nadie pregunta.
insert into public.completed_account_deletions (request_id)
values ('50110000-0000-4000-8000-0000000000ff');

set role anon;
select set_config('request.jwt.claim.sub', '', false);
do $$
declare
  v_hechas uuid[];
begin
  select array_agg(h) into v_hechas from public.fn_eliminaciones_completadas(array[
    '50110000-0000-4000-8000-000000000001', -- cancelada
    '50110000-0000-4000-8000-000000000002', -- ejecutada
    '50110000-0000-4000-8000-000000000003', -- cancelada, de otra persona
    'c1a7a000-0000-4000-8000-000000000001'  -- con el de la persona no contesta
  ]::uuid[]) h;
  if v_hechas is distinct from array['50110000-0000-4000-8000-000000000002'::uuid] then
    raise exception 'La respuesta sobre eliminaciones ejecutadas no es la que toca: %', v_hechas;
  end if;
end $$;
reset role;

-- ── Una que falla no detiene a las demás ─────────────────────────────────

insert into auth.users (id, email) values
  ('fa110000-0000-4000-8000-000000000001', 'atascada@ejemplo.invalid'),
  ('fa110000-0000-4000-8000-000000000002', 'siguiente@ejemplo.invalid');
insert into public.account_deletion_requests (id, user_id, scheduled_for) values
  ('50110000-0000-4000-8000-00000000000a', 'fa110000-0000-4000-8000-000000000001', now()),
  ('50110000-0000-4000-8000-00000000000b', 'fa110000-0000-4000-8000-000000000002', now());
update public.account_deletion_requests
   set requested_at = now() - interval '40 days',
       scheduled_for = now() - case when id = '50110000-0000-4000-8000-00000000000a'
                                    then interval '9 days' else interval '8 days' end
 where id in ('50110000-0000-4000-8000-00000000000a', '50110000-0000-4000-8000-00000000000b');

create table public.estorbo_de_prueba (
  quien uuid references auth.users (id) on delete restrict
);
insert into public.estorbo_de_prueba values ('fa110000-0000-4000-8000-000000000001');

do $$
declare
  v record;
begin
  select * into v from public.fn_eliminar_cuentas_vencidas();
  if v.eliminadas <> 1 or v.fallidas <> 1 then
    raise exception 'Una cuenta atascada ha detenido a las demás (% / %)', v.eliminadas, v.fallidas;
  end if;
  if exists (select 1 from public.completed_account_deletions
              where request_id = '50110000-0000-4000-8000-00000000000a') then
    raise exception 'FALLO GRAVE: consta como eliminada una cuenta que sigue existiendo';
  end if;

  delete from public.estorbo_de_prueba;
  select * into v from public.fn_eliminar_cuentas_vencidas();
  if v.eliminadas <> 1 then
    raise exception 'La cuenta atascada no se ha reintentado';
  end if;
end $$;

drop table public.estorbo_de_prueba;
