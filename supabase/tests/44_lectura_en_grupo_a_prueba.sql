-- La lectura en grupo, hablando con el servidor sin la aplicación (migración 0044).

\set ON_ERROR_STOP on

reset role;

-- La uno administra. La dos lidera. Tres y cuatro son de la iglesia y del grupo; la cinco, de la
-- iglesia. La seis lidera y no participa en nada.
insert into auth.users (id, email)
  select ('44000000-0000-4000-8000-00000000000' || n)::uuid, 'persona-44-' || n || '@ejemplo.invalid'
    from generate_series(1, 6) n;
insert into public.churches (id, name, slug) values
  ('44000000-0000-4000-8000-0000000000a1', 'Iglesia cuarenta y cuatro', 'iglesia-cuarenta-y-cuatro');
insert into public.church_memberships (id, church_id, user_id, role, membership_status, display_name)
  select ('44000000-0000-4000-8000-00000000001' || n)::uuid, '44000000-0000-4000-8000-0000000000a1',
         ('44000000-0000-4000-8000-00000000000' || n)::uuid,
         case n when 1 then 'administrator' when 2 then 'leader' when 6 then 'leader'
                else 'member' end::public.church_role, 'active', 'Persona ' || n
    from generate_series(1, 6) n;
insert into public.church_groups (id, church_id, name, group_type) values
  ('44000000-0000-4000-8000-0000000000b1', '44000000-0000-4000-8000-0000000000a1', 'El grupo', 'grupo');
insert into public.group_memberships (group_id, user_id, status)
  select '44000000-0000-4000-8000-0000000000b1', ('44000000-0000-4000-8000-00000000000' || n)::uuid, 'active'
    from unnest(array[3, 4]) n;

create or replace function pg_temp.persona44(p_quien int) returns uuid language sql as $$
  select ('44000000-0000-4000-8000-00000000000' || p_quien)::uuid;
$$;
create or replace function pg_temp.soy44(p_quien int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', pg_temp.persona44(p_quien)::text, false);
$$;
create or replace function pg_temp.lectura44(p_cual int) returns uuid language sql as $$
  select ('44000000-0000-4000-8000-0000000001' || lpad(p_cual::text, 2, '0'))::uuid;
$$;
create or replace function pg_temp.debe44(p_que text, p_bien boolean) returns void
language plpgsql as $$
begin
  if p_bien is not true then
    raise exception 'No se cumple: %', p_que;
  end if;
end $$;
create or replace function pg_temp.da44(p_codigo text, p_que text, p_sql text) returns void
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
/** Cuarenta lecturas, una al día salvo que se diga otra cosa, desde hoy. Devuelve el código. */
create or replace function pg_temp.propone44(
  p_cual int, p_alcance text, p_dias smallint[] default array[1, 2, 3, 4, 5, 6, 7]::smallint[],
  p_empieza date default (now() at time zone 'utc')::date
) returns text language sql as $$
  select join_code from public.crear_lectura_en_grupo(
    pg_temp.lectura44(p_cual), p_alcance, '44000000-0000-4000-8000-0000000000a1',
    case when p_alcance = 'group' then '44000000-0000-4000-8000-0000000000b1'::uuid end,
    'Los evangelios', (select array_agg('GEN ' || n order by n) from generate_series(1, 40) n),
    p_empieza, p_dias, false);
$$;
create or replace function pg_temp.escribe44(p_cual int, p_numero int, p_para int) returns integer
language sql as $$
  select sent from public.enviar_pensamiento(pg_temp.lectura44(p_cual), p_numero,
    jsonb_build_array(jsonb_build_object('para', pg_temp.persona44(p_para), 'carga', 'x',
                                         'efimera', 'ef', 'nonce', 'n')));
$$;
create or replace function pg_temp.ficha44(p_cual int) returns public.group_readings
language sql security definer as $$
  select * from public.group_readings where id = pg_temp.lectura44(p_cual);
$$;
create or replace function pg_temp.veo44(p_cual int) returns boolean language sql as $$
  select exists (select 1 from public.lecturas_en_grupo() where id = pg_temp.lectura44(p_cual));
$$;

select pg_temp.debe44('las de dentro no se llaman desde fuera',
  (select count(*) = 4 and not bool_or(has_function_privilege('authenticated', oid, 'execute')
                                       or has_function_privilege('anon', oid, 'execute'))
     from pg_proc where pronamespace = 'public'::regnamespace
      and proname in ('fn_lleva_la_iglesia', 'fn_iglesia_en_marcha', 'fn_lecturas_hasta',
                      'fn_al_cambiar_de_encargo')));

-- ── Por dónde va, contado como en el teléfono ────────────────────────────

-- Lunes, miércoles y viernes desde el lunes 4 de enero, con el miércoles y el jueves libres.
select pg_temp.debe44('la cuenta de ' || dia,
  public.fn_lecturas_hasta('2027-01-04', array[1, 3, 5]::smallint[],
    '[{"desde": "2027-01-06", "hasta": "2027-01-07"}]', dia::date) = cuantas)
  from (values ('2027-01-03', 0), ('2027-01-04', 1), ('2027-01-05', 1), ('2027-01-06', 1),
               ('2027-01-08', 2), ('2027-01-10', 2), ('2027-01-11', 3)) casos (dia, cuantas);

-- ── Con la iglesia suspendida ────────────────────────────────────────────

set role authenticated;
select pg_temp.soy44(3);
select pg_temp.propone44(1, 'group');
select set_config('prueba.codigo44', pg_temp.propone44(2, 'invited'), false);
select pg_temp.soy44(1);
select pg_temp.propone44(3, 'church');
reset role;
update public.churches set status = 'suspended' where id = '44000000-0000-4000-8000-0000000000a1';
set role authenticated;

select pg_temp.soy44(4);
select pg_temp.debe44('a quien no estaba no se le ofrece ninguna',
  not pg_temp.veo44(1) and not pg_temp.veo44(2) and not pg_temp.veo44(3));
select pg_temp.debe44('ni con el código',
  not exists (select 1 from public.lectura_por_codigo(current_setting('prueba.codigo44'))));
select pg_temp.da44('PT404', 'se unió con la iglesia suspendida',
  'select public.unirse_a_lectura(pg_temp.lectura44(1))');
select pg_temp.da44('PT404', 'se unió con el código y la iglesia suspendida',
  $$select public.unirse_a_lectura(pg_temp.lectura44(2), current_setting('prueba.codigo44'))$$);
select pg_temp.da44('42501', 'se propuso una con la iglesia suspendida', $$select pg_temp.propone44(4, 'group')$$);

select pg_temp.soy44(3);
select pg_temp.debe44('quien ya leía sigue, y encuentra la suya por su código',
  pg_temp.veo44(1) and pg_temp.veo44(2)
  and (select participates from public.lectura_por_codigo(current_setting('prueba.codigo44'))));
select pg_temp.da44('PT403', 'cambió un título con la iglesia suspendida',
  $$select public.renombrar_lectura(pg_temp.lectura44(1), 'Otra cosa')$$);
select public.compartir_mi_avance(pg_temp.lectura44(1), true),
       public.marcar_lecturas(pg_temp.lectura44(1), '[{"numero": 1}]');
select public.salir_de_lectura(pg_temp.lectura44(2));
select pg_temp.debe44('y salir se puede', not pg_temp.veo44(2));

-- La seis lidera, y no participa en ninguna.
select pg_temp.soy44(6);
select pg_temp.debe44('quien lidera las ve y las puede retirar',
  (select count(*) = 2 and bool_and(can_remove) from public.lecturas_en_grupo()
    where id in (pg_temp.lectura44(1), pg_temp.lectura44(3))));
select public.retirar_lectura(pg_temp.lectura44(1));
select pg_temp.debe44('retirada, no está', not pg_temp.veo44(1));
select pg_temp.soy44(5);
select pg_temp.da44('PT404', 'la retiró quien no lidera', 'select public.retirar_lectura(pg_temp.lectura44(3))');

reset role;
update public.churches set status = 'active' where id = '44000000-0000-4000-8000-0000000000a1';

-- ── La de toda la iglesia la lleva quien lidera ──────────────────────────

set role authenticated;
select pg_temp.soy44(2);
select pg_temp.propone44(5, 'church');
select pg_temp.soy44(3);
select public.unirse_a_lectura(pg_temp.lectura44(5));
select pg_temp.soy44(1);
select public.unirse_a_lectura(pg_temp.lectura44(5));
select pg_temp.soy44(1);
select public.dar_encargo('44000000-0000-4000-8000-000000000012', 'member');
select pg_temp.debe44('al quitarle el encargo pasa a quien lidera, y no a quien más tiempo lleva',
  (pg_temp.ficha44(5)).organizer_user_id = pg_temp.persona44(1));
select pg_temp.soy44(2);
select pg_temp.debe44('quien lo dejó sigue leyendo, y ya no la lleva',
  (select participates and not can_remove from public.lecturas_en_grupo() where id = pg_temp.lectura44(5)));
select pg_temp.da44('42501', 'le cambió el título quien ya no lidera',
  $$select public.renombrar_lectura(pg_temp.lectura44(5), 'Lo que yo diga')$$);
select pg_temp.da44('42501', 'la terminó quien ya no lidera', 'select public.terminar_lectura(pg_temp.lectura44(5))');

-- Sin nadie que lidere dentro.
select pg_temp.soy44(1);
select public.salir_de_lectura(pg_temp.lectura44(5));
select pg_temp.debe44('sigue, y no la organiza nadie',
  (pg_temp.ficha44(5)).organizer_user_id is null and (pg_temp.ficha44(5)).status = 'active'
  and (pg_temp.ficha44(5)).finished_at is null);
select pg_temp.soy44(3);
select pg_temp.da44('42501', 'la llevó quien no lidera',
  'select public.poner_descanso(pg_temp.lectura44(5), current_date, current_date)');
select pg_temp.soy44(6);
select public.unirse_a_lectura(pg_temp.lectura44(5));
select pg_temp.debe44('la coge quien lidera al unirse',
  (pg_temp.ficha44(5)).organizer_user_id = pg_temp.persona44(6));
select public.salir_de_lectura(pg_temp.lectura44(5));
select pg_temp.soy44(1);
select public.dar_encargo('44000000-0000-4000-8000-000000000012', 'leader');
select pg_temp.debe44('o a quien se le da el encargo y ya participaba',
  (pg_temp.ficha44(5)).organizer_user_id = pg_temp.persona44(2));

-- Aunque la organización no hubiera pasado, no basta con constar.
reset role;
update public.group_readings set organizer_user_id = pg_temp.persona44(3) where id = pg_temp.lectura44(5);
set role authenticated;
select pg_temp.soy44(3);
select pg_temp.da44('42501', 'bastó con constar como quien la organiza',
  $$select public.renombrar_lectura(pg_temp.lectura44(5), 'Lo que yo diga')$$);

-- En las de un grupo no hace falta ningún encargo.
select pg_temp.soy44(3);
select pg_temp.propone44(6, 'group');
select pg_temp.soy44(4);
select public.unirse_a_lectura(pg_temp.lectura44(6));
select pg_temp.soy44(3);
select public.salir_de_lectura(pg_temp.lectura44(6));
select pg_temp.soy44(4);
select public.renombrar_lectura(pg_temp.lectura44(6), 'Los cuatro evangelios');
select pg_temp.debe44('la hereda quien queda, y la lleva', (pg_temp.ficha44(6)).title = 'Los cuatro evangelios');

-- ── Lo que me llevo: hasta dónde, y cuánto ───────────────────────────────

select pg_temp.debe44('se escribe en la de hoy y en las que vienen pronto',
  pg_temp.escribe44(6, 1, 4) = 1 and pg_temp.escribe44(6, 15, 4) = 1);
select pg_temp.da44('PT425', 'se escribió en una a la que el grupo no ha llegado', 'select pg_temp.escribe44(6, 20, 4)');
select pg_temp.da44('22023', 'se escribió en una que no existe', 'select pg_temp.escribe44(6, 41, 4)');
-- Un día a la semana: en dos semanas caben dos o tres, y no quince.
select pg_temp.propone44(7, 'group', array[1]::smallint[]);
select pg_temp.da44('PT425', 'se contaron días en vez de lecturas', 'select pg_temp.escribe44(7, 5, 4)');
-- Y con un descanso por medio, menos todavía.
select public.poner_descanso(pg_temp.lectura44(7), current_date, current_date + 40);
select pg_temp.da44('PT425', 'no se contó el descanso', 'select pg_temp.escribe44(7, 1, 4)');
select pg_temp.propone44(8, 'group', p_empieza => current_date + 60);
select pg_temp.da44('PT425', 'se escribió en una que no ha empezado', 'select pg_temp.escribe44(8, 1, 4)');

reset role;
select pg_temp.debe44('lo que no salió no cuenta',
  (select sent_count = 2 from public.reading_code_attempts where user_id = pg_temp.persona44(4)));
set role authenticated;
select pg_temp.debe44('sesenta al día, contando lo que se corrige',
  (select bool_and(pg_temp.escribe44(6, 1, 4) = 1) from generate_series(1, 58)));
select pg_temp.da44('PT429', 'se pudo enviar sin fin', 'select pg_temp.escribe44(6, 1, 4)');
select pg_temp.debe44('y los códigos van por su cuenta',
  not exists (select 1 from public.lectura_por_codigo('FALSO222')));
reset role;
-- Dos códigos que no están: este, y el de cuando la iglesia estaba suspendida.
select pg_temp.debe44('uno y otro se cuentan juntos y no se mezclan',
  (select sent_count = 60 and failed_count = 2 from public.reading_code_attempts
    where user_id = pg_temp.persona44(4)));
-- Al día siguiente, los dos de cero.
update public.reading_code_attempts set attempt_date = attempt_date - 1
 where user_id = pg_temp.persona44(4);
set role authenticated;
select pg_temp.debe44('otro día se puede otra vez', pg_temp.escribe44(6, 1, 4) = 1);
reset role;
select pg_temp.debe44('y no arrastra los códigos de ayer',
  (select sent_count = 1 and failed_count = 0 from public.reading_code_attempts
    where user_id = pg_temp.persona44(4)));

-- ── El título, sin decir de quién es ─────────────────────────────────────

set role authenticated;
select pg_temp.soy44(3);
select pg_temp.da44('22023', 'avisando de un título se supo quién lo escribió',
  $$select public.avisar_de_lectura(pg_temp.lectura44(6), 'other', true)$$);
select pg_temp.debe44('y no queda en la lista de nadie', not exists (select 1 from public.user_blocks));
select public.avisar_de_lectura(pg_temp.lectura44(6), 'other');
reset role;
select pg_temp.debe44('el aviso sí llega, y dice de quién',
  (select reported_user_id = pg_temp.persona44(4) from public.abuse_reports
    where reporter_user_id = pg_temp.persona44(3)));

-- ── Limpieza ─────────────────────────────────────────────────────────────

select set_config('request.jwt.claim.sub', '', false);
delete from auth.users where email like 'persona-44-%';
delete from public.churches where id = '44000000-0000-4000-8000-0000000000a1';

select 'La lectura en grupo, a prueba: verificado' as resultado;
