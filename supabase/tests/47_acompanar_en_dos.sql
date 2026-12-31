-- Acompañar a alguien, y que participe en lo suyo (migración 0047).
--
-- Dos preguntas en todo el archivo: si alguien puede leer lo que se apunta de una persona, y si
-- alguien puede acabar siendo acompañado, o seguir siéndolo, sin quererlo.
--
-- Datos ficticios (invariante 15).

\set ON_ERROR_STOP on

reset role;
select set_config('request.jwt.claims', '', false);
select set_config('request.jwt.claim.sub', '', false);

-- 1 acompaña; 2 es acompañada; 3 lidera su iglesia; 4 no es de ninguna; 5 también acompaña.
insert into auth.users (id, email) values
  ('47000000-0000-4000-8000-000000000001', 'lider-47@ejemplo.invalid'),
  ('47000000-0000-4000-8000-000000000002', 'marta-47@ejemplo.invalid'),
  ('47000000-0000-4000-8000-000000000003', 'pastor-47@ejemplo.invalid'),
  ('47000000-0000-4000-8000-000000000004', 'otra-47@ejemplo.invalid'),
  ('47000000-0000-4000-8000-000000000005', 'segundo-47@ejemplo.invalid');
insert into public.churches (id, name, slug) values
  ('47000000-0000-4000-8000-0000000000a1', 'Iglesia cuarenta y siete', 'cuarenta-y-siete');
insert into public.church_memberships (church_id, user_id, role, membership_status) values
  ('47000000-0000-4000-8000-0000000000a1', '47000000-0000-4000-8000-000000000001', 'leader', 'active'),
  ('47000000-0000-4000-8000-0000000000a1', '47000000-0000-4000-8000-000000000002', 'member', 'active'),
  ('47000000-0000-4000-8000-0000000000a1', '47000000-0000-4000-8000-000000000003', 'pastor', 'active');
insert into public.user_sharing_keys (user_id, public_key, algorithm) values
  ('47000000-0000-4000-8000-000000000001', 'clave-de-uno', 'x25519'),
  ('47000000-0000-4000-8000-000000000002', 'clave-de-dos', 'x25519');

create function pg_temp.p47(p_quien int) returns uuid language sql immutable as $$
  select ('47000000-0000-4000-8000-00000000000' || p_quien)::uuid;
$$;
create function pg_temp.soy47(p_quien int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', pg_temp.p47(p_quien)::text, false);
$$;
create function pg_temp.debe47(p_que text, p_bien boolean) returns void
language plpgsql as $$
begin
  if p_bien is distinct from true then
    raise exception 'FALLO: %', p_que;
  end if;
end $$;
/** Lo que se intenta tiene que dar ese error, y no otro ni ninguno. */
create function pg_temp.da47(p_codigo text, p_que text, p_sql text) returns void
language plpgsql as $$
declare
  v_dio text := 'ninguno';
begin
  begin
    execute p_sql;
  exception when others then
    v_dio := sqlstate;
  end;
  if v_dio <> p_codigo then
    raise exception 'FALLO: % (dio %, y tenía que dar %)', p_que, v_dio, p_codigo;
  end if;
end $$;
create function pg_temp.acepta47(p_codigo text) returns uuid language sql as $$
  select a.id from public.aceptar_acompanamiento(p_codigo) a;
$$;
grant execute on all functions in schema pg_temp to authenticated;

-- ── Cómo son las tablas ──────────────────────────────────────────────────

do $$
declare
  v_tabla text;
  v_columnas text;
begin
  -- En claro, solo lo que hace falta para sincronizar: ni de quién es, ni qué clase de cosa es.
  select string_agg(column_name, ',' order by column_name) into v_columnas
    from information_schema.columns
   where table_schema = 'public' and table_name = 'accompaniment_records';
  if v_columnas <> 'content_hash,created_at,deleted_at,encrypted_payload,'
                || 'encryption_version,id,key_id,last_modified_device_id,nonce,'
                || 'sync_revision,updated_at,user_id,version' then
    raise exception 'accompaniment_records ha cambiado de columnas. ¿Dicen algo de alguien? (%)',
      v_columnas;
  end if;
  foreach v_tabla in array array[
    'accompaniment_records', 'accompaniment_invites', 'accompaniment_sheets'
  ] loop
    if not (select relrowsecurity and relforcerowsecurity from pg_class
             where oid = format('public.%I', v_tabla)::regclass) then
      raise exception 'FALLO GRAVE: % no fuerza RLS', v_tabla;
    end if;
    if has_table_privilege('anon', 'public.' || v_tabla, 'SELECT, INSERT, UPDATE, DELETE') then
      raise exception 'FALLO GRAVE: sin sesión se llega a %', v_tabla;
    end if;
    if has_table_privilege('authenticated', 'public.' || v_tabla, 'DELETE') then
      raise exception '% se puede borrar directamente', v_tabla;
    end if;
    if not exists (select 1 from pg_policies
                    where schemaname = 'public' and tablename = v_tabla
                      and policyname = 'dispositivo_autorizado' and permissive = 'RESTRICTIVE') then
      raise exception 'FALLO GRAVE: un dispositivo retirado entra en %', v_tabla;
    end if;
    -- Una política de más, aunque sea amable, es una puerta.
    if (select count(*) from pg_policies where schemaname = 'public' and tablename = v_tabla)
       <> (case v_tabla when 'accompaniment_records' then 4 else 1 end) then
      raise exception '% tiene políticas de más', v_tabla;
    end if;
  end loop;
  if has_table_privilege('authenticated', 'public.accompaniment_invites', 'SELECT, INSERT, UPDATE')
     or has_table_privilege('authenticated', 'public.accompaniment_sheets', 'SELECT, INSERT, UPDATE')
  then
    raise exception 'FALLO GRAVE: invitaciones y hojas se tocan sin pasar por sus funciones';
  end if;
end $$;

-- ── Lo que apunta quien acompaña es solo suyo ────────────────────────────

set role authenticated;
select pg_temp.soy47(1);
insert into public.accompaniment_records (id, user_id, encrypted_payload, key_id, nonce) values
  ('47000000-0000-4000-8000-000000000011', pg_temp.p47(1), 'criptograma', gen_random_uuid(), 'n');

do $$
begin
  perform pg_temp.debe47('lo nuevo llega a sus demás teléfonos',
    (select version = 1 and sync_revision > 0 from public.accompaniment_records));
  perform pg_temp.debe47('la bitácora lo sabe',
    exists (select 1 from public.sync_change_log where entity_type = 'accompaniment_records'));
  perform pg_temp.da47('42501', 'no se borra sin pasar por la papelera',
    'delete from public.accompaniment_records');
  perform pg_temp.da47('42501', 'no se regala cambiándole el dueño', format(
    'update public.accompaniment_records set user_id = %L', pg_temp.p47(2)));
end $$;

-- Ni la persona de quien habla, ni el pastor de los dos.
do $$
declare
  v_quien int;
  v_filas int;
begin
  foreach v_quien in array array[2, 3, 4] loop
    perform pg_temp.soy47(v_quien);
    perform pg_temp.debe47('nadie más ve lo que se apunta',
      not exists (select 1 from public.accompaniment_records)
      and not exists (select 1 from public.sync_change_log
                       where entity_type = 'accompaniment_records'));
    update public.accompaniment_records set encrypted_payload = 'x';
    get diagnostics v_filas = row_count;
    perform pg_temp.debe47('nadie más lo cambia', v_filas = 0);
    perform pg_temp.da47('42501', 'nadie escribe en nombre de otra persona', format(
      'insert into public.accompaniment_records (user_id, encrypted_payload, key_id, nonce)
       values (%L, ''c'', gen_random_uuid(), ''n'')', pg_temp.p47(1)));
  end loop;
end $$;

-- ── Invitar ──────────────────────────────────────────────────────────────

select pg_temp.soy47(1);
do $$
declare
  v_hasta timestamptz;
begin
  v_hasta := (select i.expires_at from public.invitar_a_acompanar(
    '47000000-0000-4000-8000-0000000000b1', 'ABCD-2345', ' Lidia ') i);
  perform pg_temp.debe47('vale una semana',
    v_hasta between now() + interval '6 days 23 hours' and now() + interval '7 days 1 hour');
  perform pg_temp.debe47('repetirla no crea otra ni la alarga', v_hasta = (
    select i.expires_at from public.invitar_a_acompanar(
      '47000000-0000-4000-8000-0000000000b1', 'abcd2345', 'Otro nombre') i));
  perform pg_temp.da47('PT409', 'un código no sirve para dos', $q$
    select public.invitar_a_acompanar('47000000-0000-4000-8000-0000000000b2', 'ABCD2345', 'Lidia')$q$);
  perform pg_temp.da47('22023', 'sin nombre no se sabe quién invita', $q$
    select public.invitar_a_acompanar('47000000-0000-4000-8000-0000000000b3', 'ABCD2346', '  ')$q$);
  perform pg_temp.da47('22023', 'eso no es un código', $q$
    select public.invitar_a_acompanar('47000000-0000-4000-8000-0000000000b3', '1234', 'Lidia')$q$);
  perform pg_temp.debe47('la suya sabe que es suya',
    (select es_mia from public.invitacion_por_codigo('ABCD2345')));
  perform pg_temp.debe47('nadie se acompaña a sí mismo',
    pg_temp.acepta47('ABCD2345') is null);
end $$;

reset role;
do $$
begin
  perform pg_temp.debe47('del código se guarda su resumen', not exists (
    select 1 from public.accompaniment_invites i where i::text ilike '%ABCD2345%'));
end $$;
set role authenticated;

-- Hay un tope de abiertas a la vez, y el servidor no dice cuántas lleva nadie.
select pg_temp.soy47(5);
do $$
declare
  v_letras text := 'ABCDEFGHJKMNPQRSTUVW';
begin
  for v_una in 1..20 loop
    perform public.invitar_a_acompanar(gen_random_uuid(), 'ZZZZZZZ' || substr(v_letras, v_una, 1), 'Saúl');
  end loop;
  perform pg_temp.da47('PT429', 'no se abren sin fin', $q$
    select public.invitar_a_acompanar(gen_random_uuid(), 'YYYYYYYY', 'Saúl')$q$);
end $$;

-- ── Mirar y aceptar ──────────────────────────────────────────────────────

select pg_temp.soy47(2);
do $$
declare
  v_id uuid;
begin
  perform pg_temp.debe47('se ve quién invita, y nada más de esa persona', (
    select mentor_name = 'Lidia' and not es_mia from public.invitacion_por_codigo(' abcd-2345 ')));
  perform pg_temp.debe47('un código que no existe contesta vacío',
    not exists (select 1 from public.invitacion_por_codigo('AAAAAAAA'))
    and pg_temp.acepta47('AAAAAAAA') is null
    and pg_temp.acepta47(null) is null);
  perform pg_temp.debe47('mirar no acepta',
    not exists (select 1 from public.mentor_relationships));

  v_id := pg_temp.acepta47('ABCD2345');
  perform pg_temp.debe47('aceptar lo pone en marcha', exists (
    select 1 from public.mentor_relationships
     where id = v_id and status = 'active' and started_at is not null and church_id is null
       and mentor_user_id = pg_temp.p47(1) and mentee_user_id = pg_temp.p47(2)));
  perform pg_temp.debe47('repetirlo devuelve el mismo',
    pg_temp.acepta47('ABCD2345') = v_id);
  perform pg_temp.debe47('quien es acompañado no ve de qué invitación salió',
    (select invite_id is null and not soy_mentor and otra_persona = pg_temp.p47(1)
            and clave_publica = 'clave-de-uno' and hoja is null
       from public.mis_acompanamientos()));
  perform set_config('prueba.uno', v_id::text, false);
end $$;

reset role;
do $$
begin
  perform pg_temp.debe47('al usarse se olvida el nombre', (
    select mentor_name is null and used_by = pg_temp.p47(2) from public.accompaniment_invites
     where id = '47000000-0000-4000-8000-0000000000b1'));
end $$;
set role authenticated;

-- Vale una sola vez, y para nadie más.
select pg_temp.soy47(4);
do $$
begin
  perform pg_temp.debe47('un código usado ya no existe',
    not exists (select 1 from public.invitacion_por_codigo('ABCD2345'))
    and pg_temp.acepta47('ABCD2345') is null);
  perform pg_temp.debe47('quien no está no ve el acompañamiento',
    not exists (select 1 from public.mis_acompanamientos())
    and not exists (select 1 from public.mentor_relationships));
end $$;

-- Quien acompaña sabe de cuál de sus personas se trata.
select pg_temp.soy47(1);
do $$
begin
  perform pg_temp.debe47('la invitación lleva a la persona', (
    select soy_mentor and invite_id = '47000000-0000-4000-8000-0000000000b1'
           and otra_persona = pg_temp.p47(2) and clave_publica = 'clave-de-dos'
      from public.mis_acompanamientos()));
  perform pg_temp.da47('42501', 'la invitación no se cambia desde la aplicación',
    'update public.mentor_relationships set invite_id = gen_random_uuid()');
  perform pg_temp.da47('42501', 'nadie se pone de acompañante de otra persona', format(
    'insert into public.mentor_relationships (mentor_user_id, mentee_user_id, status)
     values (%L, %L, ''active'')', pg_temp.p47(1), pg_temp.p47(4)));
end $$;

-- ── Las hojas ────────────────────────────────────────────────────────────

do $$
declare
  v_id uuid := current_setting('prueba.uno')::uuid;
begin
  perform public.publicar_hoja(v_id, 'sobre-uno', 'efimera', 'n', 'r');
  perform public.publicar_hoja(v_id, 'sobre-dos', 'efimera', 'n', 'resumen-dos');
  perform pg_temp.debe47('la propia no se devuelve, solo su resumen',
    (select hoja is null and mi_resumen = 'resumen-dos' from public.mis_acompanamientos()));
  perform pg_temp.da47('PT404', 'no se escribe en uno que no existe',
    'select public.publicar_hoja(gen_random_uuid(), ''x'', ''e'', ''n'', ''r'')');
  perform pg_temp.da47('23514', 'una hoja tiene tope', format(
    'select public.publicar_hoja(%L, repeat(''x'', 200001), ''e'', ''n'', ''r'')', v_id));
end $$;

select pg_temp.soy47(2);
do $$
declare
  v_id uuid := current_setting('prueba.uno')::uuid;
begin
  perform pg_temp.debe47('llega la última, y solo una', (
    select count(*) = 1 and min(hoja) = 'sobre-dos' and min(mi_resumen) is null
      from public.mis_acompanamientos()));
  perform public.publicar_hoja(v_id, 'sobre-de-marta', 'efimera', 'n', 'r');
end $$;

do $$
declare
  v_quien int;
begin
  foreach v_quien in array array[3, 4, 5] loop
    perform pg_temp.soy47(v_quien);
    perform pg_temp.debe47('ni el pastor de los dos sabe que existe',
      not exists (select 1 from public.mis_acompanamientos()));
    perform pg_temp.da47('PT404', 'nadie más escribe en una hoja', format(
      'select public.publicar_hoja(%L, ''x'', ''e'', ''n'', ''r'')', current_setting('prueba.uno')));
    -- No falla, porque repetirlo tampoco, y no borra nada de nadie.
    perform public.retirar_hoja(current_setting('prueba.uno')::uuid);
    perform pg_temp.da47('42501', 'las hojas no se leen en la tabla',
      'select * from public.accompaniment_sheets');
  end loop;
end $$;

select pg_temp.soy47(1);
do $$
begin
  perform pg_temp.debe47('la de Marta sigue, y llega',
    (select hoja = 'sobre-de-marta' from public.mis_acompanamientos()));
end $$;

-- Una oración para quien acompaña, sin que haga falta ninguna iglesia, y solo para esa persona.
select pg_temp.soy47(2);
do $$
declare
  v_id uuid := current_setting('prueba.uno')::uuid;
  v_peticion uuid := '47000000-0000-4000-8000-0000000000d1';
begin
  perform pg_temp.debe47('nació de un código, sin iglesia',
    (select church_id is null from public.mentor_relationships where id = v_id));
  perform pg_temp.debe47('le llegaría a quien acompaña, y a nadie más',
    (select count(*) = 1 and bool_and(user_id = pg_temp.p47(1))
       from public.destinatarios_de_comparticion('mentor', v_id)));
  insert into public.prayers (id, user_id, status, visibility, encrypted_payload, key_id, nonce)
    values (v_peticion, pg_temp.p47(2), 'active', 'private', 'sobre', gen_random_uuid(), 'n');
  insert into public.prayer_shares (prayer_id, owner_user_id, recipient_user_id, shared_via,
      shared_via_id, encrypted_shared_payload, encrypted_content_key, nonce)
    values (v_peticion, pg_temp.p47(2), pg_temp.p47(1), 'mentor', v_id, 'copia', 'clave', 'n');
  perform pg_temp.soy47(3);
  perform pg_temp.debe47('ni el pastor la ve',
    not exists (select 1 from public.prayer_shares where prayer_id = v_peticion));
  perform pg_temp.soy47(1);
  perform pg_temp.debe47('a quien acompaña le llega', exists (
    select 1 from public.prayer_shares
     where prayer_id = v_peticion and encrypted_shared_payload = 'copia'));
end $$;
select pg_temp.soy47(1);

-- De quien tiene suspendido compartir no llega nada, ni puede poner más.
reset role;
insert into public.sharing_suspensions (user_id) values (pg_temp.p47(1));
set role authenticated;
do $$
begin
  perform pg_temp.da47('PT403', 'suspendido no publica', format(
    'select public.publicar_hoja(%L, ''x'', ''e'', ''n'', ''r'')', current_setting('prueba.uno')));
  perform pg_temp.da47('PT403', 'suspendido no invita', $q$
    select public.invitar_a_acompanar(gen_random_uuid(), 'YYYYYYYY', 'Lidia')$q$);
  perform pg_temp.soy47(2);
  perform pg_temp.debe47('lo de quien está suspendido no llega',
    (select hoja is null and hoja_en is null from public.mis_acompanamientos()));
end $$;
reset role;
delete from public.sharing_suspensions where user_id = pg_temp.p47(1);
set role authenticated;

-- Dejar de enseñar lo suyo, sin terminar nada.
do $$
declare
  v_id uuid := current_setting('prueba.uno')::uuid;
begin
  perform public.retirar_hoja(v_id);
  perform pg_temp.debe47('la suya ya no está, y la otra sí',
    (select mi_resumen is null and hoja = 'sobre-dos' from public.mis_acompanamientos()));
  perform public.publicar_hoja(v_id, 'sobre-de-marta', 'efimera', 'n', 'r');
end $$;

-- ── Terminar ─────────────────────────────────────────────────────────────

-- Quien es acompañado termina cuando quiere, y no queda ninguna de las dos hojas.
update public.mentor_relationships set status = 'ended', ended_at = now()
 where id = current_setting('prueba.uno')::uuid;
do $$
begin
  perform pg_temp.debe47('terminado no sale', not exists (select 1 from public.mis_acompanamientos()));
  perform pg_temp.da47('PT410', 'en uno terminado no se escribe', format(
    'select public.publicar_hoja(%L, ''x'', ''e'', ''n'', ''r'')', current_setting('prueba.uno')));
  perform pg_temp.debe47('un código usado no lo vuelve a abrir',
    pg_temp.acepta47('ABCD2345') is null);
end $$;
reset role;
do $$
begin
  perform pg_temp.debe47('al terminar se borran las dos hojas',
    not exists (select 1 from public.accompaniment_sheets));
end $$;
set role authenticated;

-- ── Con lo que ya había por la iglesia ───────────────────────────────────

-- Marta se lo pide a su líder por la iglesia, y acaba usando un código: es el mismo.
insert into public.mentor_relationships (church_id, mentor_user_id, mentee_user_id, invite_id)
values ('47000000-0000-4000-8000-0000000000a1', pg_temp.p47(1), pg_temp.p47(2), gen_random_uuid());
do $$
declare
  v_pedido uuid;
begin
  select id into v_pedido from public.mentor_relationships where status = 'pending' and invite_id is null;
  perform pg_temp.debe47('la invitación no se inventa al pedirlo', v_pedido is not null);
  perform pg_temp.soy47(1);
  perform public.invitar_a_acompanar('47000000-0000-4000-8000-0000000000b4', 'BBBB2345', 'Lidia');
  perform pg_temp.soy47(2);
  perform pg_temp.debe47('no se abre otro',
    pg_temp.acepta47('BBBB2345') = v_pedido);
  perform pg_temp.debe47('y queda en marcha, con su iglesia', exists (
    select 1 from public.mentor_relationships
     where id = v_pedido and status = 'active' and church_id is not null and started_at is not null));
  perform public.publicar_hoja(v_pedido, 'sobre-de-marta', 'efimera', 'n', 'r');
  perform set_config('prueba.dos', v_pedido::text, false);
end $$;

-- ── Avisar, y dejar de recibir ───────────────────────────────────────────

do $$
declare
  v_id uuid := current_setting('prueba.dos')::uuid;
begin
  perform pg_temp.da47('23514', 'el motivo es de la lista', format(
    'select public.avisar_de_acompanamiento(%L, ''porque sí'')', v_id));
  perform pg_temp.soy47(4);
  perform pg_temp.da47('PT404', 'de un acompañamiento avisa quien está en él', format(
    'select public.avisar_de_acompanamiento(%L, ''control'')', v_id));
  perform pg_temp.soy47(2);
  perform public.avisar_de_acompanamiento(v_id, 'control', false);
  perform pg_temp.debe47('avisar no obliga a terminar',
    exists (select 1 from public.mis_acompanamientos()));
  perform public.avisar_de_acompanamiento(v_id, 'control');
  perform pg_temp.debe47('avisar y dejarlo, de una vez',
    not exists (select 1 from public.mis_acompanamientos()));
  -- También si ya terminó.
  perform public.avisar_de_acompanamiento(v_id, 'harassment');
  perform pg_temp.da47('42501', 'los avisos no se leen', 'select * from public.abuse_reports');
end $$;
reset role;
do $$
begin
  perform pg_temp.debe47('queda un aviso, y dice de quién', (
    select count(*) = 1 and bool_and(reported_user_id = pg_temp.p47(1) and reason = 'harassment'
             and content_type = 'accompaniment' and reviewed_at is null)
      from public.abuse_reports where reporter_user_id = pg_temp.p47(2)));
  perform pg_temp.debe47('y ninguna hoja', not exists (select 1 from public.accompaniment_sheets));
end $$;
set role authenticated;

-- Quien fue dejado no vuelve por un código, y para quien pregunta ese código no existe.
do $$
begin
  perform pg_temp.soy47(1);
  perform public.invitar_a_acompanar('47000000-0000-4000-8000-0000000000b5', 'CCCC2345', 'Lidia');
  perform pg_temp.soy47(2);
  perform pg_temp.debe47('quien dejó de recibir no vuelve sin querer',
    not exists (select 1 from public.invitacion_por_codigo('CCCC2345'))
    and pg_temp.acepta47('CCCC2345') is null);
  perform pg_temp.soy47(4);
  perform pg_temp.debe47('para otra persona ese código sí vale',
    exists (select 1 from public.invitacion_por_codigo('CCCC2345')));
end $$;

-- Retirar una invitación es de quien la hizo.
do $$
begin
  perform public.retirar_invitacion('47000000-0000-4000-8000-0000000000b5');
  perform pg_temp.debe47('una invitación no la quita otra persona',
    exists (select 1 from public.invitacion_por_codigo('CCCC2345')));
  perform pg_temp.soy47(1);
  perform public.retirar_invitacion('47000000-0000-4000-8000-0000000000b5');
  perform pg_temp.soy47(4);
  perform pg_temp.debe47('retirada, ya no vale',
    not exists (select 1 from public.invitacion_por_codigo('CCCC2345')));
end $$;

-- ── Caducan, y los intentos se cuentan ───────────────────────────────────

do $$
begin
  perform pg_temp.soy47(1);
  perform public.invitar_a_acompanar('47000000-0000-4000-8000-0000000000b6', 'DDDD2345', 'Lidia');
end $$;
reset role;
update public.accompaniment_invites set expires_at = now() - interval '1 minute'
 where id = '47000000-0000-4000-8000-0000000000b6';
set role authenticated;
select pg_temp.soy47(4);
do $$
begin
  perform pg_temp.debe47('caducada no vale',
    not exists (select 1 from public.invitacion_por_codigo('DDDD2345'))
    and pg_temp.acepta47('DDDD2345') is null);
  perform pg_temp.da47('PT429', 'los códigos no se prueban sin fin', $q$
    do $d$ begin
      for i in 1..61 loop perform public.aceptar_acompanamiento('AAAA2222'); end loop;
    end $d$ $q$);
end $$;
reset role;
do $$
begin
  perform public.fn_limpiar_comparticiones();
  perform pg_temp.debe47('la limpieza se lleva las caducadas', not exists (
    select 1 from public.accompaniment_invites where expires_at < now()));
end $$;

-- ── Se van con la cuenta ─────────────────────────────────────────────────

delete from public.user_blocks where user_id = pg_temp.p47(2);
delete from public.daily_usage where user_id = pg_temp.p47(4);
set role authenticated;
do $$
declare
  v_id uuid;
begin
  perform pg_temp.soy47(1);
  perform public.invitar_a_acompanar('47000000-0000-4000-8000-0000000000b7', 'EEEE2345', 'Lidia');
  perform public.invitar_a_acompanar('47000000-0000-4000-8000-0000000000b8', 'FFFF2345', 'Lidia');
  perform pg_temp.soy47(4);
  v_id := pg_temp.acepta47('EEEE2345');
  perform public.publicar_hoja(v_id, 'sobre', 'efimera', 'n', 'r');
  perform pg_temp.soy47(1);
  perform public.publicar_hoja(v_id, 'sobre', 'efimera', 'n', 'r');
end $$;
reset role;
insert into public.account_deletion_requests (user_id, scheduled_for)
values (pg_temp.p47(1), now() + interval '30 days');
do $$
begin
  perform pg_temp.debe47('pedir la eliminación termina los acompañamientos',
    not exists (select 1 from public.mentor_relationships
                 where pg_temp.p47(1) in (mentor_user_id, mentee_user_id)
                   and status in ('pending', 'active'))
    and not exists (select 1 from public.accompaniment_sheets)
    and not exists (select 1 from public.accompaniment_invites
                     where mentor_user_id = pg_temp.p47(1)));
end $$;

-- ── La papelera ──────────────────────────────────────────────────────────

set session_replication_role = replica;
update public.accompaniment_records set deleted_at = now() - interval '31 days'
 where id = '47000000-0000-4000-8000-000000000011';
set session_replication_role = origin;
do $$
begin
  perform public.fn_purgar_papelera();
  perform pg_temp.debe47('la purga pasa por aquí, y lo dice',
    not exists (select 1 from public.accompaniment_records)
    and exists (select 1 from public.purged_records
                 where entity_type = 'accompaniment_records'
                   and entity_id = '47000000-0000-4000-8000-000000000011'));
end $$;

insert into public.accompaniment_records (user_id, encrypted_payload, key_id, nonce) values
  (pg_temp.p47(1), 'criptograma', gen_random_uuid(), 'n');
delete from auth.users where email like '%-47@ejemplo.invalid';
do $$
begin
  perform pg_temp.debe47('no queda nada de esas cuentas',
    not exists (select 1 from public.accompaniment_records)
    and not exists (select 1 from public.accompaniment_invites)
    and not exists (select 1 from public.mentor_relationships
                     where mentor_user_id::text like '47000000%'));
end $$;
delete from public.churches where id = '47000000-0000-4000-8000-0000000000a1';
