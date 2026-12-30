-- Lo que cierra la migración 0032: el identificador ocupado, los sobres que no se
-- borran, la asistencia que no se inventa y el tope diario del asistente.
--
-- Abel y Berta son de la misma iglesia, así que cada uno puede saber el identificador del
-- otro. Carmen la lidera. Datos ficticios (invariante 15).

\set ON_ERROR_STOP on

reset role;
select set_config('request.jwt.claims', '', false);

insert into auth.users (id, email) values
  ('20000000-0000-4000-8000-000000000001', 'abel-20@ejemplo.invalid'),
  ('20000000-0000-4000-8000-000000000002', 'berta-20@ejemplo.invalid'),
  ('20000000-0000-4000-8000-000000000003', 'carmen-20@ejemplo.invalid');
insert into public.churches (id, name, slug) values
  ('20000000-0000-4000-8000-0000000000a1', 'Iglesia veinte', 'iglesia-veinte');
insert into public.church_memberships (church_id, user_id, role, membership_status) values
  ('20000000-0000-4000-8000-0000000000a1', '20000000-0000-4000-8000-000000000001', 'member', 'active'),
  ('20000000-0000-4000-8000-0000000000a1', '20000000-0000-4000-8000-000000000002', 'member', 'active'),
  ('20000000-0000-4000-8000-0000000000a1', '20000000-0000-4000-8000-000000000003', 'leader', 'active');
insert into public.church_events (id, church_id, title, starts_at) values
  ('20000000-0000-4000-8000-0000000000e1', '20000000-0000-4000-8000-0000000000a1', 'Encuentro', now());
insert into public.bible_translations (id, code, name, language_code, license_type) values
  ('20000000-0000-4000-8000-0000000000b1', 'P20', 'De prueba', 'es', 'dominio_publico');

create function pg_temp.soy(p_quien int) returns void language sql as $$
  select set_config('request.jwt.claim.sub',
    '20000000-0000-4000-8000-00000000000' || p_quien, false);
$$;

/** Lo que se intenta tiene que dar error de permiso, no «cero filas». */
create function pg_temp.no_puede(p_que text, p_sql text) returns void
language plpgsql as $$
begin
  begin
    execute p_sql;
  exception
    when insufficient_privilege then return;
  end;
  raise exception 'FALLO GRAVE: %', p_que;
end $$;

create function pg_temp.debe(p_que text, p_bien boolean) returns void
language plpgsql as $$
begin
  if p_bien is not true then
    raise exception 'No se cumple: %', p_que;
  end if;
end $$;

-- ── El identificador ocupado ─────────────────────────────────────────────

/** Uno de cada, con los identificadores que saldrían de lo que Berta va a escribir. */
create function pg_temp.escribir(p_marca text) returns void language sql as $$
  insert into public.spiritual_pulses (id, user_id, pulse_date, mood_code)
    values ('20000000-0000-4000-8000-0000000000c1', auth.uid(), current_date, 'enPaz');
  insert into public.bible_highlights
    (id, user_id, translation_id, book_code, chapter_number, verse_start, verse_end, highlight_style)
    values ('20000000-0000-4000-8000-0000000000c1', auth.uid(),
            '20000000-0000-4000-8000-0000000000b1', 'PSA', 23, 1, 1, 'azul');
  insert into public.bible_bookmarks (id, user_id, translation_id, book_code, chapter_number)
    values ('20000000-0000-4000-8000-0000000000c1', auth.uid(),
            '20000000-0000-4000-8000-0000000000b1', 'PSA', 23);
  insert into public.life_library_items
    (id, user_id, source_type, source_id, encrypted_payload, key_id, nonce)
    values ('20000000-0000-4000-8000-0000000000c1', auth.uid(), 'diario',
            '20000000-0000-4000-8000-0000000000d1', p_marca, gen_random_uuid(), 'n');
$$;

/** Cuántas de las cuatro ve quien pregunta. */
create function pg_temp.las_mias() returns bigint language sql as $$
  select (select count(*) from public.spiritual_pulses)
       + (select count(*) from public.bible_highlights)
       + (select count(*) from public.bible_bookmarks)
       + (select count(*) from public.life_library_items);
$$;

set role authenticated;

-- Abel llega antes y ocupa los de Berta.
select pg_temp.soy(1);
select pg_temp.escribir('de-abel');
select pg_temp.soy(2);
select pg_temp.escribir('de-berta');
select pg_temp.debe('Berta guarda lo suyo aunque otra persona ocupe su identificador, y solo ve lo suyo',
  pg_temp.las_mias() = 4
  and (select encrypted_payload from public.life_library_items) = 'de-berta');

-- Cambiar lo propio no toca lo ajeno.
update public.life_library_items set encrypted_payload = 'de-berta-otra-vez'
 where id = '20000000-0000-4000-8000-0000000000c1';
select pg_temp.soy(1);
select pg_temp.debe('lo de Abel sigue igual',
  (select encrypted_payload from public.life_library_items) = 'de-abel');

-- Dentro de una misma persona el identificador sigue siendo único.
do $$
begin
  insert into public.spiritual_pulses (id, user_id, pulse_date, mood_code)
    values ('20000000-0000-4000-8000-0000000000c1', auth.uid(), current_date - 1, 'enPaz');
  raise exception 'Una persona puede tener dos registros con el mismo identificador';
exception
  when unique_violation then null;
end $$;
select pg_temp.no_puede('alguien escribió a nombre de otra persona',
  $$insert into public.spiritual_pulses (id, user_id, pulse_date, mood_code)
    values (gen_random_uuid(), '20000000-0000-4000-8000-000000000002', current_date - 2, 'enPaz')$$);

-- ── Y la purga no se confunde ────────────────────────────────────────────

reset role;
-- Que pase el tiempo, solo en la papelera de Abel. Sin disparadores, que lo impiden.
set session_replication_role = replica;
update public.spiritual_pulses set deleted_at = now() - interval '31 days'
 where user_id = '20000000-0000-4000-8000-000000000001';
update public.bible_highlights set deleted_at = now() - interval '31 days'
 where user_id = '20000000-0000-4000-8000-000000000001';
update public.bible_bookmarks set deleted_at = now() - interval '31 days'
 where user_id = '20000000-0000-4000-8000-000000000001';
update public.life_library_items set deleted_at = now() - interval '31 days'
 where user_id = '20000000-0000-4000-8000-000000000001';
set session_replication_role = origin;

do $$
declare
  v record;
begin
  select * into v from public.fn_purgar_papelera();
  if v.purgados <> 4 or v.tablas_fallidas <> 0 then
    raise exception 'FALLO GRAVE: la purga se ha llevado % registros en vez de 4 (% fallos)',
      v.purgados, v.tablas_fallidas;
  end if;
end $$;

-- Quién ha perdido qué, y a quién se le avisa.
set role authenticated;
select pg_temp.soy(2);
select pg_temp.debe('FALLO GRAVE: la papelera de Abel se ha llevado lo de Berta',
  pg_temp.las_mias() = 4 and (select count(*) = 0 from public.purged_records));
select pg_temp.soy(1);
select pg_temp.debe('lo vencido de Abel se ha purgado y sus dispositivos se enteran',
  pg_temp.las_mias() = 0 and (select count(*) = 4 from public.purged_records));
reset role;

-- Una tabla nueva que avise de lo que purga necesita las dos columnas con las que une.
do $$
declare
  v_tabla text;
begin
  select string_agg(tgrelid::regclass::text, ', ') into v_tabla
    from pg_trigger t
   where t.tgfoid = 'public.fn_anotar_purga()'::regprocedure
     and (select count(*) from pg_attribute a
           where a.attrelid = t.tgrelid and a.attname in ('user_id', 'id')) <> 2;
  if v_tabla is not null then
    raise exception 'La purga no podría distinguir de quién es lo de: %', v_tabla;
  end if;
end $$;

-- ── Los dispositivos y los sobres de clave ───────────────────────────────

set role authenticated;
select pg_temp.soy(2);
-- Lo que hace la aplicación al abrirse, dos veces, y al subir una clave.
insert into public.devices (user_id, device_public_id, platform, last_seen_at)
  values (auth.uid(), 'telefono-20', 'ios', now())
  on conflict (user_id, device_public_id) do update
    set user_id = excluded.user_id, device_public_id = excluded.device_public_id,
        platform = excluded.platform, last_seen_at = excluded.last_seen_at;
insert into public.devices (user_id, device_public_id, platform, last_seen_at)
  values (auth.uid(), 'telefono-20', 'ios', now())
  on conflict (user_id, device_public_id) do update
    set user_id = excluded.user_id, device_public_id = excluded.device_public_id,
        platform = excluded.platform, last_seen_at = excluded.last_seen_at;
insert into public.user_key_envelopes
  (user_id, key_id, key_type, encrypted_key, encryption_method, key_version)
  values (auth.uid(), '20000000-0000-4000-8000-0000000000f1', 'contenido', 'sobre', 'xchacha20poly1305', 1);

select pg_temp.no_puede('una sesión robada borró un sobre de clave',
  'delete from public.user_key_envelopes');
select pg_temp.no_puede('una sesión robada estropeó un sobre de clave',
  $$update public.user_key_envelopes set encrypted_key = 'basura'$$);
select pg_temp.no_puede('una sesión robada adelantó un sobre falso al bueno',
  $$insert into public.user_key_envelopes
      (user_id, key_id, key_type, encrypted_key, encryption_method, created_at)
    values (auth.uid(), '20000000-0000-4000-8000-0000000000f1', 'contenido', 'basura',
            'xchacha20poly1305', '2000-01-01')$$);
select pg_temp.no_puede('una sesión robada borró un dispositivo',
  'delete from public.devices');

-- Retirarlo y anotar por dónde se le avisa siguen siendo cosa de la aplicación.
update public.devices set push_token = 'direccion', push_updated_at = now()
 where device_public_id = 'telefono-20';
update public.devices set status = 'revoked', revoked_at = now()
 where device_public_id = 'telefono-20';
select pg_temp.debe('un dispositivo se sigue pudiendo retirar',
  (select status = 'revoked' from public.devices));

-- ── Las inscripciones a un evento ────────────────────────────────────────

/** Lo que manda la aplicación al apuntarse. */
create function pg_temp.apuntarse() returns varchar language sql as $$
  insert into public.event_registrations (event_id, user_id, status)
  values ('20000000-0000-4000-8000-0000000000e1', auth.uid(), 'registered')
  on conflict (event_id, user_id) do update
    set event_id = excluded.event_id, user_id = excluded.user_id, status = excluded.status
  returning status;
$$;

-- Berta se apunta diciendo que ya ha ido. Abel, como cualquiera.
insert into public.event_registrations (event_id, user_id, status, checked_in_at)
  values ('20000000-0000-4000-8000-0000000000e1', auth.uid(), 'attended', now());
select pg_temp.debe('apuntarse no es haber ido',
  (select status = 'registered' and checked_in_at is null from public.event_registrations));
select pg_temp.no_puede('alguien se dio por presente',
  $$update public.event_registrations set status = 'attended'$$);
select pg_temp.no_puede('alguien se puso hora de llegada',
  'update public.event_registrations set checked_in_at = now()');
select pg_temp.no_puede('alguien cambió de quién es su inscripción',
  $$update public.event_registrations set user_id = '20000000-0000-4000-8000-000000000001'$$);

select pg_temp.soy(1);
select pg_temp.debe('apuntarse', pg_temp.apuntarse() = 'registered');
update public.event_registrations set status = 'cancelled' where user_id = auth.uid();
select pg_temp.debe('anularlo',
  (select status = 'cancelled' from public.event_registrations where user_id = auth.uid()));
select pg_temp.debe('y volver a apuntarse', pg_temp.apuntarse() = 'registered');

-- Quien lidera pasa lista, y nada más.
select pg_temp.soy(3);
select pg_temp.no_puede('quien lidera puso la inscripción a nombre de otra persona',
  $$update public.event_registrations set user_id = '20000000-0000-4000-8000-000000000003'
     where user_id = '20000000-0000-4000-8000-000000000002'$$);
update public.event_registrations set status = 'attended', checked_in_at = now()
 where user_id = '20000000-0000-4000-8000-000000000002';
select pg_temp.debe('quien lidera anota quién ha venido',
  (select status = 'attended' and checked_in_at is not null from public.event_registrations
    where user_id = '20000000-0000-4000-8000-000000000002'));

select pg_temp.soy(2);
select pg_temp.debe('apuntarse otra vez no borra que estuvo', pg_temp.apuntarse() = 'attended');
select pg_temp.no_puede('alguien cambió la hora a la que le anotaron',
  'update public.event_registrations set checked_in_at = null');

-- ── El tope diario del asistente ─────────────────────────────────────────

select pg_temp.debe('caben las que dice el tope',
  public.fn_contar_consulta_ia(2) and public.fn_contar_consulta_ia(2));
select pg_temp.debe('y ninguna más', not public.fn_contar_consulta_ia(2));
select pg_temp.debe('un tope de cero o sin tope lo cierra',
  not public.fn_contar_consulta_ia(0) and not public.fn_contar_consulta_ia(null));
select pg_temp.no_puede('alguien leyó el contador', 'select * from public.assistant_usage');
select pg_temp.no_puede('alguien se puso el contador a cero',
  'update public.assistant_usage set request_count = 1');
select pg_temp.no_puede('alguien borró su contador', 'delete from public.assistant_usage');
select pg_temp.soy(1);
select pg_temp.debe('lo que gasta una persona no se lo quita a otra', public.fn_contar_consulta_ia(1));

reset role;
select pg_temp.debe('las que no cupieron no suman, y hay una sola fila por persona',
  (select array_agg(request_count order by user_id) = array[1, 2] from public.assistant_usage
    where user_id::text like '20000000%'));
-- Al día siguiente empieza de cero y de ayer no queda nada.
update public.assistant_usage set usage_date = usage_date - 1
 where user_id = '20000000-0000-4000-8000-000000000002';
set role authenticated;
select pg_temp.soy(2);
select pg_temp.debe('mañana se puede seguir', public.fn_contar_consulta_ia(2));
reset role;
select pg_temp.debe('y del día anterior no queda rastro',
  (select count(*) = 1 and min(request_count) = 1
          and min(usage_date) = (now() at time zone 'utc')::date
     from public.assistant_usage where user_id = '20000000-0000-4000-8000-000000000002'));

-- Sin sesión no se cuenta nada, y desde un teléfono retirado tampoco.
set role anon;
select pg_temp.no_puede('alguien sin cuenta gastó preguntas', 'select public.fn_contar_consulta_ia(5)');
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '', false);
select pg_temp.no_puede('alguien sin identificar gastó preguntas',
  'select public.fn_contar_consulta_ia(5)');
select pg_temp.soy(1);
select set_config('request.jwt.claims', '{"session_id": "20000000-0000-4000-8000-0000000000f2"}', false);
insert into public.devices (user_id, device_public_id, platform, last_seen_at)
  values (auth.uid(), 'otro-20', 'ios', now());
select pg_temp.debe('un teléfono autorizado pregunta', public.fn_contar_consulta_ia(5));
reset role;
update public.devices set status = 'revoked', revoked_at = now() where device_public_id = 'otro-20';
set role authenticated;
do $$
begin
  perform public.fn_contar_consulta_ia(5);
  raise exception 'FALLO GRAVE: un teléfono retirado sigue preguntando al asistente';
exception
  when sqlstate 'PT401' then null;
end $$;
reset role;

-- ── Con la cuenta se va también esto ─────────────────────────────────────

select set_config('request.jwt.claims', '', false);
select set_config('request.jwt.claim.sub', '', false);
delete from auth.users where id::text like '20000000-%';
select pg_temp.debe('no queda contador de quien ya no tiene cuenta',
  (select count(*) = 0 from public.assistant_usage where user_id::text like '20000000%'));
delete from public.churches where id = '20000000-0000-4000-8000-0000000000a1';
delete from public.bible_translations where id = '20000000-0000-4000-8000-0000000000b1';
