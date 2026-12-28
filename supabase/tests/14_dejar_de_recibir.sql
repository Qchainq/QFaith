-- Dejar de recibir de alguien, quitar algo de la lista, avisar de un abuso y
-- suspender a quien abusa.
--
-- Lo que más se mira aquí es lo que **no** se nota: quien envía no puede deducir
-- que alguien ha dejado de recibirle.

\set ON_ERROR_STOP on

reset role;

insert into auth.users (id, email) values
  ('14000000-0000-4000-8000-000000000001', 'ana-14@ejemplo.invalid'),
  ('14000000-0000-4000-8000-000000000002', 'bruno-14@ejemplo.invalid'),
  ('14000000-0000-4000-8000-000000000003', 'carla-14@ejemplo.invalid'),
  ('14000000-0000-4000-8000-000000000004', 'intrusa-14@ejemplo.invalid');

insert into public.churches (id, name, slug) values
  ('14000000-0000-4000-8000-0000000000a1', 'Iglesia catorce', 'iglesia-catorce');
-- Las tres pueden acompañar: así se prueban las dos direcciones.
insert into public.church_memberships (church_id, user_id, role, membership_status, display_name) values
  ('14000000-0000-4000-8000-0000000000a1', '14000000-0000-4000-8000-000000000001', 'pastor', 'active', 'Ana'),
  ('14000000-0000-4000-8000-0000000000a1', '14000000-0000-4000-8000-000000000002', 'mentor', 'active', 'Bruno'),
  ('14000000-0000-4000-8000-0000000000a1', '14000000-0000-4000-8000-000000000003', 'mentor', 'active', 'Carla');

insert into public.prayers (id, user_id, status, visibility, encrypted_payload, key_id, nonce)
  select ('14000000-0000-4000-8000-0000000000d' || n)::uuid,
         ('14000000-0000-4000-8000-00000000000' || n)::uuid, 'active', 'private', 'sobre',
         gen_random_uuid(), 'n'
    from generate_series(1, 3) n;
insert into public.user_sharing_keys (user_id, public_key)
  select ('14000000-0000-4000-8000-00000000000' || n)::uuid, 'clave-' || n from generate_series(1, 3) n;

insert into public.mentor_relationships (id, church_id, mentor_user_id, mentee_user_id, status) values
  ('14000000-0000-4000-8000-0000000000e1', '14000000-0000-4000-8000-0000000000a1',
   '14000000-0000-4000-8000-000000000001', '14000000-0000-4000-8000-000000000002', 'active'),
  ('14000000-0000-4000-8000-0000000000e2', '14000000-0000-4000-8000-0000000000a1',
   '14000000-0000-4000-8000-000000000002', '14000000-0000-4000-8000-000000000001', 'pending'),
  ('14000000-0000-4000-8000-0000000000e3', '14000000-0000-4000-8000-0000000000a1',
   '14000000-0000-4000-8000-000000000001', '14000000-0000-4000-8000-000000000003', 'active');

create or replace function pg_temp.soy(p_quien int) returns void language sql as $$
  select set_config('request.jwt.claim.sub',
    '14000000-0000-4000-8000-00000000000' || p_quien, false);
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
create or replace function pg_temp.no_esta(p_que text, p_sql text) returns void
language plpgsql as $$
begin
  begin
    execute p_sql;
  exception
    when sqlstate 'PT404' then return;
  end;
  raise exception 'FALLO GRAVE: %', p_que;
end $$;
/** Comparte la petición de quien está dentro con una persona. */
create or replace function pg_temp.comparte(p_id int, p_para int, p_via text, p_via_id text) returns void
language sql as $$
  insert into public.prayer_shares (id, prayer_id, owner_user_id, recipient_user_id, shared_via,
      shared_via_id, encrypted_shared_payload, encrypted_content_key, nonce)
    values (('14000000-0000-4000-8000-0000000001' || lpad(p_id::text, 2, '0'))::uuid,
            (left(auth.uid()::text, 34) || 'd' || right(auth.uid()::text, 1))::uuid, auth.uid(),
            ('14000000-0000-4000-8000-00000000000' || p_para)::uuid, p_via,
            ('14000000-0000-4000-8000-0000000000' || p_via_id)::uuid, 'sellado', 'ef', 'n');
$$;
create or replace function pg_temp.copia(p_id int) returns uuid language sql as $$
  select ('14000000-0000-4000-8000-0000000001' || lpad(p_id::text, 2, '0'))::uuid;
$$;
create or replace function pg_temp.recibo() returns bigint language sql as $$
  select count(*) from public.prayer_shares where recipient_user_id = auth.uid();
$$;

set role authenticated;

-- Bruno comparte con Ana por dos sitios, y con Carla. Carla con Ana. Ana con los dos.
select pg_temp.soy(2);
select pg_temp.comparte(1, 1, 'church', 'a1'), pg_temp.comparte(2, 1, 'mentor', 'e1'),
       pg_temp.comparte(3, 3, 'church', 'a1');
select pg_temp.soy(3);
select pg_temp.comparte(4, 1, 'church', 'a1');
select pg_temp.soy(1);
select pg_temp.comparte(5, 2, 'church', 'a1'), pg_temp.comparte(6, 3, 'church', 'a1');
select pg_temp.debe('Ana empieza con tres', pg_temp.recibo() = 3);

-- ── Quitar de la lista ───────────────────────────────────────────────────

-- La cinco la envió ella: no está en su lista y no se puede quitar de la de nadie.
select public.quitar_de_mi_lista(array[pg_temp.copia(1), pg_temp.copia(3), pg_temp.copia(5)]);
select public.quitar_de_mi_lista(array[pg_temp.copia(1)]);
select pg_temp.debe('se quita esa copia y ninguna más', pg_temp.recibo() = 2
  and not exists (select 1 from public.prayer_shares where id = pg_temp.copia(1)));
select pg_temp.debe('solo se apunta lo recibido', (select count(*) = 1 from public.hidden_prayer_shares));

select pg_temp.soy(2);
select pg_temp.debe('quien la compartió la ve igual que antes, y no sabe nada',
  (select count(*) = 3 from public.prayer_shares where owner_user_id = auth.uid() and revoked_at is null)
  and not exists (select 1 from public.hidden_prayer_shares));
select pg_temp.soy(3);
select pg_temp.debe('nadie quita nada de la lista de otra persona', pg_temp.recibo() = 2);

-- ── Dejar de recibir ─────────────────────────────────────────────────────

select pg_temp.soy(4);
select pg_temp.no_esta('se dejó de recibir de quien no había enviado nada',
  'select public.dejar_de_recibir(pg_temp.copia(2))');
select pg_temp.no_esta('se avisó de lo que recibió otra persona',
  $$select public.avisar_de_abuso(pg_temp.copia(2), 'hate', false)$$);

select pg_temp.soy(1);
select pg_temp.no_esta('lo que envía una misma contó como recibido',
  'select public.dejar_de_recibir(pg_temp.copia(5))');
-- Dos veces: repetirlo no puede fallar.
select public.dejar_de_recibir(pg_temp.copia(2));
select public.dejar_de_recibir(pg_temp.copia(2));
select pg_temp.debe('deja de verse lo de esa persona y solo lo de esa', pg_temp.recibo() = 1
  and exists (select 1 from public.prayer_shares where id = pg_temp.copia(4)));
select pg_temp.debe('tampoco se le envía',
  (select array_agg(user_id) = array['14000000-0000-4000-8000-000000000003'::uuid]
     from public.destinatarios_de_comparticion('church', '14000000-0000-4000-8000-0000000000a1')));
select pg_temp.no_puede('se le envió a quien se había dejado de recibir',
  $$select pg_temp.comparte(7, 2, 'church', 'a1')$$);
select pg_temp.debe('lo que ya se le había compartido se retira, y lo demás no',
  (select revoked_at is not null and encrypted_shared_payload = 'retirada'
     from public.prayer_shares where id = pg_temp.copia(5))
  and (select revoked_at is null from public.prayer_shares where id = pg_temp.copia(6)));
select pg_temp.debe('se terminan los acompañamientos entre los dos, y los otros no',
  (select array_agg(status::text order by id) = array['ended', 'ended', 'active']
     from public.mentor_relationships));

-- Desde el otro lado.
select pg_temp.soy(2);
select pg_temp.debe('Bruno no ve que se le ha dejado de recibir', not exists (select 1 from public.user_blocks));
select pg_temp.debe('ni lo deduce contando a quién le llega',
  (select count(*) = 2 from public.destinatarios_de_comparticion('church', '14000000-0000-4000-8000-0000000000a1')));
select pg_temp.comparte(8, 1, 'church', 'a1'), pg_temp.comparte(10, 1, 'pastor', 'a1');
select pg_temp.debe('puede seguir enviando sin que nada falle',
  (select revoked_at is null from public.prayer_shares where id = pg_temp.copia(8)));
insert into public.mentor_relationships (id, church_id, mentor_user_id, mentee_user_id) values
  ('14000000-0000-4000-8000-0000000000e4', '14000000-0000-4000-8000-0000000000a1',
   '14000000-0000-4000-8000-000000000001', auth.uid());
select pg_temp.debe('y pedir que le acompañe',
  (select status = 'pending' from public.mentor_relationships where id = '14000000-0000-4000-8000-0000000000e4'));

select pg_temp.soy(1);
select pg_temp.debe('a Ana no le llega ni una cosa ni la otra', pg_temp.recibo() = 1
  and not exists (select 1 from public.mentor_relationships where id = '14000000-0000-4000-8000-0000000000e4'));
select pg_temp.debe('pero sigue viendo a Bruno en la iglesia, que para eso la lidera',
  exists (select 1 from public.church_memberships where user_id = '14000000-0000-4000-8000-000000000002'));
select pg_temp.no_puede('se escribió a mano de quién no se recibe',
  $$insert into public.user_blocks (user_id, blocked_user_id) values (auth.uid(), '14000000-0000-4000-8000-000000000003')$$);

select pg_temp.soy(3);
select public.volver_a_recibir('14000000-0000-4000-8000-000000000002');
select pg_temp.soy(1);
select pg_temp.debe('nadie lo deshace por otra persona', (select count(*) = 1 from public.user_blocks));
select public.volver_a_recibir('14000000-0000-4000-8000-000000000002');
select pg_temp.debe('al volver a recibir se ve lo que hay, menos lo que se quitó', pg_temp.recibo() = 3
  and not exists (select 1 from public.prayer_shares where id = pg_temp.copia(1)));
select pg_temp.debe('y lo que pidió',
  exists (select 1 from public.mentor_relationships where id = '14000000-0000-4000-8000-0000000000e4'));

-- ── Avisar ───────────────────────────────────────────────────────────────

select public.avisar_de_abuso(pg_temp.copia(4), 'other', false);
select public.avisar_de_abuso(pg_temp.copia(4), 'sexual', false);
select pg_temp.debe('lo avisado deja de verse, y de esa persona se sigue recibiendo', pg_temp.recibo() = 2
  and not exists (select 1 from public.user_blocks));
select public.avisar_de_abuso(pg_temp.copia(8), 'hate', false);
select pg_temp.debe('de una petición que llegó por dos caminos se quitan las dos copias', pg_temp.recibo() = 0
  and not exists (select 1 from public.user_blocks));
select public.avisar_de_abuso(pg_temp.copia(8), 'harassment', true);
select pg_temp.debe('se puede avisar y dejar de recibir a la vez', (select count(*) = 1 from public.user_blocks));

do $$
begin
  perform public.avisar_de_abuso(pg_temp.copia(4), 'porque sí', false);
  raise exception 'FALLO: se aceptó un motivo que no existe';
exception
  when check_violation then null;
end $$;
select pg_temp.no_puede('alguien leyó los avisos', 'select 1 from public.abuse_reports');
select pg_temp.no_puede('alguien escribió un aviso a mano',
  $$insert into public.abuse_reports (reported_user_id, prayer_id, reason) values
    ('14000000-0000-4000-8000-000000000003', gen_random_uuid(), 'hate')$$);

-- Retirarla deprisa no evita el aviso.
select pg_temp.soy(1);
update public.prayer_shares set revoked_at = now() where id = pg_temp.copia(6);
select pg_temp.soy(3);
select public.avisar_de_abuso(pg_temp.copia(6), 'fraud', false);

reset role;
select pg_temp.debe('un aviso por petición, con quién, por dónde y el último motivo',
  (select array_agg(array[right(reporter_user_id::text, 1), right(reported_user_id::text, 1),
                          shared_via::text, reason::text] order by reason)
        = array[['3', '1', 'church', 'fraud'], ['1', '2', 'church', 'harassment'],
                ['1', '3', 'church', 'sexual']]
     from public.abuse_reports));

-- ── Suspender ────────────────────────────────────────────────────────────

insert into public.sharing_suspensions (user_id) values ('14000000-0000-4000-8000-000000000002');
set role authenticated;
select pg_temp.soy(3);
select pg_temp.debe('lo de alguien suspendido deja de verse',
  not exists (select 1 from public.prayer_shares where id = pg_temp.copia(3)));
select pg_temp.no_puede('alguien miró quién está suspendido', 'select 1 from public.sharing_suspensions');
select pg_temp.no_puede('alguien preguntó si una persona está suspendida',
  $$select public.fn_puede_compartir('14000000-0000-4000-8000-000000000002')$$);
select pg_temp.soy(2);
select pg_temp.no_puede('alguien suspendido compartió', $$select pg_temp.comparte(9, 3, 'church', 'a1')$$);
select pg_temp.no_puede('alguien se quitó la suspensión', 'delete from public.sharing_suspensions');
do $$
begin
  perform public.destinatarios_de_comparticion('church', '14000000-0000-4000-8000-0000000000a1');
  raise exception 'FALLO: a quien está suspendido no se le dice';
exception
  when sqlstate 'PT403' then null;
end $$;
select pg_temp.debe('lo suyo no se toca',
  (select count(*) = 1 from public.prayers where user_id = auth.uid()));

reset role;
update public.sharing_suspensions set suspended_until = now() - interval '1 minute';
set role authenticated;
select pg_temp.soy(3);
select pg_temp.debe('al cumplirse el plazo vuelve solo',
  exists (select 1 from public.prayer_shares where id = pg_temp.copia(3)));

-- ── Sin sesión, o con un teléfono retirado ───────────────────────────────

select set_config('request.jwt.claims', '{"session_id": "14000000-0000-4000-8000-0000000000f1"}', false);
insert into public.devices (user_id, device_public_id, platform, last_seen_at)
  values (auth.uid(), 'telefono-14', 'ios', now());
reset role;
update public.devices set status = 'revoked', revoked_at = now() where user_id = auth.uid();
set role authenticated;
do $$
declare
  v_llamada text;
begin
  foreach v_llamada in array array[
    $q$quitar_de_mi_lista(array['14000000-0000-4000-8000-000000000103'::uuid])$q$,
    $q$dejar_de_recibir('14000000-0000-4000-8000-000000000103')$q$,
    $q$volver_a_recibir('14000000-0000-4000-8000-000000000002')$q$,
    $q$avisar_de_abuso('14000000-0000-4000-8000-000000000103', 'other', false)$q$
  ] loop
    begin
      execute 'select public.' || v_llamada;
      raise exception 'FALLO GRAVE: un teléfono retirado pudo hacer %', v_llamada;
    exception
      when sqlstate 'PT401' then null;
    end;
  end loop;
end $$;
select set_config('request.jwt.claims', '', false);

set role anon;
select pg_temp.no_puede('se quitó algo de una lista sin sesión', 'select public.quitar_de_mi_lista(null)');
select pg_temp.no_puede('se dejó de recibir sin sesión', 'select public.dejar_de_recibir(null)');
select pg_temp.no_puede('se volvió a recibir sin sesión', 'select public.volver_a_recibir(null)');
select pg_temp.no_puede('se avisó sin sesión', $$select public.avisar_de_abuso(null, 'other', false)$$);

-- ── Lo que queda después ─────────────────────────────────────────────────

reset role;
update public.abuse_reports set created_at = now() - interval '3 years';
update public.abuse_reports set reviewed_at = now() - interval '2 years' where reason = 'fraud';
update public.abuse_reports set reviewed_at = now() - interval '2 months' where reason = 'sexual';
select public.fn_limpiar_comparticiones();
select pg_temp.debe('se borra lo revisado hace más de un año, y nada que no se haya mirado',
  (select array_agg(reason::text order by reason) = array['harassment', 'sexual'] from public.abuse_reports));

delete from auth.users where id = '14000000-0000-4000-8000-000000000001';
select pg_temp.debe('el aviso no se va con quien avisó',
  (select count(*) = 2 and bool_and(reporter_user_id is null) from public.abuse_reports));
delete from auth.users where id = '14000000-0000-4000-8000-000000000002';
select pg_temp.debe('y sí con la persona de la que se avisaba', (select count(*) = 1 from public.abuse_reports));

delete from auth.users where id = '14000000-0000-4000-8000-000000000003';
delete from public.churches where id = '14000000-0000-4000-8000-0000000000a1';

select 'dejar de recibir verificado' as resultado;
