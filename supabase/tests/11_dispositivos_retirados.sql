-- Retirar un dispositivo (migración 0024).
--
-- Es lo que alguien hace cuando pierde el teléfono. Si solo cambia una palabra en
-- la lista, se queda tranquilo sin motivo.

\set ON_ERROR_STOP on

-- ── No falta ninguna tabla ───────────────────────────────────────────────

do $$
declare
  v_sin_cerrar text;
begin
  select string_agg(c.relname, ', ') into v_sin_cerrar
    from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relrowsecurity
     and not exists (
       select 1 from pg_policy p
        where p.polrelid = c.oid and p.polname = 'dispositivo_autorizado'
          and not p.polpermissive and p.polcmd = '*');
  if v_sin_cerrar is not null then
    raise exception 'Un dispositivo retirado seguiría entrando en: %', v_sin_cerrar;
  end if;
end $$;

insert into auth.users (id, email) values
  ('f1a00000-0000-4000-8000-000000000001', 'eva@ejemplo.invalid'),
  ('f2a00000-0000-4000-8000-000000000002', 'fabio@ejemplo.invalid');
insert into auth.sessions (id, user_id) values
  ('51000000-0000-4000-8000-000000000001', 'f1a00000-0000-4000-8000-000000000001'),
  ('52000000-0000-4000-8000-000000000002', 'f1a00000-0000-4000-8000-000000000001'),
  ('53000000-0000-4000-8000-000000000003', 'f1a00000-0000-4000-8000-000000000001'),
  ('54000000-0000-4000-8000-000000000004', 'f2a00000-0000-4000-8000-000000000002');

create function pg_temp.soy(p_usuario int, p_sesion int) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_strip_nulls(jsonb_build_object(
    'role', 'authenticated',
    'sub', format('f%sa00000-0000-4000-8000-%s', p_usuario, lpad(p_usuario::text, 12, '0')),
    'session_id', format('5%s000000-0000-4000-8000-%s', p_sesion, lpad(p_sesion::text, 12, '0'))
  ))::text, false);
$$;

-- Lo mismo que manda la aplicación cada vez que se abre.
create function pg_temp.anunciarse(p_nombre text) returns public.devices language sql as $$
  insert into public.devices (user_id, device_public_id, platform, last_seen_at)
  values (auth.uid(), p_nombre, 'ios', clock_timestamp())
  on conflict (user_id, device_public_id) do update
    set platform = excluded.platform, last_seen_at = excluded.last_seen_at
  returning *;
$$;

create function pg_temp.escribir() returns void language sql as $$
  insert into public.journal_entries (user_id, entry_date, encrypted_payload, key_id, nonce)
  values (auth.uid(), current_date, 'sobre-cifrado', gen_random_uuid(), 'nonce');
$$;

/** Ejecuta algo y exige que se le cierre la puerta con el código acordado. */
create function pg_temp.no_puede(p_que text) returns void language plpgsql as $$
begin
  execute p_que;
  raise exception 'FALLO GRAVE: un dispositivo retirado ha podido: %', p_que;
exception
  when sqlstate 'PT401' then null;
end $$;

set role authenticated;

-- ── El teléfono de siempre y el que se va a perder ───────────────────────

select pg_temp.soy(1, 1);
select pg_temp.anunciarse('de-siempre');
select pg_temp.escribir();
select pg_temp.soy(1, 2);
select pg_temp.anunciarse('perdido');
select pg_temp.escribir();
update public.devices set push_token = 'direccion' where device_public_id = 'perdido';
insert into storage.objects (bucket_id, name)
  values ('archivos-privados', 'f1a00000-0000-4000-8000-000000000001/foto');
select pg_temp.soy(2, 4);
select pg_temp.anunciarse('de-fabio');
select pg_temp.escribir();

-- Nadie elige con qué sesión consta.
select pg_temp.soy(1, 2);
update public.devices set session_id = '51000000-0000-4000-8000-000000000001'
 where device_public_id = 'perdido';
do $$
begin
  if (select session_id from public.devices where device_public_id = 'perdido')
     is distinct from '52000000-0000-4000-8000-000000000002'::uuid then
    raise exception 'FALLO GRAVE: un dispositivo ha podido hacerse pasar por otro';
  end if;
end $$;

-- Fabio no puede retirar el de Eva.
select pg_temp.soy(2, 4);
update public.devices set status = 'revoked', revoked_at = now()
 where device_public_id = 'perdido';

-- ── Eva retira el que ha perdido, desde el otro ──────────────────────────

select pg_temp.soy(1, 1);
do $$
begin
  if exists (select 1 from public.devices where status = 'revoked') then
    raise exception 'FALLO GRAVE: alguien ha retirado un dispositivo ajeno';
  end if;
end $$;
update public.devices set status = 'revoked', revoked_at = now()
 where device_public_id = 'perdido';

reset role;
do $$
declare
  v_quedan uuid[];
begin
  select array_agg(id order by id) into v_quedan from auth.sessions;
  if v_quedan is distinct from array[
    '51000000-0000-4000-8000-000000000001', '53000000-0000-4000-8000-000000000003',
    '54000000-0000-4000-8000-000000000004']::uuid[] then
    raise exception 'Las sesiones que quedan no son las que tocan: %', v_quedan;
  end if;
  if not exists (
    select 1 from public.devices
     where device_public_id = 'perdido' and status = 'revoked' and push_token is null
       and session_id = '52000000-0000-4000-8000-000000000002'
  ) then
    raise exception 'El dispositivo retirado no ha quedado como debe';
  end if;
end $$;
set role authenticated;

-- ── El perdido ya no puede nada, aunque su token siga vigente ────────────

select pg_temp.soy(1, 2);
select pg_temp.no_puede('select count(*) from public.journal_entries');
select pg_temp.no_puede('select count(*) from public.devices');
select pg_temp.no_puede('select pg_temp.escribir()');
select pg_temp.no_puede('update public.journal_entries set nonce = ''otro''');
select pg_temp.no_puede('select pg_temp.anunciarse(''perdido'')');
select pg_temp.no_puede('select pg_temp.anunciarse(''con-otro-nombre'')');
select pg_temp.no_puede('update public.devices set status = ''active'', revoked_at = null');
select pg_temp.no_puede('select count(*) from storage.objects');

-- Con la sesión ya cerrada, el teléfono puede enterarse de por qué.
reset role;
select set_config('qfaith.todos', (select array_agg(id)::text from public.devices), false);
select set_config('request.jwt.claims', '{"role":"anon"}', false);
set role anon;
select set_config('qfaith.retirados', (
  select array_agg(id)::text
    from public.fn_dispositivos_retirados(current_setting('qfaith.todos')::uuid[]) id), false);
reset role;
do $$
begin
  if (select array_agg(device_public_id) from public.devices
       where id = any (current_setting('qfaith.retirados')::uuid[]))
     is distinct from array['perdido'] then
    raise exception 'El teléfono retirado no se entera, o se entera otro';
  end if;
end $$;
set role authenticated;

-- ── Los demás siguen igual ───────────────────────────────────────────────

select pg_temp.soy(1, 1);
select pg_temp.escribir();
do $$
begin
  if (select count(*) from public.journal_entries) <> 3
     or (select count(*) from storage.objects) <> 1 then
    raise exception 'Retirar un dispositivo ha afectado a los demás';
  end if;
end $$;
select pg_temp.soy(2, 4);
select pg_temp.escribir();

-- ── Quien vuelve a entrar en él con la contraseña ────────────────────────

select pg_temp.soy(1, 3);
do $$
declare
  v_fila public.devices;
begin
  -- Se le dice que ese está retirado, y se le deja estrenar otro.
  v_fila := pg_temp.anunciarse('perdido');
  if v_fila.status is distinct from 'revoked'
     or v_fila.session_id is distinct from '52000000-0000-4000-8000-000000000002'::uuid then
    raise exception 'FALLO GRAVE: un dispositivo retirado se ha vuelto a activar solo';
  end if;
  v_fila := pg_temp.anunciarse('el-mismo-otra-vez');
  if v_fila.status is distinct from 'active' then
    raise exception 'No se puede volver a entrar en un teléfono recuperado';
  end if;
  if (select count(*) from public.journal_entries) <> 3 then
    raise exception 'Al volver a entrar no ve lo suyo';
  end if;
end $$;

-- Ni siquiera su dueña lo reactiva: tendría que haber sesión, y ya no la hay.
update public.devices set status = 'active', revoked_at = null where device_public_id = 'perdido';
do $$
begin
  if (select status from public.devices where device_public_id = 'perdido') <> 'revoked' then
    raise exception 'Se ha reactivado un dispositivo retirado';
  end if;
end $$;

reset role;
select set_config('request.jwt.claims', '', false);
delete from storage.objects where name = 'f1a00000-0000-4000-8000-000000000001/foto';
delete from auth.users where id in
  ('f1a00000-0000-4000-8000-000000000001', 'f2a00000-0000-4000-8000-000000000002');
