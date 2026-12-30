-- Avisar de una respuesta del Acompañante.
--
-- Se avisa y ya está: ni se lee, ni se cambia, ni se puede hacer en nombre de otra
-- persona. Y en lo que queda no hay sitio para el texto.

\set ON_ERROR_STOP on

reset role;

insert into auth.users (id, email) values
  ('25000000-0000-4000-8000-000000000001', 'ana-25@ejemplo.invalid'),
  ('25000000-0000-4000-8000-000000000002', 'bruno-25@ejemplo.invalid');

create or replace function pg_temp.soy(p_quien int) returns void language sql as $$
  select set_config('request.jwt.claim.sub',
    '25000000-0000-4000-8000-00000000000' || p_quien, false);
$$;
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
create or replace function pg_temp.debe(p_que text, p_bien boolean) returns void
language plpgsql as $$
begin
  if p_bien is not true then
    raise exception 'No se cumple: %', p_que;
  end if;
end $$;
create or replace function pg_temp.no_vale(p_que text, p_sql text) returns void
language plpgsql as $$
begin
  begin
    execute p_sql;
  exception
    when check_violation or not_null_violation then return;
  end;
  raise exception 'FALLO: %', p_que;
end $$;
create or replace function pg_temp.aviso(p_n int) returns uuid language sql as $$
  select ('25000000-0000-4000-8000-0000000001' || lpad(p_n::text, 2, '0'))::uuid;
$$;
/** `true` si cabe en el tope de hoy. */
create or replace function pg_temp.cabe(p_n int) returns boolean
language plpgsql as $$
begin
  perform public.avisar_de_una_respuesta(pg_temp.aviso(p_n), 'other', 3);
  return true;
exception
  when sqlstate 'PT429' then return false;
end $$;

-- No hay dónde guardar el texto. Si algún día se añade una columna, que sea a propósito.
select pg_temp.debe('en un aviso solo hay motivo, versión y fechas',
  (select array_agg(attname::text order by attname::text)
        = array['created_at', 'id', 'prompt_version', 'reason', 'reviewed_at', 'user_id']
     from pg_attribute
    where attrelid = 'public.ai_response_reports'::regclass and attnum > 0 and not attisdropped));
select pg_temp.debe('la RLS vale también para quien es dueño de la tabla',
  (select relrowsecurity and relforcerowsecurity from pg_class
    where oid = 'public.ai_response_reports'::regclass));

-- ── Avisar ───────────────────────────────────────────────────────────────

set role authenticated;
select pg_temp.soy(1);
select public.avisar_de_una_respuesta(pg_temp.aviso(1), 'offensive', 3);
-- Se cortó la red al volver, y se pulsa otra vez con otro motivo.
select public.avisar_de_una_respuesta(pg_temp.aviso(1), 'speaks_for_god', 3);
select public.avisar_de_una_respuesta(pg_temp.aviso(2), 'false');

select pg_temp.no_vale('se aceptó un motivo que no existe',
  $$select public.avisar_de_una_respuesta(gen_random_uuid(), 'porque sí', 3)$$);
select pg_temp.no_vale('se aceptó un aviso sin motivo',
  $$select public.avisar_de_una_respuesta(gen_random_uuid(), null, 3)$$);
select pg_temp.no_vale('se aceptó una versión imposible',
  $$select public.avisar_de_una_respuesta(gen_random_uuid(), 'other', 0)$$);

select pg_temp.no_puede('alguien leyó los avisos', 'select 1 from public.ai_response_reports');
select pg_temp.no_puede('alguien escribió un aviso a mano',
  $$insert into public.ai_response_reports (id, user_id, reason) values
    (gen_random_uuid(), '25000000-0000-4000-8000-000000000002', 'other')$$);
select pg_temp.no_puede('alguien dio un aviso por revisado',
  'update public.ai_response_reports set reviewed_at = now()');
select pg_temp.no_puede('alguien borró un aviso', 'delete from public.ai_response_reports');

reset role;
select pg_temp.debe('queda uno por aviso, de quien avisa y con su motivo',
  (select array_agg(array[reason::text, coalesce(prompt_version::text, '-')] order by reason)
        = array[['false', '-'], ['speaks_for_god', '3']]
      and bool_and(user_id = '25000000-0000-4000-8000-000000000001' and reviewed_at is null)
     from public.ai_response_reports));

-- ── El tope del día ──────────────────────────────────────────────────────

set role authenticated;
select pg_temp.debe('caben veinte',
  (select bool_and(pg_temp.cabe(n)) from generate_series(3, 20) n));
select pg_temp.debe('y ni uno más', not pg_temp.cabe(21));
select pg_temp.debe('repetir uno que ya entró no es avisar otra vez', pg_temp.cabe(20));
select pg_temp.soy(2);
select pg_temp.debe('el tope de una persona no es el de otra', pg_temp.cabe(31));
do $$
begin
  perform public.avisar_de_una_respuesta(pg_temp.aviso(1), 'offensive', 3);
  raise exception 'FALLO GRAVE: una persona cambió el aviso de otra';
exception
  when unique_violation then null;
end $$;

reset role;
update public.ai_response_reports set created_at = created_at - interval '1 day'
 where user_id = '25000000-0000-4000-8000-000000000001';
set role authenticated;
select pg_temp.soy(1);
select pg_temp.debe('al día siguiente se puede volver a avisar', pg_temp.cabe(21));

-- ── Sin sesión, o con un teléfono retirado ───────────────────────────────

select set_config('request.jwt.claims', '{"session_id": "25000000-0000-4000-8000-0000000000f1"}', false);
insert into public.devices (user_id, device_public_id, platform, last_seen_at)
  values (auth.uid(), 'telefono-25', 'ios', now());
select pg_temp.debe('un teléfono autorizado avisa', pg_temp.cabe(22));
reset role;
update public.devices set status = 'revoked', revoked_at = now() where user_id = auth.uid();
set role authenticated;
do $$
begin
  perform pg_temp.cabe(23);
  raise exception 'FALLO GRAVE: un teléfono retirado pudo avisar';
exception
  when sqlstate 'PT401' then null;
end $$;
select set_config('request.jwt.claims', '', false);
select set_config('request.jwt.claim.sub', '', false);
select pg_temp.no_puede('se avisó sin que conste quién', 'select pg_temp.cabe(24)');

set role anon;
select pg_temp.no_puede('se avisó sin sesión',
  $$select public.avisar_de_una_respuesta(gen_random_uuid(), 'other', 3)$$);
select pg_temp.no_puede('se leyeron los avisos sin sesión',
  'select 1 from public.ai_response_reports');

-- ── Lo que queda después ─────────────────────────────────────────────────

reset role;
update public.ai_response_reports set created_at = now() - interval '3 years',
  reviewed_at = case reason when 'false' then now() - interval '2 years'
                            when 'speaks_for_god' then now() - interval '2 months' end;
select public.fn_limpiar_comparticiones();
select pg_temp.debe('se borra lo revisado hace más de un año, y nada que no se haya mirado',
  (select count(*) = 22 and not bool_or(reason = 'false') and bool_or(reason = 'speaks_for_god')
     from public.ai_response_reports));

delete from auth.users where id::text like '25000000-%';
select pg_temp.debe('el aviso no se va con quien avisó, y ya no dice quién fue',
  (select count(*) = 22 and bool_and(user_id is null) from public.ai_response_reports));
delete from public.ai_response_reports;

select 'avisar de una respuesta verificado' as resultado;
