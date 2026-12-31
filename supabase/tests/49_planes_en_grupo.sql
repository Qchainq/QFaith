-- Los planes guiados en grupo y el objetivo de cada semana (migración 0049).

\set ON_ERROR_STOP on

reset role;

-- La uno lidera y no participa. Dos, tres y cuatro son del grupo. La cinco es de otra iglesia.
insert into auth.users (id, email)
  select ('49000000-0000-4000-8000-00000000000' || n)::uuid, 'persona-49-' || n || '@ejemplo.invalid'
    from generate_series(1, 5) n;
insert into public.churches (id, name, slug) values
  ('49000000-0000-4000-8000-0000000000a1', 'Iglesia cuarenta y nueve', 'iglesia-cuarenta-y-nueve'),
  ('49000000-0000-4000-8000-0000000000a2', 'La otra', 'la-otra-cuarenta-y-nueve');
insert into public.church_memberships (church_id, user_id, role, membership_status, display_name)
  select ('49000000-0000-4000-8000-0000000000a' || case n when 5 then 2 else 1 end)::uuid,
         ('49000000-0000-4000-8000-00000000000' || n)::uuid,
         case n when 1 then 'leader' else 'member' end::public.church_role, 'active', 'Persona ' || n
    from generate_series(1, 5) n;
insert into public.church_groups (id, church_id, name, group_type) values
  ('49000000-0000-4000-8000-0000000000b1', '49000000-0000-4000-8000-0000000000a1', 'El grupo', 'grupo');
insert into public.group_memberships (group_id, user_id, status)
  select '49000000-0000-4000-8000-0000000000b1', ('49000000-0000-4000-8000-00000000000' || n)::uuid, 'active'
    from generate_series(2, 4) n;

create or replace function pg_temp.persona49(p_quien int) returns uuid language sql as $$
  select ('49000000-0000-4000-8000-00000000000' || p_quien)::uuid;
$$;
create or replace function pg_temp.soy49(p_quien int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', pg_temp.persona49(p_quien)::text, false);
$$;
create or replace function pg_temp.lectura49(p_cual int) returns uuid language sql as $$
  select ('49000000-0000-4000-8000-0000000001' || lpad(p_cual::text, 2, '0'))::uuid;
$$;
create or replace function pg_temp.debe49(p_que text, p_bien boolean) returns void
language plpgsql as $$
begin
  if p_bien is not true then
    raise exception 'No se cumple: %', p_que;
  end if;
end $$;
create or replace function pg_temp.da49(p_codigo text, p_que text, p_sql text) returns void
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
/** Veintiún días: tres semanas en un plan guiado. */
create or replace function pg_temp.propone49(p_cual int, p_guia int, p_dias smallint[]) returns void
language sql as $$
  select public.crear_lectura_en_grupo(
    p_id => pg_temp.lectura49(p_cual), p_alcance => 'group', p_iglesia => null,
    p_grupo => '49000000-0000-4000-8000-0000000000b1', p_titulo => 'Una vida de oración',
    p_lecturas => (select array_agg('MAT ' || n order by n) from generate_series(1, 21) n),
    p_empieza => current_date, p_dias => p_dias, p_comparto => true, p_guia => p_guia::smallint);
$$;
create or replace function pg_temp.objetivos49(p_cual int) returns text language sql as $$
  select string_agg((uno ->> 'week') || '=' || (uno ->> 'goal'), '|')
    from public.lecturas_en_grupo() l, jsonb_array_elements(l.goals) uno
   where l.id = pg_temp.lectura49(p_cual);
$$;
create or replace function pg_temp.cumplidas49(p_cual int, p_quien int) returns text
language sql as $$
  select coalesce(string_agg(week::text, ',' order by week), '')
    from public.group_reading_goal_marks
   where reading_id = pg_temp.lectura49(p_cual) and user_id = pg_temp.persona49(p_quien);
$$;

-- ── Lo de dentro no se llama desde fuera ─────────────────────────────────

select pg_temp.debe49('las de dentro no se llaman desde fuera',
  (select count(*) = 4 and not bool_or(has_function_privilege('authenticated', oid, 'execute')
                                       or has_function_privilege('anon', oid, 'execute'))
     from pg_proc where pronamespace = 'public'::regnamespace
      and proname in ('fn_semanas_de_lectura', 'fn_fichas_de_lectura',
                      'fn_al_dejar_de_contar_lo_cumplido', 'fn_al_retirar_los_objetivos')));
select pg_temp.debe49('y las de fuera, solo con sesión, y una de cada',
  (select count(*) = 7 and bool_and(has_function_privilege('authenticated', oid, 'execute'))
          and not bool_or(has_function_privilege('anon', oid, 'execute'))
     from pg_proc where pronamespace = 'public'::regnamespace
      and proname in ('crear_lectura_en_grupo', 'lecturas_en_grupo', 'lectura_por_codigo',
                      'poner_objetivo', 'marcar_objetivos', 'desmarcar_objetivo',
                      'avisar_de_objetivo')));
select pg_temp.debe49('las tablas solo se leen, y quién escribió un objetivo no',
  not has_any_column_privilege('authenticated', 'public.group_reading_goals', 'insert, update')
  and not has_table_privilege('authenticated', 'public.group_reading_goals', 'delete')
  and not has_any_column_privilege('authenticated', 'public.group_reading_goal_marks', 'insert, update')
  and not has_table_privilege('authenticated', 'public.group_reading_goal_marks', 'delete')
  and not has_column_privilege('authenticated', 'public.group_reading_goals', 'author_user_id', 'select')
  and not has_any_column_privilege('anon', 'public.group_reading_goals', 'select')
  and not has_any_column_privilege('anon', 'public.group_reading_goal_marks', 'select'));

-- ── Cuántas semanas ──────────────────────────────────────────────────────

-- Lo mismo que `cuantasSemanas` en `models/guia.ts`.
select pg_temp.debe49(lecturas || ' lecturas, con guía ' || coalesce(guia, 0) || ' y ' || cuantos || ' días',
  public.fn_semanas_de_lectura(lecturas, guia::smallint,
    (select array_agg(n::smallint) from generate_series(1, cuantos) n)) = semanas)
  from (values (21, 19, 7, 3), (21, 19, 5, 3), (10, 19, 7, 1), (11, 19, 7, 2), (3, 19, 7, 1),
               (21, null::int, 5, 4), (22, null, 5, 4), (23, null, 5, 5), (4, null, 1, 4))
       casos (lecturas, guia, cuantos, semanas);

-- ── Proponer uno guiado ──────────────────────────────────────────────────

set role authenticated;
select pg_temp.soy49(2);
select pg_temp.propone49(1, 19, array[1, 2, 3, 4, 5, 6, 7]::smallint[]);
select pg_temp.debe49('se sabe qué plan es, y sigue llevando sus capítulos',
  (select guide_number = 19 and readings[1] = 'MAT 1' and goals = '[]'
     from public.lecturas_en_grupo() where id = pg_temp.lectura49(1)));
select pg_temp.da49('23514', 'un plan que no puede ser',
  $$select pg_temp.propone49(9, 0, array[1]::smallint[])$$);
-- Una versión de antes no manda qué plan es.
select public.crear_lectura_en_grupo(
  p_id => pg_temp.lectura49(2), p_alcance => 'group', p_iglesia => null,
  p_grupo => '49000000-0000-4000-8000-0000000000b1', p_titulo => 'Rut', p_lecturas => array['RUT 1', 'RUT 2'],
  p_empieza => current_date, p_dias => array[1, 3]::smallint[], p_comparto => false);
select pg_temp.debe49('sin decirlo, es por capítulos',
  (select guide_number is null from public.lecturas_en_grupo() where id = pg_temp.lectura49(2)));

-- ── Quién pone el objetivo, y quién lo ve ────────────────────────────────

select public.poner_objetivo(pg_temp.lectura49(1), 1, '  Orar cada día por alguien del grupo ');
select public.poner_objetivo(pg_temp.lectura49(1), 3, 'Contar una respuesta');
select pg_temp.debe49('quedan los dos, en su orden',
  pg_temp.objetivos49(1) = '1=Orar cada día por alguien del grupo|3=Contar una respuesta');
select pg_temp.da49('22023', 'una semana que no hay', $$select public.poner_objetivo(pg_temp.lectura49(1), 4, 'x')$$);
select pg_temp.da49('22023', 'ninguna semana', $$select public.poner_objetivo(pg_temp.lectura49(1), null, 'x')$$);
select pg_temp.da49('23514', 'uno que no cabe',
  $$select public.poner_objetivo(pg_temp.lectura49(1), 2, repeat('x', 201))$$);

select pg_temp.soy49(3);
select pg_temp.debe49('quien no participa ve la ficha, y no que hay objetivos',
  (select goals = '[]' and guide_number = 19 from public.lecturas_en_grupo() where id = pg_temp.lectura49(1))
  and not exists (select 1 from public.group_reading_goals));
select pg_temp.da49('PT404', 'lo cambió quien no participa',
  $$select public.poner_objetivo(pg_temp.lectura49(1), 1, 'Lo que yo diga')$$);
select pg_temp.soy49(1);
select pg_temp.debe49('quien lidera la iglesia tampoco los ve',
  (select goals = '[]' from public.lecturas_en_grupo() where id = pg_temp.lectura49(1))
  and not exists (select 1 from public.group_reading_goals));
select pg_temp.soy49(5);
select pg_temp.debe49('ni quien es de otra iglesia', not exists (select 1 from public.group_reading_goals));

select pg_temp.soy49(3);
select public.unirse_a_lectura(pg_temp.lectura49(1), null, true);
select pg_temp.debe49('al unirse los ve', pg_temp.objetivos49(1) like '1=Orar%' and
  (select count(*) = 2 from public.group_reading_goals));
select pg_temp.da49('42501', 'lo cambió quien no organiza',
  $$select public.poner_objetivo(pg_temp.lectura49(1), 1, 'Lo que yo diga')$$);
select pg_temp.da49('42501', 'lo quitó quien no organiza',
  $$select public.poner_objetivo(pg_temp.lectura49(1), 1, null)$$);
select pg_temp.da49('42501', 'se leyó quién lo escribió',
  'select author_user_id from public.group_reading_goals');
select pg_temp.da49('42501', 'se escribió sin la función',
  $$update public.group_reading_goals set goal = 'x'$$);

-- ── Haberlo cumplido ─────────────────────────────────────────────────────

select public.marcar_objetivos(pg_temp.lectura49(1), array[1, 2, 2]);
select public.marcar_objetivos(pg_temp.lectura49(1), array[1]);
select pg_temp.debe49('apuntadas, una vez cada una', pg_temp.cumplidas49(1, 3) = '1,2');
select pg_temp.da49('22023', 'una semana que no hay', 'select public.marcar_objetivos(pg_temp.lectura49(1), array[1, 4])');
select pg_temp.da49('22023', 'una sin número', 'select public.marcar_objetivos(pg_temp.lectura49(1), array[null]::integer[])');
select pg_temp.da49('22023', 'nada', 'select public.marcar_objetivos(pg_temp.lectura49(1), null)');
select pg_temp.da49('42501', 'se apuntó por otra persona',
  $$insert into public.group_reading_goal_marks values (pg_temp.lectura49(1), pg_temp.persona49(2), 1)$$);
select public.desmarcar_objetivo(pg_temp.lectura49(1), 2), public.desmarcar_objetivo(pg_temp.lectura49(1), 2);
select pg_temp.debe49('se desdice, y repetirlo no es un error', pg_temp.cumplidas49(1, 3) = '1');

select pg_temp.soy49(2);
select pg_temp.debe49('quien participa lo ve', pg_temp.cumplidas49(1, 3) = '1');
select public.desmarcar_objetivo(pg_temp.lectura49(1), 1);
select pg_temp.debe49('desdecirse es de cada cual', pg_temp.cumplidas49(1, 3) = '1');
select pg_temp.soy49(4);
select pg_temp.debe49('quien no participa, no', pg_temp.cumplidas49(1, 3) = '');
select pg_temp.da49('PT404', 'lo apuntó quien no participa', 'select public.marcar_objetivos(pg_temp.lectura49(1), array[1])');
select public.unirse_a_lectura(pg_temp.lectura49(1));
select pg_temp.da49('PT412', 'lo apuntó quien no comparte su avance',
  'select public.marcar_objetivos(pg_temp.lectura49(1), array[1])');
select pg_temp.soy49(1);
select pg_temp.debe49('quien lidera tampoco lo ve', not exists (select 1 from public.group_reading_goal_marks));

-- De quien no se quiere recibir, no se ve.
select pg_temp.soy49(4);
select public.dejar_de_recibir_de_lectura(pg_temp.lectura49(1), pg_temp.persona49(3));
select pg_temp.debe49('ni lo de quien no se quiere recibir', pg_temp.cumplidas49(1, 3) = '');

-- Dejar de compartir lo borra, por las dos puertas.
select pg_temp.soy49(3);
select public.compartir_mi_avance(pg_temp.lectura49(1), false);
reset role;
select pg_temp.debe49('al dejar de compartir, no queda', pg_temp.cumplidas49(1, 3) = '');
set role authenticated;
select public.compartir_mi_avance(pg_temp.lectura49(1), true);
select public.marcar_objetivos(pg_temp.lectura49(1), array[1]);
select public.unirse_a_lectura(pg_temp.lectura49(1), null, false);
reset role;
select pg_temp.debe49('tampoco si se dice al volver a entrar', pg_temp.cumplidas49(1, 3) = '');
set role authenticated;
select public.compartir_mi_avance(pg_temp.lectura49(1), true);
select public.marcar_objetivos(pg_temp.lectura49(1), array[1, 3]);
select public.salir_de_lectura(pg_temp.lectura49(1));
reset role;
select pg_temp.debe49('al salir, no queda', pg_temp.cumplidas49(1, 3) = '');
set role authenticated;
select pg_temp.debe49('y ya no se ven los objetivos', not exists (select 1 from public.group_reading_goals));

-- ── Avisar de uno ────────────────────────────────────────────────────────

select public.unirse_a_lectura(pg_temp.lectura49(1));
select set_config('prueba.objetivo49',
  (select id::text from public.group_reading_goals where week = 1), false);
select public.avisar_de_objetivo(current_setting('prueba.objetivo49')::uuid, 'hate');
select public.avisar_de_objetivo(current_setting('prueba.objetivo49')::uuid, 'harassment');
select pg_temp.soy49(2);
select pg_temp.da49('PT404', 'se avisó del propio',
  $$select public.avisar_de_objetivo(current_setting('prueba.objetivo49')::uuid, 'hate')$$);
select public.poner_objetivo(pg_temp.lectura49(1), 1, '   ');
select pg_temp.debe49('se quita dejándolo vacío, y vale el del plan', pg_temp.objetivos49(1) = '3=Contar una respuesta');
select pg_temp.soy49(4);
select public.avisar_de_objetivo(current_setting('prueba.objetivo49')::uuid, 'hate');
select pg_temp.soy49(5);
select pg_temp.da49('PT404', 'avisó quien no participa',
  $$select public.avisar_de_objetivo(current_setting('prueba.objetivo49')::uuid, 'hate')$$);
reset role;
select pg_temp.debe49('dos avisos, de quien lo escribió, y sin el texto',
  (select count(*) = 2 and bool_and(reported_user_id = pg_temp.persona49(2) and shared_via = 'reading'
                                    and shared_via_id = pg_temp.lectura49(1))
     from public.abuse_reports where content_type = 'group_goal'));

-- Quitado hace más de un mes, espera a que se mire.
update public.group_reading_goals set deleted_at = now() - interval '31 days' where week = 1;
select public.fn_limpiar_comparticiones();
select pg_temp.debe49('sin mirar, se queda', exists (select 1 from public.group_reading_goals where week = 1));
update public.abuse_reports set reviewed_at = now() where content_type = 'group_goal';
select public.fn_limpiar_comparticiones();
select pg_temp.debe49('mirado, se va, y los demás no',
  (select array_agg(week) = array[3::smallint] from public.group_reading_goals));

-- ── Volver a ponerlo, y lo que no se puede ───────────────────────────────

set role authenticated;
select pg_temp.soy49(2);
select public.poner_objetivo(pg_temp.lectura49(1), 1, 'Otro');
select public.poner_objetivo(pg_temp.lectura49(1), 1, null);
select public.poner_objetivo(pg_temp.lectura49(1), 1, 'Otro');
select pg_temp.debe49('el que se quitó se vuelve a poner', pg_temp.objetivos49(1) like '1=Otro|%');

reset role;
update public.churches set status = 'suspended' where id = '49000000-0000-4000-8000-0000000000a1';
set role authenticated;
select pg_temp.da49('PT403', 'lo cambió con la iglesia suspendida',
  $$select public.poner_objetivo(pg_temp.lectura49(1), 1, 'Más')$$);
select public.poner_objetivo(pg_temp.lectura49(1), 1, null);
select pg_temp.debe49('y quitarlo sí se puede', pg_temp.objetivos49(1) = '3=Contar una respuesta');
reset role;
update public.churches set status = 'active' where id = '49000000-0000-4000-8000-0000000000a1';

set role authenticated;
select public.marcar_objetivos(pg_temp.lectura49(1), array[1]);
select public.terminar_lectura(pg_temp.lectura49(1));
select pg_temp.da49('PT410', 'lo cambió en una terminada',
  $$select public.poner_objetivo(pg_temp.lectura49(1), 1, 'Más')$$);
select pg_temp.debe49('en una terminada sigue lo que se cumplió', pg_temp.cumplidas49(1, 2) = '1');
select public.retirar_lectura(pg_temp.lectura49(1));
reset role;
select pg_temp.debe49('retirada, no queda', not exists (select 1 from public.group_reading_goal_marks));

-- Con un aviso por mirar, la lectura tampoco se borra. Sin él, sí, y con ella lo suyo.
update public.abuse_reports set reviewed_at = null where content_type = 'group_goal';
update public.group_readings set deleted_at = now() - interval '31 days' where id = pg_temp.lectura49(1);
select public.fn_limpiar_comparticiones();
select pg_temp.debe49('espera a que se mire', exists (select 1 from public.group_readings where id = pg_temp.lectura49(1)));
update public.abuse_reports set reviewed_at = now() where content_type = 'group_goal';
select public.fn_limpiar_comparticiones();
select pg_temp.debe49('y después se va entera',
  not exists (select 1 from public.group_readings where id = pg_temp.lectura49(1))
  and not exists (select 1 from public.group_reading_goals));

-- Con el código también se sabe qué plan es, y no qué objetivos hay.
set role authenticated;
select pg_temp.soy49(2);
select set_config('prueba.codigo49', (select join_code from public.crear_lectura_en_grupo(
  pg_temp.lectura49(3), 'invited', '49000000-0000-4000-8000-0000000000a1', null, 'Volver a empezar',
  array['LUK 15'], current_date, array[1]::smallint[], false, 24::smallint)), false);
select public.poner_objetivo(pg_temp.lectura49(3), 1, 'Llamar a alguien');
select pg_temp.soy49(4);
select pg_temp.debe49('por su código',
  (select guide_number = 24 and goals = '[]'
     from public.lectura_por_codigo(current_setting('prueba.codigo49'))));

reset role;
