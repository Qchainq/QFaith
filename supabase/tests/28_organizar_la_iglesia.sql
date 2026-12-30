-- Organizar la iglesia desde la aplicación (0039).
--
-- Primero, la tabla de quién puede qué, casilla por casilla y con quien no debería poder nada:
-- quien espera a que le acepten, quien se fue, quien manda en otra iglesia y quien no es de
-- ninguna. Después, qué pasa cuando sí se puede.
--
-- Que dos personas se quiten el encargo a la vez se prueba con dos sesiones, que aquí no caben:
-- lo que sí se mira es que siempre quede alguien.

\set ON_ERROR_STOP on

reset role;
select set_config('request.jwt.claims', '', false);

-- ── La gente ─────────────────────────────────────────────────────────────
--
--  1 administra     2 pastor        3 líder           4 lleva un grupo   5 miembro, del grupo
--  6 espera         7 se fue        8 administra otra 9 no es de ninguna
-- 10 administra    11 pastor       12 líder          13 miembro, del otro grupo

/** Un identificador de cada clase. */
create function pg_temp.id(p_clase int, p_cual int) returns uuid language sql immutable as $$
  select format('28000000-0000-4000-8000-%s%s',
    lpad(p_clase::text, 6, '0'), lpad(p_cual::text, 6, '0'))::uuid;
$$;
create function pg_temp.persona(n int) returns uuid language sql immutable as 'select pg_temp.id(0, n)';
create function pg_temp.iglesia(n int) returns uuid language sql immutable as 'select pg_temp.id(1, n)';
create function pg_temp.membresia(n int) returns uuid language sql immutable as 'select pg_temp.id(2, n)';
create function pg_temp.grupo(n int) returns uuid language sql immutable as 'select pg_temp.id(3, n)';
create function pg_temp.del_grupo(n int) returns uuid language sql immutable as 'select pg_temp.id(4, n)';
create function pg_temp.evento(n int) returns uuid language sql immutable as 'select pg_temp.id(5, n)';
create function pg_temp.sermon(n int) returns uuid language sql immutable as 'select pg_temp.id(6, n)';

insert into auth.users (id, email)
  select pg_temp.persona(n), 'persona-28-' || n || '@ejemplo.invalid' from generate_series(1, 20) n;
insert into public.churches (id, name, slug, timezone) values
  (pg_temp.iglesia(1), 'Iglesia veintiocho', 'iglesia-veintiocho', 'Europe/Madrid'),
  (pg_temp.iglesia(2), 'La otra', 'la-otra-veintiocho', 'UTC');
insert into public.church_memberships
    (id, church_id, user_id, role, membership_status, display_name, joined_at)
  select pg_temp.membresia(n), pg_temp.iglesia(case when n = 8 then 2 else 1 end),
         pg_temp.persona(n), rol::public.church_role, estado,
         case when estado <> 'left' then 'Persona ' || n end, now() - make_interval(days => 100 - n)
    from (values (1, 'administrator', 'active'), (2, 'pastor', 'active'), (3, 'leader', 'active'),
                 (4, 'member', 'active'), (5, 'member', 'active'), (6, 'member', 'pending'),
                 (7, 'member', 'left'), (8, 'administrator', 'active'),
                 (10, 'administrator', 'active'), (11, 'pastor', 'active'),
                 (12, 'leader', 'active'), (13, 'member', 'active')) quien (n, rol, estado);
insert into public.church_groups (id, church_id, name, group_type, leader_user_id) values
  (pg_temp.grupo(1), pg_temp.iglesia(1), 'El suyo', 'grupo', pg_temp.persona(4)),
  (pg_temp.grupo(2), pg_temp.iglesia(1), 'El de otra persona', 'grupo', null),
  (pg_temp.grupo(3), pg_temp.iglesia(2), 'De la otra iglesia', 'grupo', null);
insert into public.group_memberships (id, group_id, user_id, role, status) values
  (pg_temp.del_grupo(4), pg_temp.grupo(1), pg_temp.persona(4), 'leader', 'active'),
  (pg_temp.del_grupo(5), pg_temp.grupo(1), pg_temp.persona(5), 'member', 'active'),
  (pg_temp.del_grupo(13), pg_temp.grupo(2), pg_temp.persona(13), 'member', 'active'),
  (pg_temp.del_grupo(14), pg_temp.grupo(1), pg_temp.persona(13), 'member', 'pending'),
  (pg_temp.del_grupo(15), pg_temp.grupo(2), pg_temp.persona(5), 'member', 'pending');
insert into public.church_events (id, church_id, group_id, title, starts_at, status) values
  (pg_temp.evento(1), pg_temp.iglesia(1), null, 'De todos', now() + interval '2 days', 'scheduled'),
  (pg_temp.evento(2), pg_temp.iglesia(1), pg_temp.grupo(1), 'De su grupo', now() + interval '2 days', 'scheduled'),
  (pg_temp.evento(3), pg_temp.iglesia(1), pg_temp.grupo(2), 'Del otro grupo', now() + interval '2 days', 'scheduled');
insert into public.event_registrations (event_id, user_id)
  select pg_temp.evento(n), pg_temp.persona(5) from generate_series(1, 3) n;
insert into public.sermons (id, church_id, title, publication_status) values
  (pg_temp.sermon(1), pg_temp.iglesia(1), 'El del domingo', 'published');
-- Uno que alguien guarda para sí. No es de ninguna iglesia.
insert into public.sermons (id, owner_user_id, title, publication_status) values
  (pg_temp.sermon(2), pg_temp.persona(5), 'Para mí', 'draft');

create function pg_temp.soy(p_quien int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', pg_temp.persona(p_quien)::text, false);
$$;
create function pg_temp.debe(p_que text, p_bien boolean) returns void language plpgsql as $$
begin
  if p_bien is not true then
    raise exception 'No se cumple: %', p_que;
  end if;
end $$;

/** Qué contesta el servidor, sin que quede hecho: `sí`, o el código con que lo niega. */
create function pg_temp.contesta(p_sql text) returns text language plpgsql as $$
begin
  execute p_sql;
  raise exception using errcode = 'ZZ001', message = 'deshacer';
exception
  when sqlstate 'ZZ001' then return 'sí';
  when others then return sqlstate;
end $$;
create function pg_temp.da(p_codigo text, p_que text, p_sql text) returns void language plpgsql as $$
declare
  v_dio text := pg_temp.contesta(p_sql);
begin
  if v_dio <> p_codigo then
    raise exception 'FALLO: % (esperaba %, y dio %)', p_que, p_codigo, v_dio;
  end if;
end $$;

/** Contestar a quien pide entrar va por la tabla. Que no cambie ninguna fila es un no. */
create function pg_temp.acepta(p_tabla text, p_columna text, p_cual uuid) returns void
language plpgsql as $$
declare
  v_cuantas int;
begin
  execute format('update public.%I set %I = ''active'' where id = %L and %I = ''pending''',
                 p_tabla, p_columna, p_cual, p_columna);
  get diagnostics v_cuantas = row_count;
  if v_cuantas = 0 then
    raise insufficient_privilege;
  end if;
end $$;

-- ── La tabla, casilla por casilla ────────────────────────────────────────

create temporary table casillas (que text, orden text, esperado text[]);
insert into casillas values
  -- administra, pastor, líder, lleva grupo, miembro | espera, se fue, de otra, de ninguna
  ('ver los nombres de los miembros',
   $$select pg_temp.debe('', (select count(*) = 9 from public.church_memberships where church_id = pg_temp.iglesia(1) and membership_status = 'active'))$$,
   '{sí,sí,sí,sí,sí,P0001,P0001,P0001,P0001}'),
  ('cambiar los datos',
   $$select public.cambiar_iglesia(pg_temp.iglesia(1), 'Otro nombre', null, null, null, null, null, null, null)$$,
   '{sí,sí,42501,42501,42501,PT404,PT404,PT404,PT404}'),
  ('cambiar el código',
   $$select public.cambiar_codigo(pg_temp.iglesia(1), 'un-codigo-nuevo')$$,
   '{sí,sí,42501,42501,42501,PT404,PT404,PT404,PT404}'),
  ('nombrar mentor a un miembro', $$select public.dar_encargo(pg_temp.membresia(13), 'mentor')$$,
   '{sí,sí,42501,42501,42501,PT404,PT404,PT404,PT404}'),
  ('nombrar líder a un miembro', $$select public.dar_encargo(pg_temp.membresia(13), 'leader')$$,
   '{sí,sí,42501,42501,42501,PT404,PT404,PT404,PT404}'),
  ('nombrar pastor a un miembro', $$select public.dar_encargo(pg_temp.membresia(13), 'pastor')$$,
   '{sí,42501,42501,42501,42501,PT404,PT404,PT404,PT404}'),
  ('nombrar a quien administra', $$select public.dar_encargo(pg_temp.membresia(13), 'administrator')$$,
   '{sí,42501,42501,42501,42501,PT404,PT404,PT404,PT404}'),
  ('quitar a otro líder', $$select public.dar_encargo(pg_temp.membresia(12), 'member')$$,
   '{sí,sí,42501,42501,42501,PT404,PT404,PT404,PT404}'),
  ('quitar a otro pastor', $$select public.dar_encargo(pg_temp.membresia(11), 'member')$$,
   '{sí,42501,42501,42501,42501,PT404,PT404,PT404,PT404}'),
  ('rebajar a otro pastor a líder', $$select public.dar_encargo(pg_temp.membresia(11), 'leader')$$,
   '{sí,42501,42501,42501,42501,PT404,PT404,PT404,PT404}'),
  ('quitar a quien también administra', $$select public.dar_encargo(pg_temp.membresia(10), 'member')$$,
   '{sí,42501,42501,42501,42501,PT404,PT404,PT404,PT404}'),
  ('sacar a un miembro', $$select public.sacar_de_la_iglesia(pg_temp.membresia(13))$$,
   '{sí,sí,42501,42501,42501,PT404,PT404,PT404,PT404}'),
  ('sacar a un líder', $$select public.sacar_de_la_iglesia(pg_temp.membresia(12))$$,
   '{sí,sí,42501,42501,42501,PT404,PT404,PT404,PT404}'),
  ('sacar a un pastor', $$select public.sacar_de_la_iglesia(pg_temp.membresia(11))$$,
   '{sí,42501,42501,42501,42501,PT404,PT404,PT404,PT404}'),
  ('sacar a quien administra', $$select public.sacar_de_la_iglesia(pg_temp.membresia(10))$$,
   '{42501,42501,42501,42501,42501,PT404,PT404,PT404,PT404}'),
  ('aceptar a quien pide entrar',
   $$select pg_temp.acepta('church_memberships', 'membership_status', pg_temp.membresia(6))$$,
   '{sí,sí,sí,42501,42501,42501,42501,42501,42501}'),
  ('crear un grupo',
   $$select public.crear_grupo(pg_temp.grupo(9), pg_temp.iglesia(1), 'Nuevo', 'grupo', null, null, null)$$,
   '{sí,sí,sí,42501,42501,PT404,PT404,PT404,PT404}'),
  ('cerrar su grupo', $$select public.cerrar_grupo(pg_temp.grupo(1))$$,
   '{sí,sí,sí,42501,42501,PT404,PT404,PT404,PT404}'),
  ('poner quién lo lleva', $$select public.poner_quien_lo_lleva(pg_temp.grupo(1), pg_temp.persona(13))$$,
   '{sí,sí,sí,42501,42501,PT404,PT404,PT404,PT404}'),
  ('cambiarle el nombre a un grupo',
   $$select public.cambiar_grupo(pg_temp.grupo(1), 'Otro', 'grupo', null, null)$$,
   '{sí,sí,sí,42501,42501,PT404,PT404,PT404,PT404}'),
  ('cambiarle el tipo a un grupo',
   $$select public.cambiar_grupo(pg_temp.grupo(1), 'El suyo', 'escuela', null, null)$$,
   '{sí,sí,sí,42501,42501,PT404,PT404,PT404,PT404}'),
  ('descripción y horario de su grupo',
   $$select public.cambiar_grupo(pg_temp.grupo(1), 'El suyo', 'grupo', 'Cenamos juntos', '{"dias": [4], "hora": "20:30", "lugar": "Casa de Ana"}')$$,
   '{sí,sí,sí,sí,42501,PT404,PT404,PT404,PT404}'),
  ('descripción y horario de otro grupo',
   $$select public.cambiar_grupo(pg_temp.grupo(2), 'El de otra persona', 'grupo', 'Hola', null)$$,
   '{sí,sí,sí,42501,42501,PT404,PT404,PT404,PT404}'),
  ('aceptar en su grupo',
   $$select pg_temp.acepta('group_memberships', 'status', pg_temp.del_grupo(14))$$,
   '{sí,sí,sí,sí,42501,42501,42501,42501,42501}'),
  ('aceptar en otro grupo',
   $$select pg_temp.acepta('group_memberships', 'status', pg_temp.del_grupo(15))$$,
   '{sí,sí,sí,42501,42501,42501,42501,42501,42501}'),
  ('sacar de su grupo', $$select public.sacar_del_grupo(pg_temp.del_grupo(5))$$,
   '{sí,sí,sí,sí,42501,PT404,PT404,PT404,PT404}'),
  ('sacar de otro grupo', $$select public.sacar_del_grupo(pg_temp.del_grupo(13))$$,
   '{sí,sí,sí,42501,42501,PT404,PT404,PT404,PT404}'),
  ('crear un evento de la iglesia',
   $$select public.crear_evento(pg_temp.evento(90), pg_temp.iglesia(1), null, 'Cena', null, null, now(), null, null, false)$$,
   '{sí,sí,sí,42501,42501,PT404,PT404,PT404,PT404}'),
  ('crear un evento de su grupo',
   $$select public.crear_evento(pg_temp.evento(90), pg_temp.iglesia(1), pg_temp.grupo(1), 'Cena', null, null, now(), null, null, false)$$,
   '{sí,sí,sí,sí,42501,PT404,PT404,PT404,PT404}'),
  ('crear un evento de otro grupo',
   $$select public.crear_evento(pg_temp.evento(90), pg_temp.iglesia(1), pg_temp.grupo(2), 'Cena', null, null, now(), null, null, false)$$,
   '{sí,sí,sí,42501,42501,PT404,PT404,PT404,PT404}'),
  ('cambiar un evento de la iglesia',
   $$select public.cambiar_evento(pg_temp.evento(1), false, 'Otro', null, null, now(), null, null, false)$$,
   '{sí,sí,sí,42501,42501,PT404,PT404,PT404,PT404}'),
  ('cambiar un evento de su grupo',
   $$select public.cambiar_evento(pg_temp.evento(2), false, 'Otro', null, null, now(), null, null, false)$$,
   '{sí,sí,sí,sí,42501,PT404,PT404,PT404,PT404}'),
  ('cambiar un evento de otro grupo',
   $$select public.cambiar_evento(pg_temp.evento(3), false, 'Otro', null, null, now(), null, null, false)$$,
   '{sí,sí,sí,42501,42501,PT404,PT404,PT404,PT404}'),
  ('cancelar un evento de la iglesia', $$select public.cancelar_evento(pg_temp.evento(1), false)$$,
   '{sí,sí,sí,42501,42501,PT404,PT404,PT404,PT404}'),
  ('cancelar un evento de su grupo', $$select public.cancelar_evento(pg_temp.evento(2), false)$$,
   '{sí,sí,sí,sí,42501,PT404,PT404,PT404,PT404}'),
  ('ver la lista de la iglesia', $$select * from public.quien_viene(pg_temp.evento(1))$$,
   '{sí,sí,sí,42501,42501,PT404,PT404,PT404,PT404}'),
  ('ver la lista de su grupo', $$select * from public.quien_viene(pg_temp.evento(2))$$,
   '{sí,sí,sí,sí,42501,PT404,PT404,PT404,PT404}'),
  ('ver la lista de otro grupo', $$select * from public.quien_viene(pg_temp.evento(3))$$,
   '{sí,sí,sí,42501,42501,PT404,PT404,PT404,PT404}'),
  ('marcar quién vino',
   $$select public.marcar_asistencia(pg_temp.evento(1), pg_temp.persona(5), true)$$,
   '{sí,sí,sí,42501,42501,PT404,PT404,PT404,PT404}'),
  ('marcar quién vino a lo de su grupo',
   $$select public.marcar_asistencia(pg_temp.evento(2), pg_temp.persona(5), true)$$,
   '{sí,sí,sí,sí,42501,PT404,PT404,PT404,PT404}'),
  ('publicar un sermón',
   $$select public.guardar_sermon(pg_temp.sermon(9), pg_temp.iglesia(1), 'Nuevo', null, null, null, null, null, null, true)$$,
   '{sí,sí,sí,42501,42501,PT404,PT404,PT404,PT404}'),
  ('cambiar un sermón',
   $$select public.guardar_sermon(pg_temp.sermon(1), pg_temp.iglesia(1), 'Cambiado', null, null, null, null, null, null, true)$$,
   '{sí,sí,sí,42501,42501,PT404,PT404,PT404,PT404}'),
  ('retirar un sermón', $$select public.retirar_sermon(pg_temp.sermon(1))$$,
   '{sí,sí,sí,42501,42501,PT404,PT404,PT404,PT404}'),
  ('cerrar la iglesia', $$select public.cerrar_iglesia(pg_temp.iglesia(1))$$,
   '{sí,42501,42501,42501,42501,PT404,PT404,PT404,PT404}'),
  ('avisar de la iglesia',
   $$select public.avisar_de_la_iglesia('church', pg_temp.iglesia(1), 'fraud')$$,
   '{sí,sí,sí,sí,sí,sí,sí,sí,sí}'),
  ('avisar de un evento',
   $$select public.avisar_de_la_iglesia('church_event', pg_temp.evento(1), 'fraud')$$,
   '{sí,sí,sí,sí,sí,PT404,PT404,PT404,PT404}');
grant select on casillas to authenticated;

set role authenticated;

do $$
declare
  v_una record;
  v_dio text;
  v_mal text := '';
begin
  for v_una in select * from casillas loop
    for v_quien in 1..9 loop
      perform pg_temp.soy(v_quien);
      v_dio := pg_temp.contesta(v_una.orden);
      if v_dio <> v_una.esperado[v_quien] then
        v_mal := v_mal || format(E'\n  %s, la persona %s: esperaba %s, y dio %s',
                                 v_una.que, v_quien, v_una.esperado[v_quien], v_dio);
      end if;
    end loop;
  end loop;
  if v_mal <> '' then
    raise exception 'La tabla de permisos no se cumple:%', v_mal;
  end if;
end $$;

-- ── Lo que no tiene casilla porque no puede nadie ────────────────────────

-- La otra puerta: escribir en las tablas. Quien más manda tampoco.
select pg_temp.soy(1);
select pg_temp.da('42501', 'se cambió la iglesia en la tabla', $$update public.churches set status = 'active'$$);
select pg_temp.da('42501', 'se creó un grupo en la tabla',
  $$insert into public.church_groups (church_id, name) values (pg_temp.iglesia(1), 'x')$$);
select pg_temp.da('42501', 'se cambió un grupo en la tabla', $$update public.church_groups set church_id = pg_temp.iglesia(2)$$);
select pg_temp.da('42501', 'se creó un evento en la tabla',
  $$insert into public.church_events (church_id, title, starts_at) values (pg_temp.iglesia(1), 'x', now())$$);
select pg_temp.da('42501', 'se cambió un evento en la tabla', $$update public.church_events set title = 'x'$$);
select pg_temp.da('42501', 'se publicó un sermón en la tabla',
  $$insert into public.sermons (church_id, title) values (pg_temp.iglesia(1), 'x')$$);
select pg_temp.da('42501', 'alguien se subió de encargo en la tabla',
  $$update public.church_memberships set role = 'pastor' where user_id = pg_temp.persona(5)$$);
select pg_temp.da('42501', 'se sacó a alguien por la tabla',
  $$update public.church_memberships set membership_status = 'inactive' where user_id = pg_temp.persona(10)$$);
select pg_temp.soy(3);
select pg_temp.da('42501', 'un líder sacó a un miembro por la tabla',
  $$update public.church_memberships set membership_status = 'inactive' where user_id = pg_temp.persona(5)$$);
select pg_temp.da('42501', 'un líder metió a quien se fue',
  $$select pg_temp.acepta('church_memberships', 'membership_status', pg_temp.membresia(7))$$);
update public.sermons set title = 'Cambiado por la tabla' where id = pg_temp.sermon(1);
select pg_temp.debe('un sermón de la iglesia no se cambia por la tabla',
  (select title = 'El del domingo' from public.sermons where id = pg_temp.sermon(1)));

-- Lo de otra iglesia, con permiso en la propia.
select pg_temp.soy(8);
select pg_temp.da('PT404', 'se creó en su iglesia un evento de un grupo de otra',
  $$select public.crear_evento(pg_temp.evento(90), pg_temp.iglesia(2), pg_temp.grupo(1), 'x', null, null, now(), null, null, false)$$);
select pg_temp.da('PT404', 'se puso a llevar un grupo a quien no es de la iglesia',
  $$select public.poner_quien_lo_lleva(pg_temp.grupo(3), pg_temp.persona(5))$$);
select pg_temp.da('PT404', 'se quedó con el sermón de otra iglesia',
  $$select public.guardar_sermon(pg_temp.sermon(1), pg_temp.iglesia(2), 'x', null, null, null, null, null, null, true)$$);
select pg_temp.da('PT404', 'se publicó el que alguien guardaba para sí',
  $$select public.guardar_sermon(pg_temp.sermon(2), pg_temp.iglesia(2), 'x', null, null, null, null, null, null, true)$$);
select pg_temp.da('PT404', 'se retiró el que alguien guardaba para sí', $$select public.retirar_sermon(pg_temp.sermon(2))$$);
select pg_temp.da('PT404', 'se avisó del que alguien guardaba para sí',
  $$select public.avisar_de_la_iglesia('sermon', pg_temp.sermon(2), 'fraud')$$);
select pg_temp.debe('no ve nada de la otra',
  not exists (select 1 from public.church_groups where church_id = pg_temp.iglesia(1))
  and not exists (select 1 from public.church_events where church_id = pg_temp.iglesia(1))
  and not exists (select 1 from public.church_memberships where church_id = pg_temp.iglesia(1))
  and not exists (select 1 from public.churches where id = pg_temp.iglesia(1)));

-- Lo suyo sigue siendo suyo.
select pg_temp.soy(5);
update public.sermons set title = 'Para mí, corregido' where id = pg_temp.sermon(2);
select pg_temp.debe('los sermones que uno guarda para sí se siguen cambiando',
  (select title = 'Para mí, corregido' from public.sermons where id = pg_temp.sermon(2)));
select pg_temp.da('42501', 'alguien regaló su sermón a una iglesia',
  $$update public.sermons set owner_user_id = null, church_id = pg_temp.iglesia(1) where id = pg_temp.sermon(2)$$);

-- Las que solo usan otras funciones no se llaman a mano.
select pg_temp.debe('se puede llamar a mano a una función de dentro', not exists (
  select 1 from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname = any (array['fn_organiza_evento', 'fn_exigir', 'fn_exigir_poder_publicar',
       'fn_texto', 'fn_se_va_a_ir', 'fn_pasar_la_administracion', 'fn_al_dejar_sus_encargos',
       'fn_al_dejar_de_llevar_el_grupo', 'fn_al_pedir_la_eliminacion_pasar_iglesias',
       'fn_codigo_de_iglesia', 'fn_codigo_cogido', 'fn_codigo_libre', 'fn_zona_horaria',
       'fn_mi_encargo_con_turno', 'fn_grupo_abierto', 'fn_exigir_fechas', 'fn_evento_que_organizo',
       'fn_lista_abierta'])
     and has_function_privilege('authenticated', p.oid, 'execute')));
select pg_temp.debe('sin sesión no se llama a ninguna', not exists (
  select 1 from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname = any (array['iglesia_por_codigo', 'crear_iglesia', 'cambiar_iglesia',
       'cambiar_codigo', 'cerrar_iglesia', 'dar_encargo', 'sacar_de_la_iglesia', 'crear_grupo',
       'cambiar_grupo', 'cerrar_grupo', 'poner_quien_lo_lleva', 'sacar_del_grupo', 'crear_evento',
       'cambiar_evento', 'cancelar_evento', 'quien_viene', 'marcar_asistencia', 'cuantos_vienen',
       'guardar_sermon', 'retirar_sermon', 'avisar_de_la_iglesia', 'fn_administra_iglesia'])
     and has_function_privilege('anon', p.oid, 'execute')));
select set_config('request.jwt.claim.sub', '', false);
select pg_temp.da('42501', 'alguien sin identidad creó una iglesia',
  $$select public.crear_iglesia('x', null, null, null, null, 'sin-identidad', 'x')$$);

-- ── Un teléfono retirado ─────────────────────────────────────────────────

reset role;
insert into auth.sessions (id, user_id) values
  (pg_temp.id(7, 1), pg_temp.persona(1)), (pg_temp.id(7, 2), pg_temp.persona(1));
set role authenticated;
create function pg_temp.desde(p_telefono int) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('role', 'authenticated',
    'sub', pg_temp.persona(1), 'session_id', pg_temp.id(7, p_telefono))::text, false);
$$;
create function pg_temp.anunciarse(p_nombre text) returns void language sql as $$
  insert into public.devices (user_id, device_public_id, platform, last_seen_at)
    values (auth.uid(), p_nombre, 'ios', clock_timestamp());
$$;
select pg_temp.desde(1), pg_temp.anunciarse('de-siempre-28');
select pg_temp.desde(2), pg_temp.anunciarse('perdido-28');
select pg_temp.desde(1);
update public.devices set status = 'revoked', revoked_at = now()
 where device_public_id = 'perdido-28';
select pg_temp.debe('desde el de siempre se sigue pudiendo',
  pg_temp.contesta((select orden from casillas where que = 'cambiar los datos')) = 'sí');
select pg_temp.desde(2);
do $$
declare
  v_una record;
  v_dio text;
begin
  for v_una in select * from casillas where orden like '%public.%' and orden not like '%church_memberships%' loop
    v_dio := pg_temp.contesta(v_una.orden);
    if v_dio <> 'PT401' and v_una.que not like 'aceptar%' then
      raise exception 'FALLO GRAVE: desde un teléfono retirado, «%» dio %', v_una.que, v_dio;
    end if;
  end loop;
end $$;
select pg_temp.da('PT401', 'un teléfono retirado aceptó a alguien',
  (select orden from casillas where que = 'aceptar a quien pide entrar'));
select pg_temp.da('PT401', 'un teléfono retirado buscó una iglesia', $$select public.iglesia_por_codigo('iglesia-veintiocho')$$);
select set_config('request.jwt.claims', '', false);

-- ── Encontrarla ──────────────────────────────────────────────────────────

select pg_temp.soy(9);
select pg_temp.debe('las iglesias no se listan', (select count(*) = 0 from public.churches));
select pg_temp.debe('se encuentra por su código, se escriba como se escriba',
  (select id = pg_temp.iglesia(1) and name = 'Iglesia veintiocho'
     from public.iglesia_por_codigo('  Iglesia-VEINTIOCHO ')));
select pg_temp.debe('un trozo del código no encuentra nada',
  not exists (select 1 from public.iglesia_por_codigo('iglesia')));
select pg_temp.debe('ni uno vacío', not exists (select 1 from public.iglesia_por_codigo(null)));
select pg_temp.soy(6);
select pg_temp.debe('quien ha pedido entrar ve cuál es, y no a quién hay dentro',
  (select count(*) = 1 from public.churches) and (select count(*) = 1 from public.church_memberships));
select pg_temp.soy(7);
select pg_temp.debe('quien se fue ya no la ve', (select count(*) = 0 from public.churches));

-- ── Crear una ────────────────────────────────────────────────────────────

create function pg_temp.crea(p_codigo text, p_nombre text default 'La casa de Ana', p_mio text default 'Ana')
returns table (id uuid, slug text, suggestion text) language sql as $$
  select * from public.crear_iglesia(p_nombre, ' Quito ', 'ec', '', 'America/Guayaquil', p_codigo, p_mio);
$$;

select pg_temp.soy(9);
select pg_temp.debe('si el código está cogido propone uno libre, y no crea nada',
  (select id is null and slug is null and suggestion = 'iglesia-veintiocho-2'
     from pg_temp.crea('Iglesia-Veintiocho')));
select pg_temp.debe('no crea nada', (select count(*) = 0 from public.churches));
select pg_temp.da('22023', 'se creó sin nombre', $$select pg_temp.crea('casa-ana', '  ')$$);
select pg_temp.da('22023', 'se creó sin decir quién', $$select pg_temp.crea('casa-ana', 'x', '')$$);
select pg_temp.da('22023', 'se creó con un código que no vale', $$select pg_temp.crea('Casa de Ana')$$);
select pg_temp.da('23514', 'cupo un nombre interminable', $$select pg_temp.crea('casa-ana', repeat('a', 81))$$);
select pg_temp.debe('se crea, y el código se guarda en minúsculas',
  (select id is not null and slug = 'casa-ana' and suggestion is null from pg_temp.crea(' Casa-Ana ')));
select pg_temp.debe('quien la crea la administra, con su nombre',
  (select role = 'administrator' and membership_status = 'active' and joined_at is not null and display_name = 'Ana'
     from public.church_memberships where user_id = auth.uid()));
select pg_temp.debe('con todos sus datos',
  (select name = 'La casa de Ana' and city = 'Quito' and country_code = 'EC' and description is null
          and timezone = 'America/Guayaquil' and status = 'active' from public.churches));
select pg_temp.debe('repetirlo es la misma',
  (select id = (select church_id from public.church_memberships where user_id = auth.uid()) from pg_temp.crea('casa-ana')));
select pg_temp.debe('no se crea dos veces', (select count(*) = 1 from public.churches));
select pg_temp.soy(14);
select pg_temp.debe('otra persona no se cuela con el mismo código y el mismo nombre',
  (select id is null and suggestion = 'casa-ana-2' from pg_temp.crea('casa-ana')));
select pg_temp.soy(9);
select pg_temp.crea('casa-ana-dos', 'x'), pg_temp.crea('casa-ana-tres', 'x');
select pg_temp.da('PT422', 'administró cuatro', $$select pg_temp.crea('casa-ana-cuatro', 'x')$$);
select public.cerrar_iglesia(c.id) from public.churches c where slug = 'casa-ana-tres';
select pg_temp.da('PT429', 'creó cuatro el mismo día', $$select pg_temp.crea('casa-ana-cuatro', 'x')$$);
reset role;
select pg_temp.debe('queda apuntado, sin decir cómo se llama',
  (select count(*) = 3 and bool_and(metadata ?& array['church_id'] and metadata - 'church_id' = '{}')
     from public.audit_events where user_id = pg_temp.persona(9) and event_type = 'church_created'));
update public.audit_events set created_at = now() - interval '2 days' where user_id = pg_temp.persona(9);
insert into public.sharing_suspensions (user_id) values (pg_temp.persona(15));
set role authenticated;
select pg_temp.debe('una cerrada conserva su código',
  (select id is null and suggestion = 'casa-ana-tres-2' from pg_temp.crea('casa-ana-tres', 'x')));
select pg_temp.debe('al día siguiente, otra', (select id is not null from pg_temp.crea('casa-ana-cuatro', 'x')));
select pg_temp.soy(14);
select id as marte from public.crear_iglesia('Marte', null, null, null, 'Marte/Olimpo', 'marte-28', 'x') \gset
select pg_temp.debe('con una zona que no se conoce se crea igual, en UTC',
  (select timezone = 'UTC' from public.churches where id = :'marte'));
select pg_temp.soy(15);
select pg_temp.da('PT403', 'creó una iglesia quien tiene suspendido compartir', $$select pg_temp.crea('suspendida')$$);

-- ── Los datos y el código ────────────────────────────────────────────────

select pg_temp.soy(2);
select public.cambiar_iglesia(pg_temp.iglesia(1), ' Iglesia de la Paz ', 'Madrid', 'es', 'Nos vemos', 'no/existe',
  'Calle Mayor, 1', 'hola@ejemplo.invalid', 'https://ejemplo.invalid/paz');
select pg_temp.debe('se guarda, y una zona que no se conoce no quita la que había',
  (select name = 'Iglesia de la Paz' and city = 'Madrid' and country_code = 'ES' and timezone = 'Europe/Madrid'
          and address = 'Calle Mayor, 1' and contact_email = 'hola@ejemplo.invalid'
     from public.ficha_de_iglesia(pg_temp.iglesia(1))));
create function pg_temp.con(p_nombre text, p_pais text default null, p_desc text default null, p_correo text default null, p_web text default null)
returns void language sql as $$
  select public.cambiar_iglesia(pg_temp.iglesia(1), p_nombre, null, p_pais, p_desc, null, null, p_correo, p_web);
$$;
select pg_temp.da('23502', 'se quedó sin nombre', $$select pg_temp.con('  ')$$);
select pg_temp.da('23514', 'cupo una descripción interminable', $$select pg_temp.con('x', p_desc => repeat('a', 501))$$);
select pg_temp.da('23514', 'valió un país que no lo es', $$select pg_temp.con('x', 'e1')$$);
select pg_temp.da('23514', 'valió un correo que no lo es', $$select pg_temp.con('x', p_correo => 'hola')$$);
select pg_temp.da('23514', 'valió una dirección sin cifrar', $$select pg_temp.con('x', p_web => 'http://ejemplo.invalid')$$);
select pg_temp.da('23514', 'valió una dirección que ejecuta algo', $$select pg_temp.con('x', p_web => 'javascript:alert(1)')$$);
select pg_temp.da('23514', 'valió una dirección con dos líneas',
  $$select pg_temp.con('x', p_web => E'https://ejemplo.invalid\njavascript:alert(1)')$$);

select pg_temp.debe('el código se cambia', (select slug = 'la-paz' from public.cambiar_codigo(pg_temp.iglesia(1), 'La-Paz')));
select pg_temp.debe('repetirlo no hace nada', (select slug = 'la-paz' from public.cambiar_codigo(pg_temp.iglesia(1), 'la-paz')));
select pg_temp.debe('uno cogido no se coge',
  (select slug is null and suggestion = 'la-otra-veintiocho-2' from public.cambiar_codigo(pg_temp.iglesia(1), 'la-otra-veintiocho')));
select pg_temp.soy(9);
select pg_temp.debe('el viejo deja de valer', not exists (select 1 from public.iglesia_por_codigo('iglesia-veintiocho')));
select pg_temp.debe('y vale el nuevo', (select id = pg_temp.iglesia(1) from public.iglesia_por_codigo('la-paz')));
select pg_temp.soy(8);
select pg_temp.debe('el que se dejó no lo puede coger otra',
  (select slug is null from public.cambiar_codigo(pg_temp.iglesia(2), 'iglesia-veintiocho')));
select pg_temp.soy(1);
select pg_temp.debe('quien lo dejó puede volver a él',
  (select slug = 'iglesia-veintiocho' from public.cambiar_codigo(pg_temp.iglesia(1), 'iglesia-veintiocho')));
select count(c.slug) from generate_series(1, 14) n, public.cambiar_codigo(pg_temp.iglesia(1), 'vuelta-' || n) c;
-- Los que dejó no los lee nadie desde la aplicación (0042).
reset role;
select pg_temp.debe('se guardan los diez últimos',
  (select cardinality(retired_slugs) = 10 and retired_slugs[10] = 'vuelta-13' and slug = 'vuelta-14'
     from public.churches where id = pg_temp.iglesia(1)));
set role authenticated;

-- ── Los encargos ─────────────────────────────────────────────────────────

create function pg_temp.encargo(n int) returns text language sql as $$
  select role::text || '/' || membership_status from public.church_memberships where id = pg_temp.membresia(n);
$$;

select pg_temp.soy(1);
select public.dar_encargo(pg_temp.membresia(5), 'mentor'), public.dar_encargo(pg_temp.membresia(5), 'mentor');
select pg_temp.debe('repetirlo no cambia nada', pg_temp.encargo(5) = 'mentor/active');
select public.dar_encargo(pg_temp.membresia(5), 'member');
select pg_temp.da('PT404', 'se nombró a quien se fue', $$select public.dar_encargo(pg_temp.membresia(7), 'leader')$$);
select pg_temp.da('PT404', 'se nombró a quien espera', $$select public.dar_encargo(pg_temp.membresia(6), 'leader')$$);
select pg_temp.da('22023', 'se dio un encargo que no lo es', $$select public.dar_encargo(pg_temp.membresia(5), 'visitor')$$);
select pg_temp.da('PT404', 'se nombró a alguien de otra iglesia', $$select public.dar_encargo(pg_temp.membresia(8), 'member')$$);

-- Dejar el propio puede cualquiera; subirse, nadie.
select pg_temp.soy(12);
select pg_temp.da('42501', 'un líder se nombró pastor', $$select public.dar_encargo(pg_temp.membresia(12), 'pastor')$$);
select public.dar_encargo(pg_temp.membresia(12), 'member');
select pg_temp.debe('un líder deja su encargo', pg_temp.encargo(12) = 'member/active');
select pg_temp.soy(11);
select pg_temp.da('42501', 'un pastor se nombró administrador', $$select public.dar_encargo(pg_temp.membresia(11), 'administrator')$$);
select public.dar_encargo(pg_temp.membresia(11), 'leader');
select pg_temp.debe('un pastor se queda en líder', pg_temp.encargo(11) = 'leader/active');

select pg_temp.soy(10);
select public.dar_encargo(pg_temp.membresia(10), 'member');
select pg_temp.soy(1);
select pg_temp.da('PT409', 'la única persona que administra lo dejó', $$select public.dar_encargo(pg_temp.membresia(1), 'member')$$);
select pg_temp.da('PT409', 'ni para quedarse de pastor', $$select public.dar_encargo(pg_temp.membresia(1), 'pastor')$$);
select public.dar_encargo(pg_temp.membresia(10), 'administrator');
select public.dar_encargo(pg_temp.membresia(1), 'pastor');
select pg_temp.debe('nombrando antes a otra, sí', pg_temp.encargo(1) = 'pastor/active' and pg_temp.encargo(10) = 'administrator/active');
select pg_temp.soy(10);
select public.dar_encargo(pg_temp.membresia(1), 'administrator');

-- ── Sacar ────────────────────────────────────────────────────────────────

select pg_temp.da('42501', 'alguien se sacó a sí mismo', $$select public.sacar_de_la_iglesia(pg_temp.membresia(10))$$);
reset role;
insert into public.church_memberships (id, church_id, user_id, role, membership_status, display_name)
  values (pg_temp.membresia(16), pg_temp.iglesia(1), pg_temp.persona(16), 'leader', 'active', 'Persona 16');
insert into public.group_memberships (group_id, user_id, role, status)
  values (pg_temp.grupo(2), pg_temp.persona(16), 'leader', 'active');
update public.church_groups set leader_user_id = pg_temp.persona(16) where id = pg_temp.grupo(2);
insert into public.event_registrations (event_id, user_id) values (pg_temp.evento(1), pg_temp.persona(16));
set role authenticated;
select pg_temp.soy(2);
select public.sacar_de_la_iglesia(pg_temp.membresia(16)), public.sacar_de_la_iglesia(pg_temp.membresia(16));
reset role;
select pg_temp.debe('sale sin encargo, sin nombre, sin grupos y sin plaza',
  pg_temp.encargo(16) = 'member/inactive'
  and (select display_name is null from public.church_memberships where id = pg_temp.membresia(16))
  and not exists (select 1 from public.group_memberships where user_id = pg_temp.persona(16) and status <> 'left')
  and not exists (select 1 from public.event_registrations where user_id = pg_temp.persona(16) and status <> 'cancelled')
  and (select leader_user_id is null from public.church_groups where id = pg_temp.grupo(2)));
set role authenticated;
select pg_temp.soy(16);
select pg_temp.debe('y ya no ve a nadie', (select count(*) = 1 from public.church_memberships));
select pg_temp.da('42501', 'quien fue sacado se volvió a meter',
  $$update public.church_memberships set membership_status = 'active' where user_id = auth.uid()$$);
update public.church_memberships set membership_status = 'pending', display_name = 'Otra vez' where user_id = auth.uid();
select pg_temp.debe('puede volver a pedirlo', pg_temp.encargo(16) = 'member/pending');
select pg_temp.soy(3);
update public.church_memberships set membership_status = 'inactive' where id = pg_temp.membresia(16);
reset role;
select pg_temp.debe('a quien no se acepta tampoco se le guarda el nombre',
  (select membership_status = 'inactive' and display_name is null from public.church_memberships where id = pg_temp.membresia(16)));
set role authenticated;

-- ── Los grupos ───────────────────────────────────────────────────────────

select pg_temp.soy(3);
select public.crear_grupo(pg_temp.grupo(4), pg_temp.iglesia(1), ' Jóvenes ', 'escuela', '  ',
  '{"dias": [5, 6], "hora": null, "lugar": null}', pg_temp.persona(13));
select public.crear_grupo(pg_temp.grupo(4), pg_temp.iglesia(1), 'Repetido', 'escuela', null, null, null);
select pg_temp.debe('se crea una vez, con quien lo lleva ya dentro',
  (select name = 'Jóvenes' and description is null and leader_user_id = pg_temp.persona(13)
     from public.church_groups where id = pg_temp.grupo(4))
  and (select count(*) = 1 and bool_and(role = 'leader' and status = 'active' and joined_at is not null)
         from public.group_memberships where group_id = pg_temp.grupo(4)));
select pg_temp.da('PT404', 'se creó con alguien que no está',
  $$select public.crear_grupo(pg_temp.grupo(5), pg_temp.iglesia(1), 'x', 'grupo', null, null, pg_temp.persona(9))$$);
select pg_temp.da('23514', 'valió un tipo que no existe',
  $$select public.crear_grupo(pg_temp.grupo(5), pg_temp.iglesia(1), 'x', 'secta', null, null, null)$$);

select pg_temp.soy(13);
select pg_temp.debe('quien lo lleva puede con lo suyo',
  pg_temp.contesta($$select public.cambiar_grupo(pg_temp.grupo(4), 'Jóvenes', 'escuela', 'Hola', null)$$) = 'sí');
do $$
declare
  v_mal text;
begin
  foreach v_mal in array array[
    '[]', '{}', '"martes"', '{"dias": [1], "hora": null}', '{"dias": [0], "hora": null, "lugar": null}',
    '{"dias": [8], "hora": null, "lugar": null}', '{"dias": [2, 2], "hora": null, "lugar": null}',
    '{"dias": [4, 2], "hora": null, "lugar": null}', '{"dias": ["2"], "hora": null, "lugar": null}',
    '{"dias": [1.5], "hora": null, "lugar": null}', '{"dias": 2, "hora": null, "lugar": null}',
    '{"dias": [], "hora": "24:00", "lugar": null}', '{"dias": [], "hora": "9:00", "lugar": null}',
    '{"dias": [], "hora": 9, "lugar": null}', '{"dias": [], "hora": null, "lugar": "  "}',
    '{"dias": [], "hora": null, "lugar": null, "notas": "x"}',
    jsonb_build_object('dias', '[]'::jsonb, 'hora', null, 'lugar', repeat('a', 121))::text
  ] loop
    perform pg_temp.da('23514', 'valió el horario ' || left(v_mal, 60),
      format('select public.cambiar_grupo(pg_temp.grupo(4), ''Jóvenes'', ''escuela'', null, %L)', v_mal));
  end loop;
end $$;
select public.cambiar_grupo(pg_temp.grupo(4), 'Jóvenes', 'escuela', 'Hola', 'null');
select pg_temp.debe('sin horario es sin horario', (select meeting_schedule is null from public.church_groups where id = pg_temp.grupo(4)));

-- Cambia quien lo lleva. Quien lo llevaba se queda, y ya no manda.
select pg_temp.soy(2);
select public.poner_quien_lo_lleva(pg_temp.grupo(4), pg_temp.persona(5));
select pg_temp.soy(13);
select pg_temp.debe('quien lo llevaba sigue dentro, sin mandar',
  (select role = 'member' and status = 'active' from public.group_memberships
    where group_id = pg_temp.grupo(4) and user_id = auth.uid())
  and pg_temp.contesta($$select public.cambiar_grupo(pg_temp.grupo(4), 'Jóvenes', 'escuela', null, null)$$) = '42501');
select pg_temp.soy(5);
select id as el_de_13 from public.group_memberships where group_id = pg_temp.grupo(4) and user_id = pg_temp.persona(13) \gset
select id as el_mio from public.group_memberships where group_id = pg_temp.grupo(4) and user_id = auth.uid() \gset
select pg_temp.da('42501', 'alguien se sacó del grupo a sí mismo por aquí', format('select public.sacar_del_grupo(%L)', :'el_mio'));
select public.sacar_del_grupo(:'el_de_13'), public.sacar_del_grupo(:'el_de_13');
select pg_temp.debe('quien lo lleva saca a alguien',
  (select status = 'left' from public.group_memberships where id = :'el_de_13'));
-- Dejar el grupo es dejar de llevarlo.
update public.group_memberships set status = 'left' where id = :'el_mio';
select pg_temp.soy(2);
select pg_temp.debe('si se va quien lo lleva, no lo lleva nadie',
  (select leader_user_id is null from public.church_groups where id = pg_temp.grupo(4)));
select public.poner_quien_lo_lleva(pg_temp.grupo(4), pg_temp.persona(5));
select public.poner_quien_lo_lleva(pg_temp.grupo(4), null);
select pg_temp.debe('se puede dejar sin nadie',
  (select leader_user_id is null from public.church_groups where id = pg_temp.grupo(4))
  and not exists (select 1 from public.group_memberships where group_id = pg_temp.grupo(4) and role = 'leader'));

-- Volver a la iglesia no es volver a llevar el grupo.
select public.poner_quien_lo_lleva(pg_temp.grupo(4), pg_temp.persona(5));
select pg_temp.soy(5);
update public.church_memberships set membership_status = 'left' where user_id = auth.uid();
reset role;
update public.church_memberships set membership_status = 'active', display_name = 'Persona 5' where id = pg_temp.membresia(5);
set role authenticated;
select pg_temp.da('42501', 'quien volvió seguía llevando el grupo',
  $$select public.cambiar_grupo(pg_temp.grupo(4), 'Jóvenes', 'escuela', null, null)$$);

-- Cerrar un grupo.
reset role;
update public.group_memberships set status = 'active' where group_id = pg_temp.grupo(1);
insert into public.prayers (id, user_id, encrypted_payload, key_id, nonce)
  values (pg_temp.id(8, 1), pg_temp.persona(4), 'sobre-cifrado', gen_random_uuid(), 'nonce');
set role authenticated;
create function pg_temp.comparte() returns void language sql as $$
  insert into public.prayer_shares (prayer_id, owner_user_id, recipient_user_id, shared_via, shared_via_id,
      encrypted_shared_payload, encrypted_content_key, nonce)
    values (pg_temp.id(8, 1), auth.uid(), pg_temp.persona(13), 'group', pg_temp.grupo(1), 'copia', 'clave', 'nonce');
$$;
select pg_temp.soy(4);
select pg_temp.comparte();
select pg_temp.soy(3);
select public.crear_evento(pg_temp.evento(4), pg_temp.iglesia(1), pg_temp.grupo(1), 'Ya pasó', null, null, now() - interval '3 days', null, null, false);
select public.cerrar_grupo(pg_temp.grupo(1)), public.cerrar_grupo(pg_temp.grupo(1));
select pg_temp.debe('se cancela lo que tenía por delante, y no lo que pasó',
  (select string_agg(status, ' ' order by id) = 'scheduled cancelled scheduled scheduled' from public.church_events where church_id = pg_temp.iglesia(1)));
select pg_temp.da('PT410', 'se cambió un grupo cerrado', $$select public.cambiar_grupo(pg_temp.grupo(1), 'x', 'grupo', null, null)$$);
select pg_temp.da('PT410', 'se creó algo en un grupo cerrado',
  $$select public.crear_evento(pg_temp.evento(90), pg_temp.iglesia(1), pg_temp.grupo(1), 'x', null, null, now(), null, null, false)$$);
select pg_temp.soy(4);
select pg_temp.da('42501', 'se compartió en un grupo cerrado', $$select pg_temp.comparte()$$);
select pg_temp.da('42501', 'quien lo llevaba seguía mandando',
  $$select * from public.quien_viene(pg_temp.evento(4))$$);
select pg_temp.soy(13);
select pg_temp.debe('lo compartido en el grupo se retiró', not exists (select 1 from public.prayer_shares));
reset role;
select pg_temp.debe('y no queda su contenido', not exists (
  select 1 from public.prayer_shares where shared_via_id = pg_temp.grupo(1)
     and (revoked_at is null or encrypted_shared_payload = 'copia')));
set role authenticated;

-- ── Los eventos ──────────────────────────────────────────────────────────

create function pg_temp.horas(p_serie uuid) returns text language sql as $$
  select string_agg(to_char(starts_at at time zone 'Europe/Madrid', 'MM-DD HH24:MI') || coalesce('-' ||
           to_char(ends_at at time zone 'Europe/Madrid', 'HH24:MI'), '') || case when status = 'cancelled' then ' x' else '' end, ', ' order by starts_at)
    from public.church_events where series_id = p_serie or id = p_serie;
$$;
-- El último domingo de octubre cambia la hora. Se busca el próximo, para que valga cualquier año.
select extract(year from now() + interval '3 months')::int as anyo \gset
select to_char(make_date(:anyo, 10, 31) - extract(dow from make_date(:anyo, 10, 31))::int, 'YYYY-MM-DD') as cambio \gset
select pg_temp.soy(3);
select public.crear_evento(pg_temp.evento(20), pg_temp.iglesia(1), null, ' Estudio ', '', 'Salón',
  ((:'cambio'::date - 4) + time '19:30') at time zone 'Europe/Madrid',
  ((:'cambio'::date - 4) + time '21:00') at time zone 'Europe/Madrid', 12, true, 3);
select public.crear_evento(pg_temp.evento(20), pg_temp.iglesia(1), null, 'Repetido', null, null, now(), null, null, false, 3);
select pg_temp.debe('cada semana es a la misma hora de allí, cambie o no la hora',
  (select count(*) = 3 and bool_and(to_char(starts_at at time zone 'Europe/Madrid', 'HH24:MI') = '19:30'
          and to_char(ends_at at time zone 'Europe/Madrid', 'HH24:MI') = '21:00'
          and title = 'Estudio' and description is null and capacity = 12 and registration_required)
          and count(distinct extract(hour from starts_at at time zone 'UTC')) = 2
     from public.church_events where series_id = pg_temp.evento(20)));
select pg_temp.debe('uno suelto no tiene serie', (select series_id is null from public.church_events where id = pg_temp.evento(4)));
select pg_temp.da('22023', 'se crearon veintisiete',
  $$select public.crear_evento(pg_temp.evento(90), pg_temp.iglesia(1), null, 'x', null, null, now(), null, null, false, 27)$$);
select pg_temp.da('22023', 'se creó uno para dentro de un siglo',
  $$select public.crear_evento(pg_temp.evento(90), pg_temp.iglesia(1), null, 'x', null, null, now() + interval '100 years', null, null, false)$$);
select pg_temp.da('23514', 'acabó antes de empezar',
  $$select public.crear_evento(pg_temp.evento(90), pg_temp.iglesia(1), null, 'x', null, null, now(), now() - interval '1 hour', null, false)$$);
select pg_temp.da('23514', 'cupo un título interminable',
  $$select public.crear_evento(pg_temp.evento(90), pg_temp.iglesia(1), null, repeat('a', 121), null, null, now(), null, null, false)$$);
select pg_temp.da('23514', 'valieron cero plazas',
  $$select public.crear_evento(pg_temp.evento(90), pg_temp.iglesia(1), null, 'x', null, null, now(), null, 0, false)$$);

-- La segunda semana tiene otro título. Se mueven esa y las siguientes al jueves, a las ocho.
select id as segunda, starts_at as su_hora, ends_at as su_final from public.church_events
 where series_id = pg_temp.evento(20) order by starts_at offset 1 limit 1 \gset
select id as tercera from public.church_events where series_id = pg_temp.evento(20) order by starts_at offset 2 limit 1 \gset
select public.cambiar_evento(:'tercera', false, 'El último', null, 'Salón',
  starts_at, ends_at, 12, true) from public.church_events where id = :'tercera';
select public.cambiar_evento(:'segunda', true, 'Estudio', 'Traed la Biblia', 'Salón',
  :'su_hora'::timestamptz + interval '1 day 30 minutes', :'su_final'::timestamptz + interval '1 day 30 minutes', 20, true);
select pg_temp.debe('a los siguientes les llega lo que cambia, y conservan lo suyo',
  (select title = 'El último' and description = 'Traed la Biblia' and capacity = 20
          and to_char(starts_at at time zone 'Europe/Madrid', 'HH24:MI') = '20:00'
          and to_char(ends_at at time zone 'Europe/Madrid', 'HH24:MI') = '21:30'
          and (starts_at at time zone 'Europe/Madrid')::date = :'cambio'::date + 11
     from public.church_events where id = :'tercera'));
select pg_temp.debe('y a los de antes, nada',
  (select title = 'Estudio' and description is null and capacity = 12
          and to_char(starts_at at time zone 'Europe/Madrid', 'HH24:MI') = '19:30'
     from public.church_events where id = pg_temp.evento(20)));
select public.cambiar_evento(:'segunda', true, title, description, location, starts_at, null, null, false)
  from public.church_events where id = :'segunda';
select pg_temp.debe('se le quitan la hora de acabar y las plazas',
  (select ends_at is null and capacity is null and not registration_required from public.church_events where id = :'tercera'));

select public.cancelar_evento(:'segunda', true), public.cancelar_evento(:'segunda', true);
select pg_temp.debe('se cancela ese y los siguientes, y no el de antes',
  (select string_agg(status, ' ' order by starts_at) = 'scheduled cancelled cancelled'
     from public.church_events where series_id = pg_temp.evento(20)));
select pg_temp.da('PT410', 'se cambió uno cancelado',
  format('select public.cambiar_evento(%L, false, ''x'', null, null, now(), null, null, false)', :'segunda'));
select pg_temp.da('PT410', 'se canceló uno que ya pasó', $$select public.cancelar_evento(pg_temp.evento(4), false)$$);

-- La lista.
select pg_temp.soy(5);
insert into public.event_registrations (event_id, user_id) values (pg_temp.evento(20), auth.uid());
select pg_temp.soy(13);
insert into public.event_registrations (event_id, user_id) values (pg_temp.evento(20), auth.uid());
select pg_temp.soy(4);
insert into public.event_registrations (event_id, user_id) values (pg_temp.evento(20), auth.uid());
update public.event_registrations set status = 'cancelled' where user_id = auth.uid();
create function pg_temp.lista() returns text language sql as $$
  select coalesce(string_agg(display_name || case when attended then ' vino' else '' end, ', '), '')
    from public.quien_viene(pg_temp.evento(20));
$$;
select pg_temp.soy(3);
select pg_temp.debe('salen quienes se apuntaron, y no quien lo anuló', pg_temp.lista() = 'Persona 13, Persona 5');
select pg_temp.debe('en la tabla no se ve la de nadie más', not exists (select 1 from public.event_registrations));
select public.marcar_asistencia(pg_temp.evento(20), pg_temp.persona(5), true),
       public.marcar_asistencia(pg_temp.evento(20), pg_temp.persona(5), true);
select pg_temp.debe('se marca quién vino', pg_temp.lista() = 'Persona 13, Persona 5 vino');
select pg_temp.da('PT404', 'se marcó a quien no se apuntó', $$select public.marcar_asistencia(pg_temp.evento(20), pg_temp.persona(2), true)$$);
select pg_temp.da('PT404', 'se marcó a quien lo anuló', $$select public.marcar_asistencia(pg_temp.evento(20), pg_temp.persona(4), true)$$);
select pg_temp.debe('se cuentan, sin decir quiénes',
  (select registered = 2 and attended = 1 from public.cuantos_vienen(pg_temp.iglesia(1)) where event_id = pg_temp.evento(20)));
select pg_temp.soy(5);
select pg_temp.debe('a quien no organiza no se le cuenta nada',
  not exists (select 1 from public.cuantos_vienen(pg_temp.iglesia(1))));
select pg_temp.soy(3);
select public.marcar_asistencia(pg_temp.evento(20), pg_temp.persona(5), false);
select pg_temp.debe('y se desmarca', pg_temp.lista() = 'Persona 13, Persona 5');
select public.marcar_asistencia(pg_temp.evento(20), pg_temp.persona(5), true);
-- Como si hubiera pasado el tiempo. Desde la aplicación, lo que ya pasó no se mueve (0042).
reset role;
select set_config('request.jwt.claim.sub', '', false);
update public.church_events set starts_at = now() - interval '6 days', ends_at = null where id = pg_temp.evento(20);
set role authenticated;
select pg_temp.soy(3);
select pg_temp.debe('a los seis días sigue entera', pg_temp.lista() = 'Persona 13, Persona 5 vino');
reset role;
select set_config('request.jwt.claim.sub', '', false);
update public.church_events set starts_at = now() - interval '8 days' where id = pg_temp.evento(20);
set role authenticated;
select pg_temp.soy(3);
select pg_temp.debe('pasada una semana, nadie ve quién no vino', pg_temp.lista() = 'Persona 5 vino');
select pg_temp.da('PT410', 'se cambió la lista pasada la semana',
  $$select public.marcar_asistencia(pg_temp.evento(20), pg_temp.persona(13), true)$$);

-- ── Los sermones ─────────────────────────────────────────────────────────

create function pg_temp.sermonea(p_cual int, p_titulo text, p_pasajes text[] default null, p_video text default null, p_publicado boolean default true)
returns void language sql as $$
  select public.guardar_sermon(pg_temp.sermon(p_cual), pg_temp.iglesia(1), p_titulo, 'Persona 2', current_date, p_pasajes, 'De qué fue', p_video, null, p_publicado);
$$;
select pg_temp.sermonea(3, 'El buen samaritano', array['Lucas 10:25-37'], 'https://ejemplo.invalid/video', false);
select pg_temp.soy(5);
select pg_temp.debe('un borrador no lo ve un miembro', not exists (select 1 from public.sermons where id = pg_temp.sermon(3)));
select pg_temp.da('PT404', 'se avisó de un borrador', $$select public.avisar_de_la_iglesia('sermon', pg_temp.sermon(3), 'fraud')$$);
select pg_temp.soy(3);
select pg_temp.sermonea(3, 'El buen samaritano', array['Lucas 10:25-37']);
select pg_temp.soy(5);
select pg_temp.debe('publicado, sí, y se ha cambiado el mismo',
  (select bible_references = '["Lucas 10:25-37"]' and video_url is null and public_summary = 'De qué fue'
     from public.sermons where id = pg_temp.sermon(3)));
select pg_temp.soy(3);
select public.retirar_sermon(pg_temp.sermon(3)), public.retirar_sermon(pg_temp.sermon(3));
select pg_temp.soy(5);
select pg_temp.debe('retirado deja de verse', not exists (select 1 from public.sermons where id = pg_temp.sermon(3)));
select pg_temp.soy(3);
select pg_temp.debe('quien lidera lo encuentra para recuperarlo',
  (select publication_status = 'archived' from public.sermons where id = pg_temp.sermon(3)));
select pg_temp.da('22023', 'se publicó sin título', $$select pg_temp.sermonea(4, ' ')$$);
select pg_temp.da('23514', 'cupieron veintiún pasajes', $$select pg_temp.sermonea(4, 'x', array_fill('Juan 3:16'::text, array[21]))$$);
select pg_temp.da('23514', 'valió un pasaje vacío', $$select pg_temp.sermonea(4, 'x', array[' '])$$);
select pg_temp.da('23514', 'valió un vídeo sin cifrar', $$select pg_temp.sermonea(4, 'x', null, 'http://ejemplo.invalid')$$);

-- ── Suspendido compartir, y avisar ───────────────────────────────────────

reset role;
insert into public.sharing_suspensions (user_id) values (pg_temp.persona(3));
set role authenticated;
select pg_temp.soy(3);
select pg_temp.da('PT403', 'publicó un sermón quien lo tiene suspendido', $$select pg_temp.sermonea(4, 'x')$$);
select pg_temp.da('PT403', 'creó un grupo quien lo tiene suspendido',
  $$select public.crear_grupo(pg_temp.grupo(5), pg_temp.iglesia(1), 'x', 'grupo', null, null, null)$$);
select pg_temp.da('PT403', 'creó un evento quien lo tiene suspendido',
  $$select public.crear_evento(pg_temp.evento(90), pg_temp.iglesia(1), null, 'x', null, null, now(), null, null, false)$$);
select pg_temp.debe('puede seguir quitando lo que está mal',
  pg_temp.contesta($$select public.cancelar_evento(pg_temp.evento(1), false), public.retirar_sermon(pg_temp.sermon(1))$$) = 'sí');

select pg_temp.soy(5);
select public.avisar_de_la_iglesia('church', pg_temp.iglesia(1), 'fraud'),
       public.avisar_de_la_iglesia('church', pg_temp.iglesia(1), 'hate'),
       public.avisar_de_la_iglesia('church_group', pg_temp.grupo(1), 'fraud'),
       public.avisar_de_la_iglesia('church_event', pg_temp.evento(1), 'fraud'),
       public.avisar_de_la_iglesia('sermon', pg_temp.sermon(3), 'fraud');
select pg_temp.da('22023', 'se avisó de otra cosa por aquí', $$select public.avisar_de_la_iglesia('prayer', pg_temp.evento(1), 'fraud')$$);
select pg_temp.da('22023', 'se avisó de nada', $$select public.avisar_de_la_iglesia(null, pg_temp.evento(1), 'fraud')$$);
select pg_temp.da('23514', 'valió un motivo inventado', $$select public.avisar_de_la_iglesia('church', pg_temp.iglesia(1), 'me cae mal')$$);
select pg_temp.da('PT404', 'se avisó de algo que no existe', $$select public.avisar_de_la_iglesia('church', pg_temp.persona(1), 'fraud')$$);
select pg_temp.da('42501', 'alguien leyó los avisos', 'select 1 from public.abuse_reports');
reset role;
select pg_temp.debe('el aviso dice de qué y de qué iglesia, y no señala a nadie',
  (select count(*) = 4 and bool_and(reported_user_id is null and shared_via = 'church' and shared_via_id = pg_temp.iglesia(1))
          and count(*) filter (where reason = 'hate') = 1
     from public.abuse_reports where reporter_user_id = pg_temp.persona(5)));
select pg_temp.da('23514', 'un aviso de una oración se quedó sin de quién es',
  $$insert into public.abuse_reports (reporter_user_id, prayer_id, shared_via, shared_via_id, reason)
    values (pg_temp.persona(5), gen_random_uuid(), 'church', pg_temp.iglesia(1), 'fraud')$$);

-- ── Que no se quede sin nadie ────────────────────────────────────────────

-- Quedan: 1 y 10 administran, 2 pastor, 3 y 11 lideran, y 4, 5, 12 y 13 sin encargo.
create function pg_temp.administran() returns text language sql as $$
  select coalesce(string_agg(right(user_id::text, 2)::int::text, ' ' order by user_id), 'nadie')
    from public.church_memberships
   where church_id = pg_temp.iglesia(1) and role = 'administrator' and membership_status = 'active';
$$;
create function pg_temp.se_va(p_quien int) returns void language plpgsql as $$
begin
  perform pg_temp.soy(p_quien);
  update public.church_memberships set membership_status = 'left' where user_id = auth.uid();
end $$;

set role authenticated;
select pg_temp.se_va(1);
reset role;
select pg_temp.debe('queda otra persona: no se nombra a nadie', pg_temp.administran() = '10');

-- Al pedir eliminar la cuenta se pasa ya, y quien se arrepiente no lo ha perdido.
set role authenticated;
select pg_temp.soy(10);
insert into public.account_deletion_requests (user_id, scheduled_for) values (auth.uid(), now() + interval '30 days');
reset role;
select pg_temp.debe('pasa al pastor, antes que a quien lidera', pg_temp.administran() = '2 10');
-- El pastor se va. Quien está borrando su cuenta no cuenta: pasa a quien más lleva liderando.
set role authenticated;
select pg_temp.se_va(2);
reset role;
select pg_temp.debe('pasa a quien más tiempo lleva liderando', pg_temp.administran() = '3 10');
set role authenticated;
select pg_temp.soy(10);
update public.account_deletion_requests set status = 'cancelada', cancelled_at = now() where user_id = auth.uid();
select pg_temp.debe('quien se arrepiente sigue administrando',
  pg_temp.contesta($$select public.cambiar_iglesia(pg_temp.iglesia(1), 'x', null, null, null, null, null, null, null)$$) = 'sí');
-- Al borrar la cuenta, por si ha cambiado algo mientras.
reset role;
delete from auth.users where id = pg_temp.persona(10);
select pg_temp.debe('se borra una cuenta y queda la otra', pg_temp.administran() = '3');
delete from auth.users where id = pg_temp.persona(3);
select pg_temp.debe('al borrar la única, pasa a quien queda con encargo', pg_temp.administran() = '11');
set role authenticated;
select pg_temp.se_va(11);
reset role;
select pg_temp.debe('a quien no tiene encargo no se le da', pg_temp.administran() = 'nadie');
select pg_temp.debe('y la iglesia sigue en marcha', (select status = 'active' from public.churches where id = pg_temp.iglesia(1)));
set role authenticated;
select pg_temp.soy(5);
select pg_temp.debe('los miembros pueden ver que no hay nadie', pg_temp.administran() = 'nadie' and exists (select 1 from public.churches));
select pg_temp.da('42501', 'alguien se la quedó', $$select public.dar_encargo(pg_temp.membresia(5), 'administrator')$$);

-- ── Suspenderla y cerrarla ───────────────────────────────────────────────

reset role;
update public.church_memberships set role = 'administrator' where id = pg_temp.membresia(4);
update public.church_groups set leader_user_id = pg_temp.persona(5) where id = pg_temp.grupo(2);
update public.churches set status = 'suspended' where id = pg_temp.iglesia(1);
set role authenticated;
select pg_temp.soy(4);
select pg_temp.da('42501', 'se organizó una iglesia suspendida',
  $$select public.crear_evento(pg_temp.evento(90), pg_temp.iglesia(1), null, 'x', null, null, now(), null, null, false)$$);
select pg_temp.da('PT404', 'se dio un encargo en una suspendida', $$select public.dar_encargo(pg_temp.membresia(5), 'leader')$$);
select pg_temp.soy(5);
select pg_temp.da('42501', 'quien lleva un grupo siguió en una suspendida',
  $$select public.crear_evento(pg_temp.evento(90), pg_temp.iglesia(1), pg_temp.grupo(2), 'x', null, null, now(), null, null, false)$$);
select pg_temp.soy(9);
select pg_temp.debe('una suspendida no se encuentra', not exists (select 1 from public.iglesia_por_codigo('vuelta-14')));
reset role;
update public.churches set status = 'active' where id = pg_temp.iglesia(1);
insert into public.church_events (id, church_id, title, starts_at) values
  (pg_temp.evento(30), pg_temp.iglesia(1), 'Mañana', now() + interval '1 day');
insert into public.event_registrations (event_id, user_id) values (pg_temp.evento(30), pg_temp.persona(5));

set role authenticated;
select pg_temp.soy(4);
select public.cerrar_iglesia(pg_temp.iglesia(1)), public.cerrar_iglesia(pg_temp.iglesia(1));
select pg_temp.debe('quien la cierra ya no la ve', not exists (select 1 from public.churches));
reset role;
select pg_temp.debe('no queda nadie dentro, ni sus nombres, ni quien la administre',
  not exists (select 1 from public.church_memberships where church_id = pg_temp.iglesia(1)
     and (membership_status in ('active', 'pending') or display_name is not null or role <> 'member')));
select pg_temp.debe('ni grupos abiertos, ni eventos por venir, ni plazas cogidas',
  not exists (select 1 from public.church_groups where church_id = pg_temp.iglesia(1)
     and (status <> 'closed' or leader_user_id is not null))
  and (select status = 'cancelled' from public.church_events where id = pg_temp.evento(30))
  and (select status = 'cancelled' from public.event_registrations where event_id = pg_temp.evento(30))
  and not exists (select 1 from public.group_memberships g join public.church_groups c on c.id = g.group_id
                   where c.church_id = pg_temp.iglesia(1) and g.status <> 'left'));
select pg_temp.debe('y la otra iglesia sigue como estaba',
  (select status = 'active' from public.churches where id = pg_temp.iglesia(2)) and pg_temp.encargo(8) = 'administrator/active');

-- ── Fuera ────────────────────────────────────────────────────────────────

-- Borrar una cuenta que administra, y luego las iglesias, no puede tropezar con los disparadores.
delete from auth.users where email like 'persona-28-%';
delete from public.churches where id in (pg_temp.iglesia(1), pg_temp.iglesia(2))
  or slug like 'casa-ana%' or slug = 'marte-28';
drop table casillas;

select 'Organizar la iglesia: verificado' as resultado;
