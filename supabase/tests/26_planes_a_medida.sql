-- Planes de lectura a medida, y el aviso de los del catálogo.
--
-- Lo que se mira: que a medida solo se vea que lo es, que no quepa uno que no diga qué se
-- lee, que lo suyo siga siendo de cada cual, y que las aplicaciones de antes sigan yendo.

\set ON_ERROR_STOP on

reset role;

insert into auth.users (id, email) values
  ('26000000-0000-4000-8000-000000000001', 'ana-26@ejemplo.invalid'),
  ('26000000-0000-4000-8000-000000000002', 'bruno-26@ejemplo.invalid');

create or replace function pg_temp.soy(p_quien int) returns void language sql as $$
  select set_config('request.jwt.claim.sub',
    '26000000-0000-4000-8000-00000000000' || p_quien, false);
$$;
create or replace function pg_temp.debe(p_que text, p_bien boolean) returns void
language plpgsql as $$
begin
  if p_bien is not true then
    raise exception 'No se cumple: %', p_que;
  end if;
end $$;
create or replace function pg_temp.no_cabe(p_que text, p_sql text) returns void
language plpgsql as $$
begin
  begin
    execute p_sql;
  exception
    when check_violation then return;
  end;
  raise exception 'FALLO: %', p_que;
end $$;
create or replace function pg_temp.no_puede(p_que text, p_sql text) returns void
language plpgsql as $$
begin
  begin
    execute p_sql;
  exception
    when insufficient_privilege then return;
  end;
  raise exception 'FALLO GRAVE: %', p_que;
end $$;
create or replace function pg_temp.plan(p_n int) returns uuid language sql as $$
  select ('26000000-0000-4000-8000-0000000001' || lpad(p_n::text, 2, '0'))::uuid;
$$;

insert into public.reading_plans (id, creator_type, title, language_code, duration_days, is_published)
values ('26000000-0000-4000-8000-000000000201', 'qfaith', 'Plan de la prueba 26', 'es', 7, true);

-- ── En claro, lo de siempre ──────────────────────────────────────────────

-- Si algún día se añade una columna, que sea a propósito: aquí no puede haber ni el nombre
-- del plan, ni qué se lee, ni a qué hora.
select pg_temp.debe('de una inscripción solo se ve por dónde va',
  (select array_agg(attname::text order by attname::text)
        = array['completed_at', 'content_hash', 'created_at', 'current_day', 'deleted_at',
                'encrypted_payload', 'encryption_version', 'id', 'key_id',
                'last_modified_device_id', 'nonce', 'plan_id', 'started_at', 'status',
                'sync_revision', 'updated_at', 'user_id', 'version']
     from pg_attribute
    where attrelid = 'public.user_reading_plans'::regclass and attnum > 0 and not attisdropped));

-- ── Uno a medida ─────────────────────────────────────────────────────────

set role authenticated;
select pg_temp.soy(1);

insert into public.user_reading_plans (id, user_id, encrypted_payload, key_id, nonce, content_hash)
values (pg_temp.plan(1), auth.uid(), 'sobre-1', gen_random_uuid(), 'n1', 'h1'),
       -- Y otro a la vez: el índice de «uno vivo por plan» es para los del catálogo.
       (pg_temp.plan(2), auth.uid(), 'sobre-2', gen_random_uuid(), 'n2', 'h2');
select pg_temp.debe('caben dos a medida en marcha',
  (select count(*) = 2 from public.user_reading_plans where status = 'active' and plan_id is null));

select pg_temp.no_cabe('cabe uno a medida que no dice qué se lee',
  $$ insert into public.user_reading_plans (user_id) values (auth.uid()) $$);
select pg_temp.no_cabe('se le puede quitar a uno a medida lo que se lee',
  $$ update public.user_reading_plans set encrypted_payload = null where id = pg_temp.plan(1) $$);
select pg_temp.no_cabe('cabe un sobre sin nonce, que nadie podría abrir',
  $$ insert into public.user_reading_plans (user_id, encrypted_payload, key_id)
     values (auth.uid(), 'x', gen_random_uuid()) $$);
select pg_temp.no_cabe('cabe un sobre con el nonce en blanco',
  $$ insert into public.user_reading_plans (user_id, encrypted_payload, key_id, nonce)
     values (auth.uid(), 'x', gen_random_uuid(), '') $$);
select pg_temp.no_cabe('cabe un sobre sin su clave',
  $$ insert into public.user_reading_plans (user_id, encrypted_payload, nonce)
     values (auth.uid(), 'x', 'n') $$);

-- Se lee como cualquiera: sus días cuelgan de él y avanza igual.
insert into public.reading_progress
  (user_id, user_plan_id, day_number, completed_at, encrypted_payload, key_id, nonce)
values (auth.uid(), pg_temp.plan(1), 1, now(), 'reflexion', gen_random_uuid(), 'n');
update public.user_reading_plans set current_day = 2 where id = pg_temp.plan(1);
select pg_temp.debe('avanza, y la versión y la bitácora con él',
  (select p.current_day = 2 and p.version = 2 and p.encrypted_payload = 'sobre-1'
     and exists (select 1 from public.sync_change_log c
                  where c.entity_id = p.id and c.revision = p.sync_revision)
     from public.user_reading_plans p where p.id = pg_temp.plan(1)));

-- ── Los del catálogo ─────────────────────────────────────────────────────

-- Como lo manda una aplicación de antes: sin nombrar ninguna de las columnas nuevas.
insert into public.user_reading_plans (id, user_id, plan_id, current_day, status, started_at)
values (pg_temp.plan(3), auth.uid(), '26000000-0000-4000-8000-000000000201', 1, 'active', current_date);
update public.user_reading_plans
   set encrypted_payload = 'aviso', key_id = gen_random_uuid(), nonce = 'n3', content_hash = 'h3'
 where id = pg_temp.plan(3);
update public.user_reading_plans set current_day = 2, status = 'active', completed_at = null
 where id = pg_temp.plan(3);
select pg_temp.debe('avanzar desde una aplicación de antes no quita el aviso',
  (select current_day = 2 and encrypted_payload = 'aviso'
     from public.user_reading_plans where id = pg_temp.plan(3)));

do $$
begin
  insert into public.user_reading_plans (user_id, plan_id)
    values (auth.uid(), '26000000-0000-4000-8000-000000000201');
  raise exception 'FALLO: cabe dos veces en marcha el mismo plan del catálogo';
exception
  when unique_violation then null;
end $$;

-- ── De nadie más ─────────────────────────────────────────────────────────

select pg_temp.soy(2);
select pg_temp.debe('otra persona no ve ninguno',
  (select count(*) = 0 from public.user_reading_plans)
  and (select count(*) = 0 from public.reading_progress));
select pg_temp.no_puede('se puede hacer un plan a medida a otra persona',
  $$ insert into public.user_reading_plans (user_id, encrypted_payload, key_id, nonce)
     values ('26000000-0000-4000-8000-000000000001', 'x', gen_random_uuid(), 'n') $$);
do $$
declare v_filas int;
begin
  update public.user_reading_plans set encrypted_payload = 'cambiado';
  get diagnostics v_filas = row_count;
  perform pg_temp.debe('nadie cambia el plan de otra persona', v_filas = 0);
end $$;

-- ── A la papelera, y al cumplir su plazo ─────────────────────────────────

select pg_temp.soy(1);
select pg_temp.no_puede('se puede borrar uno sin pasar por la papelera',
  $$ delete from public.user_reading_plans $$);
update public.user_reading_plans set deleted_at = now() where id = pg_temp.plan(1);

reset role;
-- Como si hubieran pasado treinta días.
alter table public.user_reading_plans disable trigger user_reading_plans_papelera;
update public.user_reading_plans set deleted_at = now() - interval '31 days'
 where id = pg_temp.plan(1);
alter table public.user_reading_plans enable trigger user_reading_plans_papelera;
select public.fn_purgar_papelera();
select pg_temp.debe('al purgarse se va con sus días, y queda dicho',
  not exists (select 1 from public.user_reading_plans where id = pg_temp.plan(1))
  and not exists (select 1 from public.reading_progress where user_plan_id = pg_temp.plan(1))
  and exists (select 1 from public.purged_records where entity_id = pg_temp.plan(1)));
select pg_temp.debe('los demás siguen',
  (select count(*) = 2 from public.user_reading_plans
    where user_id = '26000000-0000-4000-8000-000000000001'));

-- Retirar un plan del catálogo sigue sin poder llevarse lo de nadie.
do $$
begin
  delete from public.reading_plans where id = '26000000-0000-4000-8000-000000000201';
  raise exception 'FALLO: se borró un plan que alguien está leyendo';
exception
  when foreign_key_violation then null;
end $$;

-- Con la cuenta se va todo.
delete from auth.users where id = '26000000-0000-4000-8000-000000000001';
select pg_temp.debe('al borrar la cuenta no queda ningún plan suyo',
  not exists (select 1 from public.user_reading_plans
               where user_id = '26000000-0000-4000-8000-000000000001'));

delete from auth.users where id = '26000000-0000-4000-8000-000000000002';
delete from public.reading_plans where id = '26000000-0000-4000-8000-000000000201';
select set_config('request.jwt.claim.sub', '', false);

select 'planes a medida verificados' as resultado;
