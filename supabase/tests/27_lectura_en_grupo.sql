-- Leer la Biblia en grupo.
--
-- Lo que más se mira aquí es lo que cada cual **no** ve: quien lidera y no participa, quien
-- participa y no recibe de alguien, quien no es de la iglesia y prueba códigos.
--
-- Que dos personas a la vez no se cuelen se prueba con dos sesiones, que aquí no caben: lo que
-- sí se mira es que la lectura queda bloqueada mientras se cuenta.

\set ON_ERROR_STOP on

reset role;

-- La uno lidera la iglesia. Dos, tres y siete son del grupo. La cuatro, de la iglesia y no del
-- grupo. La cinco lidera otra iglesia. La seis no es de ninguna.
insert into auth.users (id, email)
  select ('27000000-0000-4000-8000-00000000000' || n)::uuid, 'persona-27-' || n || '@ejemplo.invalid'
    from generate_series(1, 7) n;
insert into public.churches (id, name, slug) values
  ('27000000-0000-4000-8000-0000000000a1', 'Iglesia veintisiete', 'iglesia-veintisiete'),
  ('27000000-0000-4000-8000-0000000000a2', 'La otra', 'la-otra-veintisiete');
insert into public.church_memberships (church_id, user_id, role, membership_status, display_name)
  select ('27000000-0000-4000-8000-0000000000a' || case when n = 5 then 2 else 1 end)::uuid,
         ('27000000-0000-4000-8000-00000000000' || n)::uuid,
         case when n in (1, 5) then 'pastor' else 'member' end::public.church_role, 'active', 'Persona ' || n
    from generate_series(1, 7) n where n <> 6;
insert into public.church_groups (id, church_id, name, group_type) values
  ('27000000-0000-4000-8000-0000000000b1', '27000000-0000-4000-8000-0000000000a1', 'El grupo', 'grupo'),
  ('27000000-0000-4000-8000-0000000000b2', '27000000-0000-4000-8000-0000000000a1', 'El vacío', 'grupo');
insert into public.group_memberships (group_id, user_id, status)
  select '27000000-0000-4000-8000-0000000000b1', ('27000000-0000-4000-8000-00000000000' || n)::uuid, 'active'
    from unnest(array[2, 3, 7]) n;
insert into public.user_sharing_keys (user_id, public_key)
  select ('27000000-0000-4000-8000-00000000000' || n)::uuid, 'clave-' || n
    from unnest(array[1, 2, 3]) n;

create or replace function pg_temp.persona(p_quien int) returns uuid language sql as $$
  select ('27000000-0000-4000-8000-00000000000' || p_quien)::uuid;
$$;
create or replace function pg_temp.soy(p_quien int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', pg_temp.persona(p_quien)::text, false);
$$;
create or replace function pg_temp.lectura(p_cual int) returns uuid language sql as $$
  select ('27000000-0000-4000-8000-0000000001' || lpad(p_cual::text, 2, '0'))::uuid;
$$;
create or replace function pg_temp.debe(p_que text, p_bien boolean) returns void
language plpgsql as $$
begin
  if p_bien is not true then
    raise exception 'No se cumple: %', p_que;
  end if;
end $$;
/** Tiene que contestar con ese código, y no con otro. */
create or replace function pg_temp.da(p_codigo text, p_que text, p_sql text) returns void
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
/** Propone una, con lo corriente en lo que no se diga. Devuelve el código. */
create or replace function pg_temp.propone(
  p_cual int, p_alcance text, p_titulo text default 'Los evangelios',
  p_lecturas text[] default array['MAT 1-2', 'MAT 3', 'MRK 1|PSA 1', 'LUK 1'],
  p_dias smallint[] default array[1, 2, 3, 4, 5]::smallint[], p_empieza date default current_date,
  p_iglesia text default 'a1', p_grupo text default 'b1'
) returns text language sql as $$
  select join_code from public.crear_lectura_en_grupo(
    pg_temp.lectura(p_cual), p_alcance, ('27000000-0000-4000-8000-0000000000' || p_iglesia)::uuid,
    case when p_alcance = 'group' then ('27000000-0000-4000-8000-0000000000' || p_grupo)::uuid end,
    p_titulo, p_lecturas, p_empieza, p_dias, false);
$$;
create or replace function pg_temp.veo(p_cual int) returns boolean language sql as $$
  select exists (select 1 from public.lecturas_en_grupo() where id = pg_temp.lectura(p_cual));
$$;
create or replace function pg_temp.copias(p_texto text, variadic p_para int[]) returns jsonb
language sql as $$
  select jsonb_agg(jsonb_build_object('para', pg_temp.persona(n), 'carga', p_texto || n,
                                      'efimera', 'ef', 'nonce', 'n'))
    from unnest(p_para) n;
$$;
/** Los pensamientos que lee quien está dentro, de esa lectura. */
create or replace function pg_temp.leo(p_cual int) returns text[] language sql as $$
  select coalesce(array_agg(encrypted_shared_payload order by encrypted_shared_payload), '{}')
    from public.group_reading_thoughts where reading_id = pg_temp.lectura(p_cual);
$$;
create or replace function pg_temp.han_leido(p_cual int) returns text[] language sql as $$
  select coalesce(array_agg(right(user_id::text, 1) || ':' || reading_number || coalesce(':' || cheer, '')
                            order by user_id, reading_number), '{}')
    from public.group_reading_marks where reading_id = pg_temp.lectura(p_cual);
$$;
create or replace function pg_temp.participan(p_cual int) returns text[] language sql as $$
  select coalesce(array_agg(right(user_id::text, 1) order by user_id), '{}')
    from public.group_reading_members where reading_id = pg_temp.lectura(p_cual);
$$;

-- ── Las tablas, por dentro ───────────────────────────────────────────────

select pg_temp.debe('la RLS vale también para quien es dueño de la tabla',
  (select count(*) = 6 and bool_and(relrowsecurity and relforcerowsecurity) from pg_class
    where relnamespace = 'public'::regnamespace and relkind = 'r'
      and relname in ('group_readings', 'group_reading_members', 'group_reading_marks',
                      'group_reading_thoughts', 'hidden_reading_thoughts', 'reading_code_attempts')));
select pg_temp.debe('nadie escribe en ellas directamente',
  (select not bool_or(has_any_column_privilege('authenticated', tabla, 'insert, update')
                      or has_table_privilege('authenticated', tabla, 'delete')
                      or has_any_column_privilege('anon', tabla, 'select, insert, update'))
     from unnest(array['public.group_readings', 'public.group_reading_members',
                       'public.group_reading_marks', 'public.group_reading_thoughts',
                       'public.hidden_reading_thoughts', 'public.reading_code_attempts']) tabla));
select pg_temp.debe('el código, quién escribió el título y quién no comparte no se leen',
  not has_column_privilege('authenticated', 'public.group_readings', 'join_code', 'select')
  and not has_column_privilege('authenticated', 'public.group_readings', 'title_author_user_id', 'select')
  and not has_column_privilege('authenticated', 'public.group_reading_members', 'shares_progress', 'select')
  and not has_any_column_privilege('authenticated', 'public.reading_code_attempts', 'select'));
-- Una función nueva que se olvide de cerrar la podría llamar cualquiera.
select pg_temp.debe('las de dentro no se llaman desde fuera',
  (select count(*) = 12 and not bool_or(has_function_privilege('authenticated', oid, 'execute')
                                        or has_function_privilege('anon', oid, 'execute'))
     from pg_proc where pronamespace = 'public'::regnamespace
      and proname in ('fn_lecturas_bien_escritas', 'fn_dias_bien_escritos', 'fn_borrar_pensamiento_retirado',
                      'fn_pasar_la_organizacion', 'fn_al_dejar_una_lectura', 'fn_al_retirar_la_lectura',
                      'fn_sacar_de_lecturas', 'fn_quien_llama', 'fn_esta_donde_se_lee',
                      'fn_lectura_que_organizo', 'fn_fichas_de_lectura', 'fn_dejar_de_recibir_de')));

set role authenticated;

-- ── Proponer ─────────────────────────────────────────────────────────────

select pg_temp.soy(2);
select pg_temp.debe('la de un grupo no lleva código', pg_temp.propone(1, 'group', '  Los evangelios ') is null);
select pg_temp.debe('repetir la petición es la misma lectura, aunque llegue distinta',
  pg_temp.propone(1, 'group', 'Otro título') is null
  and (select count(*) = 1 and bool_and(title = 'Los evangelios' and organizer_user_id = auth.uid()
              and people = 1 and participates and not shares_progress and can_remove
              and status = 'active' and weekdays = array[1, 2, 3, 4, 5]::smallint[]
              and cardinality(readings) = 4 and pauses = '[]')
         from public.lecturas_en_grupo()));
select pg_temp.debe('la de invitación lleva ocho letras sin las que se confunden',
  pg_temp.propone(2, 'invited') ~ '^[A-HJKMNP-Z2-9]{8}$');
select pg_temp.debe('y al repetirla, las mismas',
  pg_temp.propone(2, 'invited') = (select join_code from public.lecturas_en_grupo()
                                    where id = pg_temp.lectura(2)));
select pg_temp.propone(3, 'group', p_dias => array[7, 3, 1, 3]::smallint[]);
select pg_temp.debe('los días se guardan en orden y sin repetir',
  (select weekdays = array[1, 3, 7]::smallint[] from public.group_readings where id = pg_temp.lectura(3)));
select public.retirar_lectura(pg_temp.lectura(3));

select pg_temp.da('42501', 'alguien que no lidera propuso una para toda la iglesia',
  $$select pg_temp.propone(4, 'church')$$);
select pg_temp.da('42501', 'propuso una en un grupo que no es el suyo',
  $$select pg_temp.propone(4, 'group', p_grupo => 'b2')$$);
select pg_temp.da('42501', 'propuso una en otra iglesia',
  $$select pg_temp.propone(4, 'invited', p_iglesia => 'a2')$$);
select pg_temp.soy(1);
select pg_temp.da('42501', 'quien lidera propuso una en un grupo al que no pertenece',
  $$select pg_temp.propone(4, 'group')$$);
select pg_temp.soy(6);
select pg_temp.da('42501', 'propuso una quien no es de la iglesia', $$select pg_temp.propone(4, 'invited')$$);
select pg_temp.da('23505', 'alguien se quedó con la lectura de otra persona',
  $$select pg_temp.soy(3), pg_temp.propone(1, 'group')$$);

-- Lo que no se entiende, no entra.
select pg_temp.soy(2);
do $$
declare
  v_mal text[];
begin
  foreach v_mal slice 1 in array array[
    ['MAT 1-'], ['mat 1'], ['MAT'], ['MAT 1 '], ['MAT 1|'], ['|MAT 1'], ['MAT 1,2'], ['MAT 1234'],
    ['MATT 1'], [''], [E'MAT 1\nMRK 1'], [repeat('MAT 1|', 200) || 'MAT 1']
  ] loop
    perform pg_temp.da('23514', 'se aceptó la lectura ' || left(v_mal[1], 20),
      format('select pg_temp.propone(4, ''group'', p_lecturas => array[%L])', v_mal[1]));
  end loop;
end $$;
select pg_temp.da('23514', 'se aceptó una lectura vacía entre las demás',
  $$select pg_temp.propone(4, 'group', p_lecturas => array['MAT 1', null])$$);
select pg_temp.da('23514', 'se aceptó un plan sin lecturas',
  $$select pg_temp.propone(4, 'group', p_lecturas => array[]::text[])$$);
select pg_temp.da('23502', 'se aceptó un plan sin lista',
  $$select pg_temp.propone(4, 'group', p_lecturas => null)$$);
select pg_temp.da('23514', 'se aceptó más de una por capítulo de la Biblia',
  $$select pg_temp.propone(4, 'group', p_lecturas => array_fill('MAT 1'::text, array[1190]))$$);
select pg_temp.da('23514', 'se aceptó una lista desmesurada',
  $$select pg_temp.propone(4, 'group', p_lecturas => array_fill(repeat('MAT 1|', 150) || 'MAT 1', array[100]))$$);
select pg_temp.da('23514', 'se aceptó un título vacío', $$select pg_temp.propone(4, 'group', '   ')$$);
select pg_temp.da('23514', 'se aceptó un título larguísimo',
  $$select pg_temp.propone(4, 'group', repeat('a', 81))$$);
select pg_temp.da('23502', 'se aceptó una sin título', $$select pg_temp.propone(4, 'group', null)$$);
select pg_temp.da('23502', 'se aceptó una sin días',
  $$select pg_temp.propone(4, 'group', p_dias => array[]::smallint[])$$);
select pg_temp.da('23514', 'se aceptó un día octavo',
  $$select pg_temp.propone(4, 'group', p_dias => array[1, 8]::smallint[])$$);
select pg_temp.da('22023', 'se aceptó un comienzo dentro de mil años',
  $$select pg_temp.propone(4, 'group', p_empieza => '3027-01-01')$$);
select pg_temp.da('22023', 'se aceptó una sin fecha', $$select pg_temp.propone(4, 'group', p_empieza => null)$$);
select pg_temp.da('23514', 'se aceptó un alcance inventado',
  $$select pg_temp.propone(4, 'everyone')$$);
select pg_temp.da('23502', 'se aceptó una sin alcance', $$select pg_temp.propone(4, null)$$);
-- La Biblia entera, capítulo a capítulo, cabe.
select pg_temp.propone(4, 'group', p_lecturas => array_fill('PSA 119'::text, array[1189]));
select public.retirar_lectura(pg_temp.lectura(4));

-- ── Quién la ve, y qué ───────────────────────────────────────────────────

select pg_temp.soy(3);
select pg_temp.debe('en el grupo se ve la del grupo, sin haberse unido, y no la de invitación',
  pg_temp.veo(1) and not pg_temp.veo(2)
  and (select not participates and not can_remove and people = 1 from public.lecturas_en_grupo()));
select pg_temp.debe('y no quién participa', pg_temp.participan(1) = '{}');
select pg_temp.soy(4);
select pg_temp.debe('fuera del grupo no se ve ninguna, ni en la tabla',
  not pg_temp.veo(1) and not exists (select 1 from public.group_readings));
select pg_temp.da('PT404', 'se unió quien no es del grupo', 'select public.unirse_a_lectura(pg_temp.lectura(1))');
select pg_temp.soy(5);
select pg_temp.debe('quien lidera otra iglesia no ve ninguna',
  (select count(*) = 0 from public.lecturas_en_grupo()) and not exists (select 1 from public.group_readings));
select pg_temp.da('PT404', 'se unió alguien de otra iglesia', 'select public.unirse_a_lectura(pg_temp.lectura(1))');
select pg_temp.da('PT404', 'retiró una de otra iglesia', 'select public.retirar_lectura(pg_temp.lectura(1))');

-- ── Unirse ───────────────────────────────────────────────────────────────

select pg_temp.soy(3);
select pg_temp.da('PT404', 'se unió a la de invitación sin código',
  'select public.unirse_a_lectura(pg_temp.lectura(2))');
select pg_temp.da('PT404', 'se unió a la de invitación con uno inventado',
  $$select public.unirse_a_lectura(pg_temp.lectura(2), 'AAAAAAAA')$$);
select pg_temp.da('PT404', 'se unió a una que no existe', 'select public.unirse_a_lectura(gen_random_uuid())');
select public.unirse_a_lectura(pg_temp.lectura(1));
select public.unirse_a_lectura(pg_temp.lectura(1));
select pg_temp.debe('unirse dos veces es unirse una, y ya se ve quién participa',
  pg_temp.participan(1) = array['2', '3']
  and (select people = 2 and participates and not shares_progress from public.lecturas_en_grupo()));
select public.unirse_a_lectura(pg_temp.lectura(1), null, true);
select pg_temp.debe('vale lo último que se dijo sobre compartir',
  (select shares_progress and people = 2 from public.lecturas_en_grupo()));

reset role;
select pg_temp.debe('quien se une bloquea la lectura mientras se cuenta',
  (select prosrc like '%for no key update%' from pg_proc
    where oid = 'public.unirse_a_lectura(uuid, text, boolean, text)'::regprocedure));
select set_config('prueba.codigo', (select join_code from public.group_readings
                                     where id = pg_temp.lectura(2)), false);
set role authenticated;

-- ── Con invitación ───────────────────────────────────────────────────────

select pg_temp.soy(4);
select pg_temp.debe('el código enseña la ficha a quien es de la iglesia, escrito como sea',
  (select count(*) = 1 and bool_and(belongs and id = pg_temp.lectura(2) and not participates
            and people = 1 and join_code is null and church_name = 'Iglesia veintisiete')
     from public.lectura_por_codigo(' ' || lower(left(current_setting('prueba.codigo'), 4)) || '-'
                                    || right(current_setting('prueba.codigo'), 4))));
select public.unirse_a_lectura(pg_temp.lectura(2), lower(current_setting('prueba.codigo')));
select pg_temp.debe('y una vez dentro se ve en la lista, con su código',
  (select join_code = current_setting('prueba.codigo') from public.lecturas_en_grupo()
    where id = pg_temp.lectura(2)));

select pg_temp.soy(6);
select pg_temp.debe('a quien no es de la iglesia solo le dice cuál es',
  (select count(*) = 1 and bool_and(not belongs and church_name = 'Iglesia veintisiete'
            and church_slug = 'iglesia-veintisiete' and id is null and title is null
            and readings is null and people is null and organizer_user_id is null)
     from public.lectura_por_codigo(current_setting('prueba.codigo'))));
select pg_temp.da('PT404', 'se unió con el código alguien de fuera',
  $$select public.unirse_a_lectura(pg_temp.lectura(2), current_setting('prueba.codigo'))$$);

-- Probar códigos: veinte fallos al día. El que existe no cuenta.
select pg_temp.debe('un código que no existe contesta vacío',
  (select count(*) = 0 from generate_series(1, 19) n
     cross join lateral public.lectura_por_codigo('FALSO' || lpad(n::text, 3, '2'))));
select pg_temp.debe('acertar no gasta', (select count(*) = 1 from public.lectura_por_codigo(current_setting('prueba.codigo'))));
select pg_temp.debe('el vigésimo todavía contesta', (select count(*) = 0 from public.lectura_por_codigo(null)));
select pg_temp.da('PT429', 'se pudieron probar códigos sin fin', $$select * from public.lectura_por_codigo('FALSO222')$$);
select pg_temp.da('PT429', 'pasado el tope, el que existe se distingue de los demás',
  $$select * from public.lectura_por_codigo(current_setting('prueba.codigo'))$$);
select pg_temp.soy(4);
select pg_temp.debe('el tope de una persona no es el de otra',
  (select count(*) = 1 from public.lectura_por_codigo(current_setting('prueba.codigo'))));
reset role;
select pg_temp.debe('se apunta una fila por persona, y solo cuántos',
  (select count(*) = 1 and max(failed_count) = 20 from public.reading_code_attempts));
update public.reading_code_attempts set attempt_date = attempt_date - 1;
set role authenticated;
select pg_temp.soy(6);
select pg_temp.debe('al día siguiente se puede otra vez', (select count(*) = 0 from public.lectura_por_codigo('FALSO222')));
reset role;
select pg_temp.debe('y la cuenta empieza de nuevo', (select failed_count = 1 from public.reading_code_attempts));
set role authenticated;

-- ── Quien lidera y no participa ──────────────────────────────────────────

select pg_temp.soy(3);
select public.marcar_lecturas(pg_temp.lectura(1), '[{"numero": 1, "animo": "amen"}]');
select pg_temp.soy(2);
select pg_temp.debe('se envía a quien participa', (select sent = 2 from public.enviar_pensamiento(pg_temp.lectura(1), 1, pg_temp.copias('hola-', 2, 3))));

select pg_temp.soy(1);
select pg_temp.debe('quien lidera ve la ficha y cuántas personas hay, también de las de invitación, sin código',
  (select count(*) = 2 and bool_and(people = 2 and can_remove and not participates and join_code is null)
     from public.lecturas_en_grupo()));
select pg_temp.debe('y no ve quiénes son, ni qué han leído, ni qué han escrito',
  pg_temp.participan(1) = '{}' and pg_temp.han_leido(1) = '{}' and pg_temp.leo(1) = '{}');
select pg_temp.da('PT404', 'quien lidera supo para quién sellar',
  'select * from public.destinatarios_de_lectura(pg_temp.lectura(1))');
select pg_temp.da('PT404', 'quien lidera movió el calendario de una en la que no está',
  'select public.poner_descanso(pg_temp.lectura(1), current_date, current_date)');
select pg_temp.da('PT404', 'quien lidera le cambió el título',
  $$select public.renombrar_lectura(pg_temp.lectura(1), 'Otro')$$);

-- ── Compartir por dónde se va ────────────────────────────────────────────

select pg_temp.soy(2);
select pg_temp.debe('quien participa ve la marca de quien comparte, con su ánimo',
  pg_temp.han_leido(1) = array['3:1:amen']);
select pg_temp.da('PT412', 'se apuntó el avance de quien no lo comparte',
  $$select public.marcar_lecturas(pg_temp.lectura(1), '[{"numero": 1}]')$$);
select public.compartir_mi_avance(pg_temp.lectura(1), true);
select public.marcar_lecturas(pg_temp.lectura(1), '[{"numero": 1, "leida": "2020-01-01", "animo": "did_me_good"},
  {"numero": 2}, {"numero": 2, "animo": "amen"}, {"numero": 3, "leida": "2999-01-01"}]');
select pg_temp.debe('se ponen al día varias de una vez, y una repetida cuenta una',
  pg_temp.han_leido(1) = array['2:1:did_me_good', '2:2:amen', '2:3', '3:1:amen']);
select pg_temp.debe('una fecha imposible se arrima a la más cercana que vale',
  (select bool_and(read_on between current_date - 2 and current_date + 2) from public.group_reading_marks));
select public.marcar_lecturas(pg_temp.lectura(1), '[{"numero": 1}, {"numero": 2, "animo": null}]');
select pg_temp.debe('sin decir ánimo se queda el que había; con nulo, se quita',
  pg_temp.han_leido(1) = array['2:1:did_me_good', '2:2', '2:3', '3:1:amen']);
select pg_temp.da('22023', 'se marcó una que no es del plan',
  $$select public.marcar_lecturas(pg_temp.lectura(1), '[{"numero": 5}]')$$);
select pg_temp.da('22023', 'se marcó la cero', $$select public.marcar_lecturas(pg_temp.lectura(1), '[{"numero": 0}]')$$);
select pg_temp.da('22023', 'se marcó sin decir cuál', $$select public.marcar_lecturas(pg_temp.lectura(1), '[{}]')$$);
select pg_temp.da('22023', 'se marcó algo que no es una lista',
  $$select public.marcar_lecturas(pg_temp.lectura(1), '{"numero": 1}')$$);
select pg_temp.da('22023', 'se marcó nada', 'select public.marcar_lecturas(pg_temp.lectura(1), null)');
select pg_temp.da('23514', 'se aceptó un ánimo escrito a mano',
  $$select public.marcar_lecturas(pg_temp.lectura(1), '[{"numero": 1, "animo": "¡Vamos!"}]')$$);
select public.desmarcar_lectura(pg_temp.lectura(1), 3), public.desmarcar_lectura(pg_temp.lectura(1), 3);
select pg_temp.debe('se desmarca la propia, y repetirlo da igual',
  pg_temp.han_leido(1) = array['2:1:did_me_good', '2:2', '3:1:amen']);

select pg_temp.soy(4);
select pg_temp.debe('fuera no se ve ninguna marca', pg_temp.han_leido(1) = '{}');
select pg_temp.da('PT404', 'marcó quien no participa',
  $$select public.marcar_lecturas(pg_temp.lectura(1), '[{"numero": 1}]')$$);
select pg_temp.da('PT404', 'compartió su avance quien no participa',
  'select public.compartir_mi_avance(pg_temp.lectura(1), true)');

select pg_temp.soy(2);
select public.compartir_mi_avance(pg_temp.lectura(1), false);
reset role;
select pg_temp.debe('dejar de compartir las borra de verdad',
  pg_temp.han_leido(1) = array['3:1:amen']);
set role authenticated;

-- ── Lo que me llevo ──────────────────────────────────────────────────────

select pg_temp.soy(7);
select public.unirse_a_lectura(pg_temp.lectura(1), null, true);
select pg_temp.debe('quien llega después no recibe lo de antes', pg_temp.leo(1) = '{}');
select pg_temp.soy(2);
select pg_temp.debe('se sella para quien participa, con quien no tiene clave a la vista',
  (select array_agg(right(user_id::text, 1) || coalesce(':' || public_key, '') order by user_id)
          = array['2:clave-2', '3:clave-3', '7']
     from public.destinatarios_de_lectura(pg_temp.lectura(1))));
select pg_temp.debe('quien lo escribe tiene su copia, y solo la suya', pg_temp.leo(1) = array['hola-2']);
select pg_temp.soy(3);
select pg_temp.debe('cada cual lee la suya', pg_temp.leo(1) = array['hola-3']);

select pg_temp.soy(2);
select pg_temp.debe('volver a enviar cambia lo que decía; a quien no participa no le llega',
  (select sent = 3 from public.enviar_pensamiento(pg_temp.lectura(1), 1,
     pg_temp.copias('nuevo-', 2, 3, 7, 4, 5) || pg_temp.copias('otra vez-', 3))));
select pg_temp.soy(3);
select pg_temp.debe('y no se queda la de antes', pg_temp.leo(1) in (array['nuevo-3'], array['otra vez-3']));
select pg_temp.soy(2);
select pg_temp.debe('si a alguien ya no se le envía, la suya se retira',
  (select sent = 2 from public.enviar_pensamiento(pg_temp.lectura(1), 1, pg_temp.copias('corto-', 2, 7))));
select pg_temp.soy(3);
select pg_temp.debe('y deja de verla', pg_temp.leo(1) = '{}');
reset role;
select pg_temp.debe('de lo retirado no queda ni el texto cifrado',
  (select count(*) = 1 and bool_and(encrypted_shared_payload = 'retirado' and nonce = 'retirado'
                                    and encrypted_content_key = 'retirado')
     from public.group_reading_thoughts where revoked_at is not null));
set role authenticated;
select pg_temp.soy(2);
select pg_temp.da('22023', 'se escribió sobre una que no es del plan',
  $$select * from public.enviar_pensamiento(pg_temp.lectura(1), 5, pg_temp.copias('x', 2))$$);
select pg_temp.da('22023', 'se escribió sin decir sobre cuál',
  $$select * from public.enviar_pensamiento(pg_temp.lectura(1), null, pg_temp.copias('x', 2))$$);
select pg_temp.da('22023', 'se envió a nadie', $$select * from public.enviar_pensamiento(pg_temp.lectura(1), 1, '[]')$$);
select pg_temp.da('23514', 'se envió una copia desmesurada',
  $$select * from public.enviar_pensamiento(pg_temp.lectura(1), 1, pg_temp.copias(repeat('x', 4001), 2))$$);
select pg_temp.da('23502', 'se envió una copia sin sellar',
  $$select * from public.enviar_pensamiento(pg_temp.lectura(1), 1,
      jsonb_build_array(jsonb_build_object('para', auth.uid(), 'carga', 'a la vista')))$$);
select pg_temp.soy(4);
select pg_temp.da('PT404', 'escribió quien no participa',
  $$select * from public.enviar_pensamiento(pg_temp.lectura(1), 1, pg_temp.copias('x', 2))$$);

select pg_temp.soy(3);
select public.enviar_pensamiento(pg_temp.lectura(1), 2, pg_temp.copias('de tres-', 2, 3, 7));
select public.retirar_pensamiento(pg_temp.lectura(1), 1);
select pg_temp.soy(2);
select pg_temp.debe('nadie retira lo de otra persona', pg_temp.leo(1) = array['corto-2', 'de tres-2']);
select public.retirar_pensamiento(pg_temp.lectura(1), 1), public.retirar_pensamiento(pg_temp.lectura(1), 1);
select pg_temp.debe('se retira el propio, y repetirlo da igual', pg_temp.leo(1) = array['de tres-2']);
select pg_temp.soy(7);
select pg_temp.debe('y deja de verse', pg_temp.leo(1) = array['de tres-7']);

-- ── Quitar de la lista, dejar de recibir y avisar ────────────────────────

select set_config('prueba.pensamiento', (select id::text from public.group_reading_thoughts), false);
select public.quitar_pensamiento_de_mi_lista(current_setting('prueba.pensamiento')::uuid);
select public.quitar_pensamiento_de_mi_lista(current_setting('prueba.pensamiento')::uuid);
select pg_temp.debe('se quita de la lista', pg_temp.leo(1) = '{}'
  and (select count(*) = 1 from public.hidden_reading_thoughts));
select pg_temp.soy(3);
select public.enviar_pensamiento(pg_temp.lectura(1), 2, pg_temp.copias('corregido-', 2, 3, 7));
select pg_temp.debe('quien lo escribió no lo sabe: ve su copia, envía a las tres y no lee la lista ajena',
  pg_temp.leo(1) = array['corregido-3'] and not exists (select 1 from public.hidden_reading_thoughts));
select pg_temp.soy(7);
select pg_temp.debe('corregirlo no lo vuelve a poner delante de quien lo quitó', pg_temp.leo(1) = '{}');
select pg_temp.soy(2);
select public.quitar_pensamiento_de_mi_lista(current_setting('prueba.pensamiento')::uuid);
select pg_temp.debe('nadie quita nada de la lista de otra persona', pg_temp.leo(1) = array['corregido-2']
  and not exists (select 1 from public.hidden_reading_thoughts));

-- La dos deja de recibir de la tres, que comparte su avance y ha escrito.
select public.enviar_pensamiento(pg_temp.lectura(1), 3, pg_temp.copias('de dos-', 2, 3, 7));
select pg_temp.da('PT404', 'dejó de recibir de sí misma',
  'select public.dejar_de_recibir_de_lectura(pg_temp.lectura(1), auth.uid())');
select pg_temp.da('PT404', 'dejó de recibir de quien no participa: así se sabría quién está',
  'select public.dejar_de_recibir_de_lectura(pg_temp.lectura(1), pg_temp.persona(4))');
select public.dejar_de_recibir_de_lectura(pg_temp.lectura(1), pg_temp.persona(3));
select public.dejar_de_recibir_de_lectura(pg_temp.lectura(1), pg_temp.persona(3));
select pg_temp.debe('no ve ni su pensamiento, ni su marca, ni su ánimo',
  pg_temp.leo(1) = array['de dos-2'] and pg_temp.han_leido(1) = '{}');
select pg_temp.debe('tampoco le sella nada',
  (select array_agg(right(user_id::text, 1) order by user_id) = array['2', '7']
     from public.destinatarios_de_lectura(pg_temp.lectura(1))));
select pg_temp.debe('y si se cuela en la lista, no le llega',
  (select sent = 2 from public.enviar_pensamiento(pg_temp.lectura(1), 4, pg_temp.copias('cuatro-', 2, 3, 7))));
select public.compartir_mi_avance(pg_temp.lectura(1), true), public.marcar_lecturas(pg_temp.lectura(1), '[{"numero": 1}]');
select pg_temp.soy(3);
select pg_temp.debe('lo que ya le había enviado se retira', pg_temp.leo(1) = array['corregido-3']);
select pg_temp.debe('quien envía no se entera: la sigue viendo como destinataria y le «llega» igual',
  (select count(*) = 3 from public.destinatarios_de_lectura(pg_temp.lectura(1)))
  and (select sent = 3 from public.enviar_pensamiento(pg_temp.lectura(1), 2, pg_temp.copias('insiste-', 2, 3, 7)))
  and pg_temp.han_leido(1) = array['2:1', '3:1:amen']
  and pg_temp.participan(1) = array['2', '3', '7']);
select pg_temp.soy(2);
select pg_temp.debe('y lo nuevo tampoco se ve', pg_temp.leo(1) = array['cuatro-2', 'de dos-2']);
select public.volver_a_recibir(pg_temp.persona(3));
select pg_temp.debe('al volver a recibir, vuelve', pg_temp.leo(1) = array['cuatro-2', 'de dos-2', 'insiste-2']
  and pg_temp.han_leido(1) = array['2:1', '3:1:amen']);

-- De una oración a una lectura: dejar de recibir es de la persona, venga de donde venga.
reset role;
insert into public.prayers (id, user_id, status, visibility, encrypted_payload, key_id, nonce)
  values ('27000000-0000-4000-8000-0000000000d3', pg_temp.persona(3), 'active', 'private', 'sobre',
          gen_random_uuid(), 'n');
set role authenticated;
select pg_temp.soy(3);
insert into public.prayer_shares (id, prayer_id, owner_user_id, recipient_user_id, shared_via,
    shared_via_id, encrypted_shared_payload, encrypted_content_key, nonce)
  values ('27000000-0000-4000-8000-0000000000c3', '27000000-0000-4000-8000-0000000000d3', auth.uid(),
          pg_temp.persona(2), 'group', '27000000-0000-4000-8000-0000000000b1', 'sellado', 'ef', 'n');
select pg_temp.soy(2);
select public.dejar_de_recibir('27000000-0000-4000-8000-0000000000c3');
select pg_temp.debe('dejar de recibir desde una oración calla también sus lecturas',
  pg_temp.leo(1) = array['cuatro-2', 'de dos-2'] and pg_temp.han_leido(1) = array['2:1']
  and not exists (select 1 from public.prayer_shares));
select public.volver_a_recibir(pg_temp.persona(3));

-- Avisar.
select set_config('prueba.pensamiento', (select id::text from public.group_reading_thoughts
                                          where author_user_id = pg_temp.persona(3)), false);
select pg_temp.soy(7);
select pg_temp.da('PT404', 'se avisó de lo que recibió otra persona',
  $$select public.avisar_de_lectura(pg_temp.lectura(1), 'hate', false, current_setting('prueba.pensamiento')::uuid)$$);
select pg_temp.soy(2);
select pg_temp.da('PT404', 'se avisó de un pensamiento como si fuera de otra lectura',
  $$select public.avisar_de_lectura(pg_temp.lectura(2), 'hate', false, current_setting('prueba.pensamiento')::uuid)$$);
select pg_temp.da('23514', 'se aceptó un motivo que no existe',
  $$select public.avisar_de_lectura(pg_temp.lectura(1), 'porque sí', false, current_setting('prueba.pensamiento')::uuid)$$);
select pg_temp.da('PT404', 'se avisó de un título propio',
  $$select public.avisar_de_lectura(pg_temp.lectura(1), 'hate')$$);
select public.avisar_de_lectura(pg_temp.lectura(1), 'hate', false, current_setting('prueba.pensamiento')::uuid);
select public.avisar_de_lectura(pg_temp.lectura(1), 'privacy', true, current_setting('prueba.pensamiento')::uuid);
select pg_temp.debe('de lo que se avisa deja de verse, y con lo demás de esa persona si se pide',
  pg_temp.leo(1) = array['cuatro-2', 'de dos-2'] and pg_temp.han_leido(1) = array['2:1']);
select public.volver_a_recibir(pg_temp.persona(3));
select pg_temp.debe('y no vuelve aunque se vuelva a recibir de ella', pg_temp.leo(1) = array['cuatro-2', 'de dos-2']);
select pg_temp.soy(3);
select public.avisar_de_lectura(pg_temp.lectura(1), 'other');
select pg_temp.debe('avisar del título no saca de la lectura', pg_temp.veo(1));
select pg_temp.soy(5);
select pg_temp.da('PT404', 'avisó de un título alguien de otra iglesia',
  $$select public.avisar_de_lectura(pg_temp.lectura(1), 'hate')$$);
reset role;
select pg_temp.debe('queda de quién es, qué es y por dónde llegó. Ni el título ni el texto',
  (select array_agg(array[right(reported_user_id::text, 1), content_type, shared_via, reason::text,
                          (prayer_id = coalesce(nullif(current_setting('prueba.pensamiento'), '')::uuid, prayer_id))::text]
                    order by content_type)
        = array[['2', 'group_reading', 'church', 'other', 'false'],
                ['3', 'reading_thought', 'reading', 'privacy', 'true']]
     from public.abuse_reports where reporter_user_id in (pg_temp.persona(2), pg_temp.persona(3))));
select pg_temp.debe('un aviso de una oración sigue siéndolo',
  (select column_default like '%prayer%' from information_schema.columns
    where table_schema = 'public' and table_name = 'abuse_reports' and column_name = 'content_type'));

-- Quien tiene suspendido compartir.
set role authenticated;
select pg_temp.soy(3);
select public.enviar_pensamiento(pg_temp.lectura(1), 4, pg_temp.copias('el de antes-', 3, 7));
select pg_temp.soy(7);
select pg_temp.debe('antes de suspenderla se lee', 'el de antes-7' = any (pg_temp.leo(1)));
reset role;
insert into public.sharing_suspensions (user_id) values (pg_temp.persona(3));
set role authenticated;
select pg_temp.soy(3);
select pg_temp.da('PT403', 'envió quien tiene suspendido compartir',
  $$select * from public.enviar_pensamiento(pg_temp.lectura(1), 1, pg_temp.copias('x', 2))$$);
select pg_temp.da('PT403', 'supo a quién sellar quien tiene suspendido compartir',
  'select * from public.destinatarios_de_lectura(pg_temp.lectura(1))');
select pg_temp.da('PT403', 'propuso una quien tiene suspendido compartir', $$select pg_temp.propone(5, 'group')$$);
select pg_temp.debe('y sigue leyendo lo suyo', pg_temp.leo(1) = array['el de antes-3', 'insiste-3']);
select pg_temp.soy(7);
select pg_temp.debe('lo que ya había enviado deja de verse', not ('el de antes-7' = any (pg_temp.leo(1))));
reset role;
delete from public.sharing_suspensions where user_id = pg_temp.persona(3);
set role authenticated;
select pg_temp.soy(3);
select public.retirar_pensamiento(pg_temp.lectura(1), 4);

-- ── Lo que hace quien organiza ───────────────────────────────────────────

select pg_temp.soy(3);
select pg_temp.da('42501', 'puso un descanso quien no organiza',
  'select public.poner_descanso(pg_temp.lectura(1), current_date, current_date)');
select pg_temp.da('42501', 'quitó un descanso quien no organiza',
  'select public.quitar_descanso(pg_temp.lectura(1), current_date)');
select pg_temp.da('42501', 'cambió el título quien no organiza',
  $$select public.renombrar_lectura(pg_temp.lectura(1), 'Mío')$$);
select pg_temp.da('42501', 'terminó la lectura quien no organiza', 'select public.terminar_lectura(pg_temp.lectura(1))');
select pg_temp.da('42501', 'la retiró quien no organiza', 'select public.retirar_lectura(pg_temp.lectura(1))');

select pg_temp.soy(2);
create or replace function pg_temp.descansos() returns text language sql as $$
  select coalesce(string_agg(((uno ->> 'desde')::date - current_date) || '-' || ((uno ->> 'hasta')::date - current_date),
                             ' ' order by orden), '')
    from public.group_readings, jsonb_array_elements(pauses) with ordinality todas (uno, orden)
   where id = pg_temp.lectura(1);
$$;
create or replace function pg_temp.descansa(p_desde int, p_hasta int) returns text language sql as $$
  select pg_temp.descansos() from (select public.poner_descanso(pg_temp.lectura(1), current_date + p_desde, current_date + p_hasta)) ya;
$$;
select pg_temp.descansa(20, 26);
select pg_temp.descansa(5, 6);
select pg_temp.debe('los descansos se guardan en orden', pg_temp.descansos() = '5-6 20-26');
select pg_temp.descansa(5, 6);
select pg_temp.debe('repetir uno no lo duplica', pg_temp.descansos() = '5-6 20-26');
select pg_temp.descansa(24, 28);
select pg_temp.debe('uno que pisa a otro se junta con él', pg_temp.descansos() = '5-6 20-28');
select pg_temp.descansa(21, 22);
select pg_temp.debe('y uno de dentro no lo acorta', pg_temp.descansos() = '5-6 20-28');
select pg_temp.descansa(6, 21);
select pg_temp.debe('uno que pisa a dos los junta', pg_temp.descansos() = '5-28');
select public.quitar_descanso(pg_temp.lectura(1), current_date + 5), public.quitar_descanso(pg_temp.lectura(1), current_date + 5);
select pg_temp.debe('se quita, y repetirlo da igual', pg_temp.descansos() = '');
select pg_temp.da('22023', 'se aceptó un descanso del revés', 'select pg_temp.descansa(6, 5)');
select pg_temp.da('22023', 'se aceptó un descanso de medio año', 'select pg_temp.descansa(1, 180)');
select pg_temp.da('22023', 'se aceptó uno de antes de empezar', 'select pg_temp.descansa(-9, -8)');
select pg_temp.da('22023', 'se aceptó uno sin final',
  'select public.poner_descanso(pg_temp.lectura(1), current_date, null)');
select pg_temp.da('22023', 'se aceptó uno sin comienzo',
  'select public.poner_descanso(pg_temp.lectura(1), null, current_date)');
select pg_temp.debe('caben doce', (select bool_and(pg_temp.descansa(n * 10, n * 10) <> '') from generate_series(1, 12) n));
select pg_temp.da('PT409', 'cupo un descanso más', 'select pg_temp.descansa(130, 130)');
select pg_temp.descansa(10, 20);
select pg_temp.debe('con doce, juntar dos sí cabe', pg_temp.descansos() like '10-20 30-30 %');

select public.renombrar_lectura(pg_temp.lectura(1), '  La vida de Jesús ');
select pg_temp.debe('se cambia el título', (select title = 'La vida de Jesús' from public.group_readings where id = pg_temp.lectura(1)));
select pg_temp.da('23514', 'se quedó sin título', $$select public.renombrar_lectura(pg_temp.lectura(1), ' ')$$);

-- ── Salir ────────────────────────────────────────────────────────────────

-- Siete personas, y se va quien organiza: pasa a quien más tiempo lleva.
reset role;
update public.group_reading_members set joined_at = now() - interval '9 days'
 where reading_id = pg_temp.lectura(1) and user_id = pg_temp.persona(7);
set role authenticated;
select pg_temp.soy(2);
select public.salir_de_lectura(pg_temp.lectura(1)), public.salir_de_lectura(pg_temp.lectura(1));
select pg_temp.debe('quien sale no ve nada de dentro, y sí la ficha, para poder volver',
  pg_temp.participan(1) = '{}' and pg_temp.leo(1) = '{}' and pg_temp.han_leido(1) = '{}'
  and (select not participates and people = 2 from public.lecturas_en_grupo() where id = pg_temp.lectura(1)));
select pg_temp.soy(7);
select pg_temp.debe('la organiza quien más tiempo lleva',
  (select organizer_user_id = auth.uid() and status = 'active' from public.group_readings where id = pg_temp.lectura(1)));
select pg_temp.debe('y lo de quien salió se ha ido con ella',
  pg_temp.participan(1) = array['3', '7'] and pg_temp.han_leido(1) = array['3:1:amen']
  and pg_temp.leo(1) = array[]::text[]);
select pg_temp.soy(2);
select public.unirse_a_lectura(pg_temp.lectura(1));
select pg_temp.debe('al volver no organiza, no comparte y no recupera lo que se retiró',
  pg_temp.leo(1) = '{}' and pg_temp.han_leido(1) = array['3:1:amen']
  and (select not shares_progress and organizer_user_id = pg_temp.persona(7)
         from public.lecturas_en_grupo() where id = pg_temp.lectura(1)));

-- Avisar del título apunta a quien lo escribió, no a quien ha heredado la lectura.
select pg_temp.soy(3);
-- Y de un título no se puede dejar de recibir: apuntaría en su propia lista quién lo escribió.
select pg_temp.da('22023', 'con un aviso se supo quién escribió el título',
  $$select public.avisar_de_lectura(pg_temp.lectura(1), 'fraud', true)$$);
select public.avisar_de_lectura(pg_temp.lectura(1), 'fraud');
reset role;
select pg_temp.debe('del título responde quien lo escribió',
  (select reported_user_id = pg_temp.persona(2) from public.abuse_reports where content_type = 'group_reading')
  and not exists (select 1 from public.user_blocks where user_id = pg_temp.persona(3)));
update public.abuse_reports set reviewed_at = now() where content_type = 'group_reading';
set role authenticated;
select pg_temp.soy(7);
select public.renombrar_lectura(pg_temp.lectura(1), 'La vida de Jesús');
reset role;
select pg_temp.debe('dejar el mismo título no lo hace suyo',
  (select title_author_user_id = pg_temp.persona(2) from public.group_readings where id = pg_temp.lectura(1)));
set role authenticated;
select public.renombrar_lectura(pg_temp.lectura(1), 'Algo feo');
select pg_temp.soy(3);
select public.avisar_de_lectura(pg_temp.lectura(1), 'hate');
reset role;
select pg_temp.debe('si lo cambia otra persona, el aviso es de ella y está por mirar',
  (select reported_user_id = pg_temp.persona(7) and reviewed_at is null
     from public.abuse_reports where content_type = 'group_reading'));
delete from public.user_blocks;
set role authenticated;

-- Salir del grupo, y de la iglesia.
select pg_temp.soy(7);
select public.compartir_mi_avance(pg_temp.lectura(1), true), public.marcar_lecturas(pg_temp.lectura(1), '[{"numero": 2}]');
update public.group_memberships set status = 'left' where user_id = auth.uid();
select pg_temp.debe('salir del grupo saca de su lectura', not pg_temp.veo(1) and pg_temp.participan(1) = '{}');
select pg_temp.soy(3);
select pg_temp.debe('sus marcas se van y la organiza quien queda',
  pg_temp.han_leido(1) = array['3:1:amen'] and pg_temp.participan(1) = array['2', '3']
  and (select organizer_user_id = auth.uid() from public.group_readings where id = pg_temp.lectura(1)));
select pg_temp.soy(4);
update public.church_memberships set membership_status = 'left' where user_id = auth.uid();
select pg_temp.debe('salir de la iglesia saca de sus lecturas', not pg_temp.veo(2));
select pg_temp.soy(2);
select pg_temp.debe('y quienes quedan ya no ven a quien se fue', pg_temp.participan(2) = array['2']);
reset role;
select pg_temp.debe('quien vuelve a la iglesia no vuelve solo a la lectura',
  (select left_at is not null from public.group_reading_members
    where user_id = pg_temp.persona(4) and reading_id = pg_temp.lectura(2)));
update public.church_memberships set membership_status = 'active' where user_id = pg_temp.persona(4);

-- Un grupo que se cierra.
update public.group_memberships set status = 'active' where user_id = pg_temp.persona(7);
update public.church_groups set status = 'closed' where id = '27000000-0000-4000-8000-0000000000b1';
set role authenticated;
select pg_temp.soy(7);
select pg_temp.debe('en un grupo cerrado no se ofrece la lectura', not pg_temp.veo(1));
select pg_temp.da('PT404', 'se unió a la de un grupo cerrado', 'select public.unirse_a_lectura(pg_temp.lectura(1))');
select pg_temp.da('42501', 'se propuso una en un grupo cerrado', $$select pg_temp.propone(6, 'group')$$);
select pg_temp.soy(3);
select pg_temp.debe('quien ya leía sigue', pg_temp.veo(1) and pg_temp.participan(1) = array['2', '3']);
select public.unirse_a_lectura(pg_temp.lectura(1), null, true);
reset role;
update public.church_groups set status = 'active' where id = '27000000-0000-4000-8000-0000000000b1';

-- ── Terminar, y quedarse sin nadie ───────────────────────────────────────

set role authenticated;
select pg_temp.soy(3);
select public.terminar_lectura(pg_temp.lectura(1)), public.terminar_lectura(pg_temp.lectura(1));
select pg_temp.debe('terminada, la sigue viendo quien participaba, y puede ponerse al día',
  (select status = 'finished' and finished_at is not null from public.lecturas_en_grupo() where id = pg_temp.lectura(1)));
select public.marcar_lecturas(pg_temp.lectura(1), '[{"numero": 4}]');
select pg_temp.da('PT410', 'se puso un descanso en una terminada',
  'select public.poner_descanso(pg_temp.lectura(1), current_date, current_date)');
select pg_temp.soy(7);
select pg_temp.debe('ya no se ofrece a quien no estaba', not pg_temp.veo(1));
select pg_temp.da('PT410', 'se unió a una terminada', 'select public.unirse_a_lectura(pg_temp.lectura(1))');

select pg_temp.soy(2);
select public.salir_de_lectura(pg_temp.lectura(2));
reset role;
select pg_temp.debe('sin nadie se cierra, y nadie la organiza',
  (select status = 'finished' and finished_at is not null and organizer_user_id is null
     from public.group_readings where id = pg_temp.lectura(2)));
set role authenticated;
select pg_temp.soy(4);
select pg_temp.debe('el código dice que terminó',
  (select status = 'finished' from public.lectura_por_codigo(current_setting('prueba.codigo'))));
select pg_temp.da('PT410', 'se unió a una que se quedó sin nadie',
  $$select public.unirse_a_lectura(pg_temp.lectura(2), current_setting('prueba.codigo'))$$);

-- ── La de toda la iglesia ────────────────────────────────────────────────

select pg_temp.soy(1);
select pg_temp.propone(7, 'church', 'Toda la iglesia lee Juan');
select pg_temp.soy(4);
select pg_temp.debe('la ve cualquiera de la iglesia', pg_temp.veo(7));
select public.unirse_a_lectura(pg_temp.lectura(7), null, true);
select pg_temp.soy(2);
select public.unirse_a_lectura(pg_temp.lectura(7), null, true);
select public.marcar_lecturas(pg_temp.lectura(7), '[{"numero": 1, "animo": "praying_for_group"}]');
reset role;
update public.church_memberships set role = 'leader' where user_id = pg_temp.persona(2);
set role authenticated;
select pg_temp.soy(1);
select pg_temp.debe('quien lidera y participa ve lo mismo que cualquiera que participe',
  pg_temp.participan(7) = array['1', '2', '4'] and pg_temp.han_leido(7) = array['2:1:praying_for_group']);
select public.salir_de_lectura(pg_temp.lectura(7));
select pg_temp.debe('y si sale, deja de verlo', pg_temp.participan(7) = '{}' and pg_temp.han_leido(7) = '{}');
select pg_temp.soy(4);
select pg_temp.debe('la hereda quien lidera, aunque haya llegado después',
  (select organizer_user_id = pg_temp.persona(2) from public.group_readings where id = pg_temp.lectura(7)));
-- No recibir nada de quien la propone, sin participar.
select pg_temp.soy(3);
reset role;
insert into public.user_blocks (user_id, blocked_user_id) values
  (pg_temp.persona(3), pg_temp.persona(1)), (pg_temp.persona(4), pg_temp.persona(1));
set role authenticated;
select pg_temp.debe('lo que propone alguien de quien no se recibe no se ofrece', not pg_temp.veo(7));
select pg_temp.soy(4);
select pg_temp.debe('y si ya se participaba, sigue estando', pg_temp.veo(7));
reset role;
delete from public.user_blocks;

-- Pedir la eliminación de la cuenta.
set role authenticated;
select pg_temp.soy(2);
insert into public.account_deletion_requests (user_id) values (auth.uid());
select pg_temp.debe('pedir la eliminación saca de todas', pg_temp.participan(7) = '{}' and pg_temp.participan(1) = '{}');
select pg_temp.soy(4);
select pg_temp.debe('y quienes quedan dejan de verla',
  pg_temp.participan(7) = array['4'] and pg_temp.han_leido(7) = '{}');
select pg_temp.debe('y si no queda nadie que lidere, sigue sin que la organice nadie',
  (select organizer_user_id is null and status = 'active' and not can_remove
     from public.lecturas_en_grupo() where id = pg_temp.lectura(7)));

-- ── Retirarla ────────────────────────────────────────────────────────────

select public.marcar_lecturas(pg_temp.lectura(7), '[{"numero": 1}]');
select public.enviar_pensamiento(pg_temp.lectura(7), 1, pg_temp.copias('de cuatro-', 4));
select pg_temp.soy(3);
select pg_temp.da('PT404', 'la retiró quien ni participa ni lidera', 'select public.retirar_lectura(pg_temp.lectura(7))');
select pg_temp.soy(1);
select public.retirar_lectura(pg_temp.lectura(7)), public.retirar_lectura(pg_temp.lectura(7));
select pg_temp.debe('retirada, no la ve ni quien lidera', not pg_temp.veo(7));
select pg_temp.soy(4);
select pg_temp.debe('ni quien participaba, por ningún sitio',
  not pg_temp.veo(7) and pg_temp.participan(7) = '{}' and pg_temp.han_leido(7) = '{}' and pg_temp.leo(7) = '{}'
  and not exists (select 1 from public.group_readings where id = pg_temp.lectura(7)));
select pg_temp.da('PT404', 'se unió a una retirada', 'select public.unirse_a_lectura(pg_temp.lectura(7))');
select pg_temp.da('PT404', 'se marcó en una retirada',
  $$select public.marcar_lecturas(pg_temp.lectura(7), '[{"numero": 1}]')$$);
select public.salir_de_lectura(pg_temp.lectura(7));
-- Se vio, se retiró y luego se avisa: vale.
select public.avisar_de_lectura(pg_temp.lectura(7), 'hate');
reset role;
select pg_temp.debe('de dentro no queda nada',
  not exists (select 1 from public.group_reading_marks where reading_id = pg_temp.lectura(7))
  and not exists (select 1 from public.group_reading_thoughts
                   where reading_id = pg_temp.lectura(7) and encrypted_shared_payload <> 'retirado'));

-- ── Topes ────────────────────────────────────────────────────────────────

set role authenticated;
select pg_temp.soy(3);
select pg_temp.debe('caben diez a la vez',
  (select count(*) = 10 from (select pg_temp.propone(n, 'group') from generate_series(10, 19) n) ya));
select pg_temp.da('PT429', 'se organizaron once a la vez', $$select pg_temp.propone(20, 'group')$$);
select pg_temp.debe('repetir una de las diez sí se puede', pg_temp.propone(19, 'group') is null);
select public.terminar_lectura(pg_temp.lectura(19));
select pg_temp.propone(20, 'group');
do $$
begin
  for n in 11..18 loop
    perform public.retirar_lectura(pg_temp.lectura(n));
  end loop;
  for n in 21..28 loop
    perform pg_temp.propone(n, 'group');
  end loop;
  perform public.retirar_lectura(pg_temp.lectura(21));
  perform pg_temp.propone(29, 'group');
end $$;
select public.retirar_lectura(pg_temp.lectura(22));
select pg_temp.da('PT429', 'se propusieron y se retiraron sin fin', $$select pg_temp.propone(30, 'group')$$);

-- Quinientas personas.
reset role;
insert into auth.users (id, email)
  select ('27000000-0000-4000-8000-000000001' || lpad(n::text, 3, '0'))::uuid, 'monton-27-' || n || '@ejemplo.invalid'
    from generate_series(1, 499) n;
insert into public.group_reading_members (reading_id, user_id)
  select pg_temp.lectura(20), id from auth.users where email like 'monton-27-%';
set role authenticated;
select pg_temp.soy(2);
select pg_temp.da('PT409', 'entró la 501', 'select public.unirse_a_lectura(pg_temp.lectura(20))');
select pg_temp.soy(3);
select public.unirse_a_lectura(pg_temp.lectura(20), null, true);
select pg_temp.debe('quien ya estaba sí puede cambiar de opinión con todo lleno',
  (select people = 500 and shares_progress from public.lecturas_en_grupo() where id = pg_temp.lectura(20)));
reset role;
delete from auth.users where email like 'monton-27-%';

-- ── Sin sesión, o con un teléfono retirado ───────────────────────────────

create or replace function pg_temp.todas() returns text[] language sql as $$
  select array[
    $q$select pg_temp.propone(31, 'group')$q$,
    'select * from public.lecturas_en_grupo()',
    $q$select * from public.lectura_por_codigo('x')$q$,
    'select public.unirse_a_lectura(pg_temp.lectura(20))',
    'select public.salir_de_lectura(pg_temp.lectura(20))',
    'select public.compartir_mi_avance(pg_temp.lectura(20), true)',
    $q$select public.marcar_lecturas(pg_temp.lectura(20), '[]')$q$,
    'select public.desmarcar_lectura(pg_temp.lectura(20), 1)',
    'select public.poner_descanso(pg_temp.lectura(20), current_date, current_date)',
    'select public.quitar_descanso(pg_temp.lectura(20), current_date)',
    $q$select public.renombrar_lectura(pg_temp.lectura(20), 'x')$q$,
    'select public.terminar_lectura(pg_temp.lectura(20))',
    'select public.retirar_lectura(pg_temp.lectura(20))',
    'select * from public.destinatarios_de_lectura(pg_temp.lectura(20))',
    $q$select * from public.enviar_pensamiento(pg_temp.lectura(20), 1, '[]')$q$,
    'select public.retirar_pensamiento(pg_temp.lectura(20), 1)',
    'select public.quitar_pensamiento_de_mi_lista(gen_random_uuid())',
    'select public.dejar_de_recibir_de_lectura(pg_temp.lectura(20), gen_random_uuid())',
    $q$select public.avisar_de_lectura(pg_temp.lectura(20), 'other')$q$,
    'select * from public.lecturas_sin_iglesia()',
    'select public.sacar_de_lectura(pg_temp.lectura(20), gen_random_uuid())',
    $q$select public.ponerme_nombre_en_lectura(pg_temp.lectura(20), 'x')$q$
  ];
$$;
select pg_temp.debe('están todas las que se pueden llamar',
  (select count(*) = 22 from pg_proc where pronamespace = 'public'::regnamespace
     and proname ~ '(lectura|pensamiento|descanso|mi_avance)' and proname !~ '^fn_')
  and cardinality(pg_temp.todas()) = 22);

set role authenticated;
select pg_temp.soy(3);
select set_config('request.jwt.claims', '{"session_id": "27000000-0000-4000-8000-0000000000f1"}', false);
insert into public.devices (user_id, device_public_id, platform, last_seen_at)
  values (auth.uid(), 'telefono-27', 'ios', now());
select pg_temp.debe('un teléfono autorizado la ve', pg_temp.veo(20));
reset role;
update public.devices set status = 'revoked', revoked_at = now() where user_id = pg_temp.persona(3);
set role authenticated;
do $$
declare
  v_una text;
begin
  foreach v_una in array pg_temp.todas() || array[
    'select 1 from public.group_readings', 'select 1 from public.group_reading_members',
    'select 1 from public.group_reading_marks', 'select 1 from public.group_reading_thoughts'
  ] loop
    perform pg_temp.da('PT401', 'un teléfono retirado pudo: ' || v_una, v_una);
  end loop;
end $$;
select set_config('request.jwt.claims', '', false);

-- Con la sesión vacía, y sin haber entrado.
select set_config('request.jwt.claim.sub', '', false);
do $$
declare
  v_una text;
begin
  foreach v_una in array pg_temp.todas() loop
    perform pg_temp.da('42501', 'sin saber quién es pudo: ' || v_una, v_una);
  end loop;
end $$;
set role anon;
do $$
declare
  v_una text;
begin
  foreach v_una in array pg_temp.todas() loop
    perform pg_temp.da('42501', 'sin sesión pudo: ' || v_una, v_una);
  end loop;
end $$;

-- ── Lo que queda después ─────────────────────────────────────────────────

reset role;
-- La siete tiene un aviso pendiente de una lectura retirada; las demás retiradas, no.
select pg_temp.debe('antes de limpiar están',
  (select count(*) > 5 from public.group_readings where deleted_at is not null));
select public.fn_limpiar_comparticiones();
select pg_temp.debe('lo de hace poco no se toca',
  (select count(*) > 5 from public.group_readings where deleted_at is not null));
update public.group_readings set deleted_at = now() - interval '31 days' where deleted_at is not null;
update public.group_readings set finished_at = now() - interval '31 days' where status = 'finished';
update public.group_reading_thoughts set revoked_at = now() - interval '31 days' where revoked_at is not null;
update public.group_reading_members set left_at = now() - interval '31 days' where left_at is not null;
select public.fn_limpiar_comparticiones();
select pg_temp.debe('al mes se borra lo retirado, menos lo que está por mirar',
  (select array_agg(id) = array[pg_temp.lectura(7)] from public.group_readings where deleted_at is not null));
select pg_temp.debe('y la que se quedó sin nadie, pero no la terminada en la que alguien sigue',
  not exists (select 1 from public.group_readings where id = pg_temp.lectura(2))
  and exists (select 1 from public.group_readings where id = pg_temp.lectura(1) and status = 'finished'));
select pg_temp.debe('y los pensamientos retirados, y las filas de quien salió',
  not exists (select 1 from public.group_reading_thoughts where revoked_at is not null)
  and not exists (select 1 from public.group_reading_members where left_at is not null));
update public.abuse_reports set reviewed_at = now() where prayer_id = pg_temp.lectura(7);
select public.fn_limpiar_comparticiones();
select pg_temp.debe('una vez mirado, también',
  not exists (select 1 from public.group_readings where deleted_at is not null));

-- Borrar cuentas de golpe, sin pasar por la solicitud, no deja lecturas sin quien las organice.
set role authenticated;
select pg_temp.soy(7);
select public.unirse_a_lectura(pg_temp.lectura(20), null, true);
select public.marcar_lecturas(pg_temp.lectura(20), '[{"numero": 1}]');
select public.enviar_pensamiento(pg_temp.lectura(20), 1, pg_temp.copias('siete-', 3, 7));
select pg_temp.soy(3);
select public.enviar_pensamiento(pg_temp.lectura(20), 1, pg_temp.copias('tres-', 3, 7));
reset role;
delete from auth.users where id = pg_temp.persona(3);
select pg_temp.debe('al borrar una cuenta la lectura pasa a quien queda, con lo suyo intacto',
  (select organizer_user_id = pg_temp.persona(7) and status = 'active' and title_author_user_id is null
     from public.group_readings where id = pg_temp.lectura(20))
  and pg_temp.han_leido(20) = array['7:1'] and pg_temp.leo(20) = array['siete-7']);
set role authenticated;
select pg_temp.soy(7);
select pg_temp.da('PT404', 'se avisó de un título que ya no es de nadie',
  $$select public.avisar_de_lectura(pg_temp.lectura(20), 'other')$$);
reset role;

-- Y que un grupo o una iglesia se borren enteros tampoco se atasca.
delete from public.church_groups where id = '27000000-0000-4000-8000-0000000000b1';
select pg_temp.debe('con el grupo se van sus lecturas', not exists (select 1 from public.group_readings));
set role authenticated;
select pg_temp.soy(4);
select pg_temp.propone(40, 'invited');
reset role;
delete from public.churches where id in ('27000000-0000-4000-8000-0000000000a1', '27000000-0000-4000-8000-0000000000a2');
select pg_temp.debe('con la iglesia también, y no queda nada',
  not exists (select 1 from public.group_readings) and not exists (select 1 from public.group_reading_members)
  and not exists (select 1 from public.group_reading_marks) and not exists (select 1 from public.group_reading_thoughts));
delete from auth.users where id in (select pg_temp.persona(n) from generate_series(1, 7) n);

select 'lectura en grupo verificada' as resultado;
