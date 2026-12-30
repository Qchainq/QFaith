-- Lo que faltaba por cerrar al organizar la iglesia (0042).
--
-- Qué se ve de una iglesia sin estar dentro, cuánto se puede poner en ella, y que lo que ya
-- pasó se quede donde estuvo. La tabla de quién puede qué está en la 28.

\set ON_ERROR_STOP on

reset role;
select set_config('request.jwt.claims', '', false);

-- ── La gente ─────────────────────────────────────────────────────────────
--
-- 1 administra · 2 líder · 3 miembro · 4 espera · 5 le dijeron que no · 6 no es de aquí,
-- y es líder en otra iglesia. Datos ficticios (invariante 15).

create function pg_temp.id(p_clase int, p_cual int) returns uuid language sql immutable as $$
  select format('42000000-0000-4000-8000-%s%s',
    lpad(p_clase::text, 6, '0'), lpad(p_cual::text, 6, '0'))::uuid;
$$;
create function pg_temp.soy(p_quien int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', pg_temp.id(0, p_quien)::text, false);
$$;
create function pg_temp.debe(p_que text, p_bien boolean) returns void language plpgsql as $$
begin
  if p_bien is not true then
    raise exception 'No se cumple: %', p_que;
  end if;
end $$;
create function pg_temp.da(p_codigo text, p_que text, p_sql text) returns void language plpgsql as $$
declare
  v_dio text := 'sí';
begin
  begin
    execute p_sql;
  exception
    when others then v_dio := sqlstate;
  end;
  if v_dio <> p_codigo then
    raise exception 'FALLO: % (esperaba %, y dio %)', p_que, p_codigo, v_dio;
  end if;
end $$;

insert into auth.users (id, email)
  select pg_temp.id(0, n), 'persona-42-' || n || '@ejemplo.invalid' from generate_series(1, 6) n;
insert into public.churches (id, name, slug, city, timezone, address, contact_email, website_url) values
  (pg_temp.id(1, 1), 'La de la casa', 'la-de-la-casa', 'Quito', 'UTC', 'Calle Olmo, 7', 'casa@ejemplo.invalid', 'https://ejemplo.invalid'),
  (pg_temp.id(1, 2), 'La vecina', 'la-vecina-42', null, 'UTC', null, null, null);
insert into public.church_memberships (church_id, user_id, role, membership_status, display_name)
  select pg_temp.id(1, case when n = 6 then 2 else 1 end), pg_temp.id(0, n), rol::public.church_role, estado, 'Persona ' || n
    from (values (1, 'administrator', 'active'), (2, 'leader', 'active'), (3, 'member', 'active'),
                 (4, 'member', 'pending'), (5, 'member', 'inactive'), (6, 'leader', 'active')) quien (n, rol, estado);

-- ── Dónde está y cómo se le escribe, solo para quien está dentro ─────────

create function pg_temp.ficha() returns text language sql as $$
  select address || ' · ' || contact_email || ' · ' || website_url from public.ficha_de_iglesia(pg_temp.id(1, 1));
$$;

set role authenticated;
select pg_temp.soy(3);
select pg_temp.debe('quien está dentro lee la ficha entera',
  pg_temp.ficha() = 'Calle Olmo, 7 · casa@ejemplo.invalid · https://ejemplo.invalid');
select pg_temp.da('42501', 'se leyó por la tabla', format('select %I from public.churches', columna))
  from unnest(array['address', 'contact_email', 'website_url', 'retired_slugs']) columna;
select pg_temp.da('42501', 'se leyó la fila entera', 'select * from public.churches');

select pg_temp.soy(4);
select pg_temp.debe('quien espera sabe a cuál ha pedido entrar',
  (select name = 'La de la casa' and city = 'Quito' from public.churches));
select pg_temp.da('PT404', 'quien espera leyó dónde está', 'select pg_temp.ficha()');
select pg_temp.soy(5);
select pg_temp.da('PT404', 'a quien se le dijo que no leyó dónde está', 'select pg_temp.ficha()');
select pg_temp.soy(6);
select pg_temp.da('PT404', 'quien manda en otra leyó dónde está', 'select pg_temp.ficha()');
set role anon;
select pg_temp.da('42501', 'se leyó sin cuenta', 'select pg_temp.ficha()');

-- ── Lo que cabe ──────────────────────────────────────────────────────────

set role authenticated;
select pg_temp.soy(2);
create function pg_temp.semanas(p_n int, p_iglesia int default 1) returns void language sql as $$
  select public.crear_evento(gen_random_uuid(), pg_temp.id(1, p_iglesia), null, 'Reunión', null, null,
    now() + interval '1 day', null, null, false, p_n);
$$;
select pg_temp.semanas(26) from generate_series(1, 15);
select pg_temp.da('PT413', 'cupo más de lo que cabe en un día', 'select pg_temp.semanas(26)');
select pg_temp.debe('y no queda a medias', (select count(*) = 390 from public.church_events));
select pg_temp.semanas(10);
select pg_temp.soy(1);
select pg_temp.da('PT413', 'el tope se saltaba con otra persona', 'select pg_temp.semanas(1)');
select pg_temp.soy(6);
select pg_temp.semanas(1, 2);
select pg_temp.debe('en la de al lado se sigue poniendo', (select count(*) = 1 from public.church_events));
reset role;
update public.church_events set created_at = now() - interval '2 days';
set role authenticated;
select pg_temp.soy(2);
select pg_temp.semanas(26) from generate_series(1, 7);
select pg_temp.da('PT413', 'cupieron más de los que se pueden ver', 'select pg_temp.semanas(26)');
select public.cancelar_evento(id, true) from public.church_events where starts_at < now() + interval '2 days' limit 1;
select pg_temp.semanas(10);

select public.crear_grupo(gen_random_uuid(), pg_temp.id(1, 1), 'Grupo ' || n, 'grupo', null, null, null)
  from generate_series(1, 50) n;
select pg_temp.da('PT413', 'cupieron más grupos de los que caben en un día',
  $$select public.crear_grupo(gen_random_uuid(), pg_temp.id(1, 1), 'Otro', 'grupo', null, null, null)$$);

create function pg_temp.sermon(p_fecha date default null, p_id uuid default gen_random_uuid()) returns void language sql as $$
  select public.guardar_sermon(p_id, pg_temp.id(1, 1), 'Domingo', null, p_fecha, null, null, null, null, true);
$$;
select pg_temp.sermon(null, pg_temp.id(6, 1));
select pg_temp.sermon() from generate_series(1, 99);
select pg_temp.da('PT413', 'cupieron más sermones de los que caben en un día', 'select pg_temp.sermon()');
-- Corregir el que ya está no es poner otro.
select pg_temp.sermon('2026-12-27', pg_temp.id(6, 1));

-- ── Un sermón es de un día posible ───────────────────────────────────────

select pg_temp.da('23514', 'valió una fecha que no acaba', $$select pg_temp.sermon('infinity', pg_temp.id(6, 1))$$);
select pg_temp.da('23514', 'valió el año 9999', $$select pg_temp.sermon('9999-01-01', pg_temp.id(6, 1))$$);
reset role;
insert into public.sermons (owner_user_id, title, sermon_date) values (pg_temp.id(0, 3), 'El que alguien guarda para sí', null);

-- ── Lo que ya pasó se queda donde estuvo ─────────────────────────────────

select set_config('request.jwt.claim.sub', '', false);
insert into public.church_events (id, church_id, title, starts_at) values
  (pg_temp.id(5, 1), pg_temp.id(1, 1), 'El de hace un mes', now() - interval '30 days'),
  (pg_temp.id(5, 2), pg_temp.id(1, 1), 'El de hace un rato', now() - interval '3 hours');
insert into public.event_registrations (event_id, user_id) values (pg_temp.id(5, 1), pg_temp.id(0, 3));
create function pg_temp.mover(p_cual int, p_titulo text, p_a timestamptz) returns void language sql security definer as $$
  select public.cambiar_evento(id, false, p_titulo, description, location, coalesce(p_a, starts_at), ends_at, capacity, registration_required)
    from public.church_events where id = pg_temp.id(5, p_cual);
$$;
set role authenticated;
select pg_temp.soy(1);
select pg_temp.debe('pasada la semana no se ve quién no fue',
  not exists (select 1 from public.quien_viene(pg_temp.id(5, 1))));
select pg_temp.da('PT410', 'moverlo a hoy lo volvía a enseñar', $$select pg_temp.mover(1, 'El de hace un mes', now())$$);
select pg_temp.mover(1, 'El de noviembre', null);
select pg_temp.mover(2, 'El de hace un rato', now() - interval '2 hours');
select pg_temp.debe('su nombre se corrige, y la hora del que acaba de terminar también',
  (select title = 'El de noviembre' from public.church_events where id = pg_temp.id(5, 1))
  and (select starts_at > now() - interval '150 minutes' from public.church_events where id = pg_temp.id(5, 2)));

-- ── Fuera ────────────────────────────────────────────────────────────────

reset role;
select set_config('request.jwt.claim.sub', '', false);
delete from auth.users where email like 'persona-42-%';
delete from public.churches where id in (pg_temp.id(1, 1), pg_temp.id(1, 2));

select 'La iglesia, a prueba: verificado' as resultado;
