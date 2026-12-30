-- Los eventos: qué queda al salir de la iglesia, y que no entre más gente de la que cabe.
--
-- Que dos personas a la vez no se cuelen se prueba con dos sesiones, que aquí no caben:
-- lo que sí se mira es que el evento queda bloqueado mientras se cuenta.

\set ON_ERROR_STOP on

reset role;

insert into auth.users (id, email)
  select ('22000000-0000-4000-8000-00000000000' || n)::uuid, 'persona-22-' || n || '@ejemplo.invalid'
    from generate_series(1, 5) n;

insert into public.churches (id, name, slug) values
  ('22000000-0000-4000-8000-0000000000a1', 'Iglesia veintidós', 'iglesia-veintidos'),
  ('22000000-0000-4000-8000-0000000000a2', 'La otra', 'la-otra-veintidos');
-- La uno la dirige. La cinco no es de la iglesia.
insert into public.church_memberships (church_id, user_id, role, membership_status) values
  ('22000000-0000-4000-8000-0000000000a1', '22000000-0000-4000-8000-000000000001', 'pastor', 'active'),
  ('22000000-0000-4000-8000-0000000000a1', '22000000-0000-4000-8000-000000000002', 'member', 'active'),
  ('22000000-0000-4000-8000-0000000000a1', '22000000-0000-4000-8000-000000000003', 'member', 'active'),
  ('22000000-0000-4000-8000-0000000000a1', '22000000-0000-4000-8000-000000000004', 'member', 'active'),
  ('22000000-0000-4000-8000-0000000000a2', '22000000-0000-4000-8000-000000000002', 'member', 'active');

insert into public.church_events (id, church_id, title, starts_at, ends_at, capacity, status) values
  ('22000000-0000-4000-8000-0000000000e1', '22000000-0000-4000-8000-0000000000a1',
   'Con dos plazas', now() + interval '7 days', null, 2, 'scheduled'),
  ('22000000-0000-4000-8000-0000000000e2', '22000000-0000-4000-8000-0000000000a1',
   'Sin aforo', now() + interval '7 days', null, null, 'scheduled'),
  ('22000000-0000-4000-8000-0000000000e3', '22000000-0000-4000-8000-0000000000a1',
   'El del mes pasado', now() - interval '30 days', null, 10, 'scheduled'),
  ('22000000-0000-4000-8000-0000000000e4', '22000000-0000-4000-8000-0000000000a1',
   'Retiro en marcha', now() - interval '1 day', now() + interval '1 day', 5, 'scheduled'),
  ('22000000-0000-4000-8000-0000000000e5', '22000000-0000-4000-8000-0000000000a2',
   'El de la otra', now() + interval '7 days', null, null, 'scheduled');

create or replace function pg_temp.soy(p_quien int) returns void language sql as $$
  select set_config('request.jwt.claim.sub',
    '22000000-0000-4000-8000-00000000000' || p_quien, false);
$$;
create or replace function pg_temp.evento(p_cual int) returns uuid language sql as $$
  select ('22000000-0000-4000-8000-0000000000e' || p_cual)::uuid;
$$;
create or replace function pg_temp.debe(p_que text, p_bien boolean) returns void
language plpgsql as $$
begin
  if p_bien is not true then
    raise exception 'No se cumple: %', p_que;
  end if;
end $$;
/** Como lo pide la aplicación: apuntarse dos veces no crea dos plazas. */
create or replace function pg_temp.voy(p_cual int) returns void language sql as $$
  insert into public.event_registrations (event_id, user_id, status)
    values (pg_temp.evento(p_cual), auth.uid(), 'registered')
    on conflict (event_id, user_id) do update set status = excluded.status;
$$;
create or replace function pg_temp.no_voy(p_cual int) returns void language sql as $$
  update public.event_registrations set status = 'cancelled'
   where event_id = pg_temp.evento(p_cual) and user_id = auth.uid();
$$;
create or replace function pg_temp.no_cabe(p_que text, p_cual int) returns void
language plpgsql as $$
begin
  begin
    perform pg_temp.voy(p_cual);
  exception
    when sqlstate 'PT409' then return;
  end;
  raise exception 'FALLO GRAVE: %', p_que;
end $$;
create or replace function pg_temp.quedan(p_cual int) returns int language sql as $$
  select libres from public.plazas_libres('22000000-0000-4000-8000-0000000000a1')
   where event_id = pg_temp.evento(p_cual);
$$;

set role authenticated;

-- ── El aforo ─────────────────────────────────────────────────────────────

select pg_temp.soy(2);
select pg_temp.debe('se dicen las que quedan', pg_temp.quedan(1) = 2);
select pg_temp.voy(1);
select pg_temp.voy(1);
select pg_temp.debe('apuntarse dos veces ocupa una', pg_temp.quedan(1) = 1);
select pg_temp.debe('de lo que no tiene aforo, y de lo que ya pasó, no se dice nada',
  pg_temp.quedan(2) is null and pg_temp.quedan(3) is null);

select pg_temp.soy(3);
select pg_temp.voy(1);
select pg_temp.debe('se sabe que está lleno', pg_temp.quedan(1) = 0);
select pg_temp.debe('y no quién va', (select count(*) = 1 from public.event_registrations));

select pg_temp.soy(4);
select pg_temp.no_cabe('entró una persona más de las que caben', 1);
select pg_temp.debe('quien no cabe no queda a medias',
  not exists (select 1 from public.event_registrations where user_id = auth.uid()));
select pg_temp.voy(2);

-- Se libera una, y entra otra persona. Quien la dejó ya no puede volver.
select pg_temp.soy(3);
select pg_temp.no_voy(1);
select pg_temp.soy(4);
select pg_temp.voy(1);
select pg_temp.soy(3);
select pg_temp.no_cabe('volver a apuntarse se saltó el aforo', 1);

-- Rebajar el aforo no echa a nadie: repetir que se va sigue valiendo.
select pg_temp.soy(1);
update public.church_events set capacity = 1 where id = pg_temp.evento(1);
select pg_temp.soy(2);
select pg_temp.voy(1);
select pg_temp.debe('nunca quedan menos de cero', pg_temp.quedan(1) = 0);
select pg_temp.soy(1);
update public.event_registrations set status = 'attended'
 where event_id = pg_temp.evento(1) and user_id = '22000000-0000-4000-8000-000000000002';
select pg_temp.no_cabe('quien ya ha llegado dejó de ocupar su plaza', 1);

-- A quien no es de la iglesia no se le dice ni si queda sitio.
select pg_temp.soy(5);
select pg_temp.debe('quien no es de la iglesia no sabe cuántas quedan',
  not exists (select 1 from public.plazas_libres('22000000-0000-4000-8000-0000000000a1')));
do $$
begin
  begin
    perform pg_temp.voy(1);
  exception
    when insufficient_privilege then return;
  end;
  raise exception 'FALLO GRAVE: alguien de fuera se apuntó a un evento';
end $$;

-- ── Al salir ─────────────────────────────────────────────────────────────

select pg_temp.soy(2);
select pg_temp.voy(2), pg_temp.voy(3), pg_temp.voy(4), pg_temp.voy(5);
update public.church_memberships set membership_status = 'left'
 where user_id = auth.uid() and church_id = '22000000-0000-4000-8000-0000000000a1';

create or replace function pg_temp.como_quedo() returns text language sql as $$
  select string_agg(right(event_id::text, 2) || ':' || status, ' ' order by event_id)
    from public.event_registrations where user_id = auth.uid();
$$;
select pg_temp.debe('se anula lo que queda por delante, y solo lo de esa iglesia',
  pg_temp.como_quedo() = 'e1:attended e2:cancelled e3:registered e4:cancelled e5:registered');
select pg_temp.soy(4);
select pg_temp.debe('los demás siguen apuntados',
  pg_temp.como_quedo() = 'e1:registered e2:registered');
select pg_temp.soy(1);
select pg_temp.debe('quien la dirige ya no la ve entre los que van',
  not exists (select 1 from public.event_registrations
    where user_id = '22000000-0000-4000-8000-000000000002' and event_id = pg_temp.evento(2)
      and status = 'registered'));

reset role;

-- Que la quiten es lo mismo que irse.
update public.church_memberships set membership_status = 'inactive'
 where user_id = '22000000-0000-4000-8000-000000000004';
select pg_temp.debe('a quien se da de baja también se le anulan',
  not exists (select 1 from public.event_registrations
    where user_id = '22000000-0000-4000-8000-000000000004' and status = 'registered'));

-- ── Permisos y borrado ───────────────────────────────────────────────────

select pg_temp.debe('sin sesión no se pregunta por las plazas',
  not has_function_privilege('anon', 'public.plazas_libres(uuid)', 'execute'));
select pg_temp.debe('nadie llama a mano a la que comprueba',
  not has_function_privilege('authenticated', 'public.fn_comprobar_aforo()', 'execute'));

-- Borrar la cuenta con cosas por delante no puede tropezar con los disparadores.
delete from auth.users where email like 'persona-22-%';
select pg_temp.debe('con la cuenta se van sus inscripciones',
  not exists (select 1 from public.event_registrations r
    join public.church_events e on e.id = r.event_id
   where e.church_id = '22000000-0000-4000-8000-0000000000a1'));
delete from public.churches where slug in ('iglesia-veintidos', 'la-otra-veintidos');
