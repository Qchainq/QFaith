-- Hacer un plan juntos sin estar en ninguna iglesia (migración 0050).

\set ON_ERROR_STOP on

reset role;

-- Nadie es de ninguna iglesia, salvo la seis y la siete, que son de una. La nueve lidera esa.
insert into auth.users (id, email)
  select ('50000000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid, 'persona-50-' || n || '@ejemplo.invalid'
    from generate_series(1, 45) n;
insert into public.churches (id, name, slug) values
  ('50000000-0000-4000-8000-0000000000a1', 'Iglesia cincuenta', 'iglesia-cincuenta');
insert into public.church_memberships (church_id, user_id, role, membership_status, display_name)
  select '50000000-0000-4000-8000-0000000000a1', ('50000000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid,
         case n when 9 then 'leader' else 'member' end::public.church_role, 'active', 'Persona ' || n
    from unnest(array[6, 7, 9]) n;

create or replace function pg_temp.persona50(p_quien int) returns uuid language sql as $$
  select ('50000000-0000-4000-8000-0000000000' || lpad(p_quien::text, 2, '0'))::uuid;
$$;
create or replace function pg_temp.soy50(p_quien int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', pg_temp.persona50(p_quien)::text, false);
$$;
create or replace function pg_temp.lectura50(p_cual int) returns uuid language sql as $$
  select ('50000000-0000-4000-8000-0000000001' || lpad(p_cual::text, 2, '0'))::uuid;
$$;
create or replace function pg_temp.debe50(p_que text, p_bien boolean) returns void
language plpgsql as $$
begin
  if p_bien is not true then
    raise exception 'No se cumple: %', p_que;
  end if;
end $$;
create or replace function pg_temp.da50(p_codigo text, p_que text, p_sql text) returns void
language plpgsql as $$
begin
  begin
    execute p_sql;
  exception
    when others then
      if sqlstate = p_codigo then
        return;
      end if;
      raise exception 'FALLO: % (esperaba %, y dio % %)', p_que, p_codigo, sqlstate, sqlerrm;
  end;
  raise exception 'FALLO GRAVE: %', p_que;
end $$;
/** Una con lo mínimo: sin iglesia, si no se dice otra cosa. */
create or replace function pg_temp.empieza50(
  p_cual int, p_nombre text, p_alcance text default 'invited', p_iglesia uuid default null
) returns text language sql as $$
  select join_code from public.crear_lectura_en_grupo(
    p_id => pg_temp.lectura50(p_cual), p_alcance => p_alcance, p_iglesia => p_iglesia,
    p_grupo => null, p_titulo => 'Volver a conversar', p_lecturas => array['RUT 1', 'RUT 2', 'RUT 3'],
    p_empieza => current_date, p_dias => array[1, 2, 3, 4, 5, 6, 7]::smallint[], p_comparto => true,
    p_guia => 32::smallint, p_nombre => p_nombre);
$$;
create or replace function pg_temp.nombres50(p_cual int) returns text language sql as $$
  select string_agg(coalesce(display_name, '—'), '|' order by joined_at, user_id)
    from public.group_reading_members where reading_id = pg_temp.lectura50(p_cual);
$$;

-- ── Lo de dentro no se llama desde fuera ─────────────────────────────────

select pg_temp.debe50('las de dentro no se llaman desde fuera',
  (select count(*) = 3 and not bool_or(has_function_privilege('authenticated', oid, 'execute')
                                       or has_function_privilege('anon', oid, 'execute'))
     from pg_proc where pronamespace = 'public'::regnamespace
      and proname in ('fn_quitar_el_nombre_al_salir', 'fn_codigo_de_lectura', 'fn_hay_que_no_juntar')));
select pg_temp.debe50('y las de fuera, solo con sesión, y una de cada',
  (select count(*) = 7 and bool_and(has_function_privilege('authenticated', oid, 'execute'))
          and not bool_or(has_function_privilege('anon', oid, 'execute'))
     from pg_proc where pronamespace = 'public'::regnamespace
      and proname in ('crear_lectura_en_grupo', 'lecturas_sin_iglesia', 'lectura_por_codigo',
                      'unirse_a_lectura', 'ponerme_nombre_en_lectura', 'sacar_de_lectura',
                      'avisar_de_lectura')));
select pg_temp.debe50('el nombre se lee, y solo se escribe con su función',
  has_column_privilege('authenticated', 'public.group_reading_members', 'display_name', 'select')
  and not has_any_column_privilege('authenticated', 'public.group_reading_members', 'insert, update')
  and not has_any_column_privilege('anon', 'public.group_reading_members', 'select'));

-- ── Empezarla ────────────────────────────────────────────────────────────

set role authenticated;
select pg_temp.soy50(1);
select set_config('prueba.codigo50', pg_temp.empieza50(1, '  Persona Uno '), false);
select pg_temp.debe50('tiene su código', current_setting('prueba.codigo50') ~ '^[A-HJKMNP-Z2-9]{8}$');
select pg_temp.debe50('se ve, sin iglesia y con quién la organiza',
  (select count(*) = 1 and bool_and(church_id is null and audience = 'invited' and guide_number = 32
     and organizer_name = 'Persona Uno' and participates and shares_progress and people = 1
     and join_code = current_setting('prueba.codigo50'))
     from public.lecturas_sin_iglesia()));
select pg_temp.debe50('una versión de antes no la recibe', not exists (select 1 from public.lecturas_en_grupo()));
select pg_temp.debe50('repetirla no hace otra',
  pg_temp.empieza50(1, 'Persona Uno') = current_setting('prueba.codigo50')
  and (select count(*) = 1 from public.lecturas_sin_iglesia()));
select pg_temp.da50('22023', 'sin decir un nombre', $$select pg_temp.empieza50(2, null)$$);
select pg_temp.da50('22023', 'con uno en blanco', $$select pg_temp.empieza50(2, E' \t ')$$);
select pg_temp.da50('42501', 'para toda la iglesia, sin iglesia', $$select pg_temp.empieza50(2, 'Uno', 'church')$$);
select pg_temp.da50('42501', 'para un grupo, sin grupo', $$select pg_temp.empieza50(2, 'Uno', 'group')$$);
select pg_temp.da50('42501', 'en una iglesia en la que no se está',
  $$select pg_temp.empieza50(2, 'Uno', 'invited', '50000000-0000-4000-8000-0000000000a1')$$);
select pg_temp.da50('42501', 'sin decir para quién', $$select pg_temp.empieza50(2, 'Uno', null)$$);
reset role;
select pg_temp.da50('23514', 'la tabla tampoco admite otra cosa sin iglesia',
  $$update public.group_readings set audience = 'church', join_code = null where id = pg_temp.lectura50(1)$$);

-- ── Entrar ───────────────────────────────────────────────────────────────

set role authenticated;
select pg_temp.soy50(2);
select pg_temp.debe50('sin el código no se sabe que está', not exists (select 1 from public.lecturas_sin_iglesia())
  and not exists (select 1 from public.group_readings)
  and not exists (select 1 from public.group_reading_members));
select pg_temp.debe50('con él, se ve quién invita y que se puede entrar',
  (select belongs and church_name is null and church_slug is null and church_id is null
          and organizer_name = 'Persona Uno' and not participates and people = 1 and goals = '[]'
     from public.lectura_por_codigo(lower(current_setting('prueba.codigo50')))));
select pg_temp.debe50('uno que no existe no dice nada', not exists (select 1 from public.lectura_por_codigo('AAAAAAAA')));
select pg_temp.da50('PT404', 'entró sin código', $$select public.unirse_a_lectura(pg_temp.lectura50(1), null, true, 'Dos')$$);
select pg_temp.da50('PT404', 'entró con otro',
  $$select public.unirse_a_lectura(pg_temp.lectura50(1), 'AAAAAAAA', true, 'Dos')$$);
select pg_temp.da50('22023', 'entró sin decir su nombre',
  $$select public.unirse_a_lectura(pg_temp.lectura50(1), current_setting('prueba.codigo50'), true)$$);
select public.unirse_a_lectura(pg_temp.lectura50(1), current_setting('prueba.codigo50'), true, ' Persona Dos ');
select pg_temp.debe50('dentro, se ven los dos nombres', pg_temp.nombres50(1) = 'Persona Uno|Persona Dos');
select public.unirse_a_lectura(pg_temp.lectura50(1), null, true);
select public.unirse_a_lectura(pg_temp.lectura50(1), null, true, 'Otro');
select pg_temp.debe50('volver a pasar no borra el nombre ni lo cambia', pg_temp.nombres50(1) like '%|Persona Dos');
select public.ponerme_nombre_en_lectura(pg_temp.lectura50(1), repeat('x', 100));
select pg_temp.debe50('con otro, se cambia, y se queda en lo que cabe',
  (select length(display_name) = 80 from public.group_reading_members where user_id = pg_temp.persona50(2)));
select public.ponerme_nombre_en_lectura(pg_temp.lectura50(1), ' Persona Dos ');
select pg_temp.debe50('y solo el suyo', pg_temp.nombres50(1) = 'Persona Uno|Persona Dos');
select pg_temp.da50('22023', 'se quedó sin nombre',
  $$select public.ponerme_nombre_en_lectura(pg_temp.lectura50(1), '  ')$$);
select pg_temp.soy50(9);
select pg_temp.da50('PT404', 'se puso nombre quien no está',
  $$select public.ponerme_nombre_en_lectura(pg_temp.lectura50(1), 'Nueve')$$);
select pg_temp.debe50('quien no está dentro no ve nada',
  not exists (select 1 from public.group_reading_members) and not exists (select 1 from public.lecturas_sin_iglesia()));

-- ── Leerla: lo mismo que en una iglesia ──────────────────────────────────

select pg_temp.soy50(1);
select public.poner_objetivo(pg_temp.lectura50(1), 1, 'Caminar un rato los dos');
select public.renombrar_lectura(pg_temp.lectura50(1), 'Lo nuestro');
select pg_temp.soy50(2);
select pg_temp.debe50('el objetivo y el nombre llegan',
  (select title = 'Lo nuestro' and goals -> 0 ->> 'goal' = 'Caminar un rato los dos' from public.lecturas_sin_iglesia()));
select public.marcar_objetivos(pg_temp.lectura50(1), array[1]);
select pg_temp.soy50(1);
select pg_temp.debe50('y que lo ha cumplido', exists (select 1 from public.group_reading_goal_marks
  where user_id = pg_temp.persona50(2) and week = 1));

-- ── Avisar del nombre ────────────────────────────────────────────────────

select pg_temp.soy50(3);
select pg_temp.da50('PT404', 'avisó quien no participa',
  $$select public.avisar_de_lectura(pg_temp.lectura50(1), 'hate')$$);
select pg_temp.soy50(2);
select public.avisar_de_lectura(pg_temp.lectura50(1), 'hate');
reset role;
select pg_temp.debe50('el aviso dice de quién y de cuál',
  (select count(*) = 1 and bool_and(reported_user_id = pg_temp.persona50(1) and shared_via = 'reading'
     and shared_via_id = pg_temp.lectura50(1)) from public.abuse_reports
    where reporter_user_id = pg_temp.persona50(2)));
set role authenticated;

-- ── Sacar a alguien ──────────────────────────────────────────────────────

select pg_temp.soy50(3);
select public.unirse_a_lectura(pg_temp.lectura50(1), current_setting('prueba.codigo50'), true, 'Persona Tres');
select public.marcar_objetivos(pg_temp.lectura50(1), array[1]);
select pg_temp.da50('42501', 'sacó quien no organiza',
  $$select public.sacar_de_lectura(pg_temp.lectura50(1), pg_temp.persona50(2))$$);
select pg_temp.soy50(4);
select pg_temp.da50('PT404', 'sacó quien no está',
  $$select public.sacar_de_lectura(pg_temp.lectura50(1), pg_temp.persona50(2))$$);
select pg_temp.soy50(1);
select pg_temp.da50('42501', 'se sacó a sí', $$select public.sacar_de_lectura(pg_temp.lectura50(1), pg_temp.persona50(1))$$);
select public.sacar_de_lectura(pg_temp.lectura50(1), pg_temp.persona50(4));
select pg_temp.debe50('a quien no estaba no cambia nada',
  (select join_code = current_setting('prueba.codigo50') from public.lecturas_sin_iglesia()));
select public.sacar_de_lectura(pg_temp.lectura50(1), pg_temp.persona50(3));
select pg_temp.debe50('sale, y el código es otro',
  pg_temp.nombres50(1) = 'Persona Uno|Persona Dos'
  and (select join_code <> current_setting('prueba.codigo50') and people = 2 from public.lecturas_sin_iglesia()));
reset role;
select pg_temp.debe50('no queda su nombre ni lo que compartía',
  (select display_name is null and left_at is not null from public.group_reading_members
    where reading_id = pg_temp.lectura50(1) and user_id = pg_temp.persona50(3))
  and not exists (select 1 from public.group_reading_goal_marks where user_id = pg_temp.persona50(3)));
set role authenticated;
select pg_temp.soy50(3);
select pg_temp.debe50('ya no la ve, ni con el código que tenía',
  not exists (select 1 from public.lecturas_sin_iglesia())
  and not exists (select 1 from public.lectura_por_codigo(current_setting('prueba.codigo50'))));
select pg_temp.da50('PT404', 'volvió a entrar',
  $$select public.unirse_a_lectura(pg_temp.lectura50(1), current_setting('prueba.codigo50'), true, 'Persona Tres')$$);

-- Con el nuevo, si se le vuelve a dar, sí.
select pg_temp.soy50(1);
select set_config('prueba.codigo50', (select join_code from public.lecturas_sin_iglesia()), false);
select pg_temp.soy50(3);
select pg_temp.da50('22023', 'volvió con el nombre de antes sin decirlo',
  $$select public.unirse_a_lectura(pg_temp.lectura50(1), current_setting('prueba.codigo50'), true)$$);
select public.unirse_a_lectura(pg_temp.lectura50(1), current_setting('prueba.codigo50'), false, 'Tres');
select pg_temp.debe50('con el nuevo, vuelve', pg_temp.nombres50(1) like '%Tres%');

-- ── Quienes se han separado ──────────────────────────────────────────────

select pg_temp.soy50(2);
select public.dejar_de_recibir_de_lectura(pg_temp.lectura50(1), pg_temp.persona50(3));
select pg_temp.soy50(3);
select pg_temp.debe50('dentro, el código sigue siendo el suyo',
  (select participates from public.lectura_por_codigo(current_setting('prueba.codigo50'))));
select public.salir_de_lectura(pg_temp.lectura50(1));
select pg_temp.debe50('fuera, no la junta', not exists (select 1 from public.lectura_por_codigo(current_setting('prueba.codigo50'))));
select pg_temp.da50('PT404', 'entró donde está quien se ha separado',
  $$select public.unirse_a_lectura(pg_temp.lectura50(1), current_setting('prueba.codigo50'), true, 'Tres')$$);

-- ── Treinta, y no más ────────────────────────────────────────────────────

reset role;
do $$
begin
  for n in 10..37 loop
    perform pg_temp.soy50(n);
    perform public.unirse_a_lectura(pg_temp.lectura50(1), current_setting('prueba.codigo50'), true, 'Persona ' || n);
  end loop;
end $$;
set role authenticated;
select pg_temp.soy50(38);
select pg_temp.da50('PT409', 'entró la treinta y una',
  $$select public.unirse_a_lectura(pg_temp.lectura50(1), current_setting('prueba.codigo50'), true, 'Persona 38')$$);
select pg_temp.soy50(37);
select public.compartir_mi_avance(pg_temp.lectura50(1), false);
select public.unirse_a_lectura(pg_temp.lectura50(1), null, true);
select public.ponerme_nombre_en_lectura(pg_temp.lectura50(1), 'La última');
select pg_temp.debe50('quien ya estaba sigue pudiendo cambiar lo suyo', pg_temp.nombres50(1) like '%La última%');

-- ── Pasarla, terminarla y salir ──────────────────────────────────────────

select pg_temp.soy50(1);
select public.salir_de_lectura(pg_temp.lectura50(1));
select pg_temp.soy50(2);
select pg_temp.debe50('la organiza otra, y se dice cómo se llama',
  (select organizer_user_id <> pg_temp.persona50(1) and organizer_name is not null from public.lecturas_sin_iglesia()));
reset role;
select pg_temp.debe50('de quien salió no queda el nombre',
  (select display_name is null from public.group_reading_members
    where reading_id = pg_temp.lectura50(1) and user_id = pg_temp.persona50(1)));
-- Al eliminar la cuenta se sale de todas, también de estas.
select public.fn_sacar_de_lecturas(pg_temp.persona50(2), null, null);
select pg_temp.debe50('ni de quien elimina su cuenta',
  (select display_name is null and left_at is not null from public.group_reading_members
    where reading_id = pg_temp.lectura50(1) and user_id = pg_temp.persona50(2)));

-- ── En una iglesia, como siempre ─────────────────────────────────────────

set role authenticated;
select pg_temp.soy50(6);
select set_config('prueba.codigo50', pg_temp.empieza50(5, 'Otro nombre', 'invited', '50000000-0000-4000-8000-0000000000a1'), false);
select pg_temp.debe50('el nombre es el de la iglesia, y va con las de siempre',
  pg_temp.nombres50(5) = '—' and not exists (select 1 from public.lecturas_sin_iglesia())
  and (select count(*) = 1 from public.lecturas_en_grupo()));
select pg_temp.soy50(4);
select pg_temp.debe50('quien no es de ella sabe de cuál es, y no más',
  (select not belongs and church_name = 'Iglesia cincuenta' and id is null and organizer_name is null
     from public.lectura_por_codigo(current_setting('prueba.codigo50'))));
select pg_temp.da50('PT404', 'entró sin ser de la iglesia',
  $$select public.unirse_a_lectura(pg_temp.lectura50(5), current_setting('prueba.codigo50'), true, 'Cuatro')$$);
select pg_temp.soy50(7);
select public.unirse_a_lectura(pg_temp.lectura50(5), current_setting('prueba.codigo50'), true, 'Otro más');
select pg_temp.debe50('y quien es, entra con el suyo', pg_temp.nombres50(5) = '—|—');
select pg_temp.da50('PT404', 'se puso otro nombre dentro de la iglesia',
  $$select public.ponerme_nombre_en_lectura(pg_temp.lectura50(5), 'Otro más')$$);
select pg_temp.soy50(6);
select public.sacar_de_lectura(pg_temp.lectura50(5), pg_temp.persona50(7));
select pg_temp.debe50('de una con invitación también se saca',
  (select people = 1 and join_code <> current_setting('prueba.codigo50') from public.lecturas_en_grupo()));
select pg_temp.soy50(9);
select pg_temp.empieza50(6, null, 'church', '50000000-0000-4000-8000-0000000000a1');
select pg_temp.soy50(7);
select public.unirse_a_lectura(pg_temp.lectura50(6));
select pg_temp.soy50(9);
select pg_temp.da50('42501', 'sacó de una de toda la iglesia',
  $$select public.sacar_de_lectura(pg_temp.lectura50(6), pg_temp.persona50(7))$$);

-- Con la iglesia suspendida, las que no son de ninguna siguen.
reset role;
update public.churches set status = 'suspended' where id = '50000000-0000-4000-8000-0000000000a1';
set role authenticated;
select pg_temp.soy50(6);
select pg_temp.da50('PT403', 'cambió el nombre con la iglesia suspendida',
  $$select public.renombrar_lectura(pg_temp.lectura50(5), 'Otro')$$);
select pg_temp.empieza50(7, 'Seis');
select public.renombrar_lectura(pg_temp.lectura50(7), 'En casa');
select pg_temp.debe50('la de casa se cambia', (select title = 'En casa' from public.lecturas_sin_iglesia()));

-- A quien se le ha suspendido compartir, tampoco aquí.
reset role;
insert into public.sharing_suspensions (user_id) values (pg_temp.persona50(41));
select set_config('prueba.codigo50', join_code, false) from public.group_readings where id = pg_temp.lectura50(7);
set role authenticated;
select pg_temp.soy50(41);
select pg_temp.da50('PT403', 'empezó una con lo de compartir suspendido', $$select pg_temp.empieza50(8, 'Nombre')$$);
select pg_temp.da50('PT403', 'entró en una con lo de compartir suspendido',
  $$select public.unirse_a_lectura(pg_temp.lectura50(7), current_setting('prueba.codigo50'), true, 'Nombre')$$);
select pg_temp.da50('PT403', 'se puso un nombre con lo de compartir suspendido',
  $$select public.ponerme_nombre_en_lectura(pg_temp.lectura50(7), 'Nombre')$$);

reset role;
