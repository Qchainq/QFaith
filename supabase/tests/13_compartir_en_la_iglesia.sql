-- Quién entra, a quién le llega lo que se comparte y qué queda al retirarlo.
--
-- Compartir manda una copia a cada persona que figura en un sitio. Todo descansa
-- en que nadie figure donde no le han aceptado, así que la mitad de esta batería
-- son intentos de colarse.

\set ON_ERROR_STOP on

reset role;

insert into auth.users (id, email) values
  ('13000000-0000-4000-8000-000000000001', 'ana-13@ejemplo.invalid'),
  ('13000000-0000-4000-8000-000000000002', 'pablo-13@ejemplo.invalid'),
  ('13000000-0000-4000-8000-000000000003', 'lucia-13@ejemplo.invalid'),
  ('13000000-0000-4000-8000-000000000004', 'nico-13@ejemplo.invalid'),
  ('13000000-0000-4000-8000-000000000005', 'elisa-13@ejemplo.invalid'),
  ('13000000-0000-4000-8000-000000000006', 'intrusa-13@ejemplo.invalid');

insert into public.churches (id, name, slug) values
  ('13000000-0000-4000-8000-0000000000a1', 'Iglesia trece', 'iglesia-trece'),
  ('13000000-0000-4000-8000-0000000000a2', 'La otra', 'la-otra-trece');

-- Lo que se hace desde el panel: nombrar a quien lidera.
insert into public.church_memberships (church_id, user_id, role, membership_status, display_name) values
  ('13000000-0000-4000-8000-0000000000a1', '13000000-0000-4000-8000-000000000001', 'member', 'active', 'Ana'),
  ('13000000-0000-4000-8000-0000000000a1', '13000000-0000-4000-8000-000000000002', 'pastor', 'active', 'Pablo'),
  ('13000000-0000-4000-8000-0000000000a1', '13000000-0000-4000-8000-000000000003', 'leader', 'active', 'Lucía'),
  ('13000000-0000-4000-8000-0000000000a1', '13000000-0000-4000-8000-000000000005', 'mentor', 'active', 'Elisa');

-- En la otra iglesia lidera otra persona, y hay alguien que ya se fue.
insert into public.church_memberships (church_id, user_id, role, membership_status) values
  ('13000000-0000-4000-8000-0000000000a2', '13000000-0000-4000-8000-000000000006', 'leader', 'active'),
  ('13000000-0000-4000-8000-0000000000a2', '13000000-0000-4000-8000-000000000001', 'member', 'active'),
  ('13000000-0000-4000-8000-0000000000a2', '13000000-0000-4000-8000-000000000003', 'member', 'left');

insert into public.church_groups (id, church_id, name) values
  ('13000000-0000-4000-8000-0000000000b1', '13000000-0000-4000-8000-0000000000a1', 'Jóvenes');
insert into public.church_events (id, church_id, title, starts_at) values
  ('13000000-0000-4000-8000-0000000000e1', '13000000-0000-4000-8000-0000000000a1', 'Encuentro', now());

create or replace function pg_temp.soy(p_quien int) returns void language sql as $$
  select set_config('request.jwt.claim.sub',
    '13000000-0000-4000-8000-00000000000' || p_quien, false);
$$;

/** Lo que se intenta tiene que dar error de permiso, no «cero filas». */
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

set role authenticated;

-- ── Colarse en una iglesia ───────────────────────────────────────────────

select pg_temp.soy(4);
insert into public.church_memberships (church_id, user_id, role, membership_status, joined_at, display_name)
  values ('13000000-0000-4000-8000-0000000000a1', '13000000-0000-4000-8000-000000000004',
          'pastor', 'active', now(), 'Nico');
select pg_temp.debe('pedir entrar como pastor en activo deja una solicitud corriente',
  (select role = 'member' and membership_status = 'pending' and joined_at is null
     from public.church_memberships where user_id = auth.uid()));
select pg_temp.no_puede('alguien se aceptó a sí mismo',
  $$update public.church_memberships set membership_status = 'active' where user_id = auth.uid()$$);
select pg_temp.no_puede('alguien se dio un rol',
  $$update public.church_memberships set role = 'administrator' where user_id = auth.uid()$$);
select pg_temp.no_puede('alguien se cambió de iglesia',
  $$update public.church_memberships set church_id = '13000000-0000-4000-8000-0000000000a2' where user_id = auth.uid()$$);
select pg_temp.debe('quien espera respuesta no ve a nadie más',
  (select count(*) = 1 from public.church_memberships));
select pg_temp.debe('ni los grupos', (select count(*) = 0 from public.church_groups));
select pg_temp.no_puede('entró en un grupo de una iglesia a la que no pertenece',
  $$insert into public.group_memberships (group_id, user_id) values
    ('13000000-0000-4000-8000-0000000000b1', auth.uid())$$);
select pg_temp.no_puede('se apuntó a un evento que no puede ver',
  $$insert into public.event_registrations (event_id, user_id) values
    ('13000000-0000-4000-8000-0000000000e1', auth.uid())$$);
select pg_temp.no_puede('pidió acompañamiento en una iglesia en la que no está',
  $$insert into public.mentor_relationships (church_id, mentor_user_id, mentee_user_id) values
    ('13000000-0000-4000-8000-0000000000a1', '13000000-0000-4000-8000-000000000005', auth.uid())$$);

-- Un miembro no ve quién ha pedido entrar, ni puede aceptarlo.
select pg_temp.soy(1);
select pg_temp.debe('un miembro solo ve a quien ya está dentro',
  (select count(*) = 4 and bool_and(membership_status = 'active') from public.church_memberships
    where church_id = '13000000-0000-4000-8000-0000000000a1'));
update public.church_memberships set membership_status = 'active'
  where user_id = '13000000-0000-4000-8000-000000000004';

-- Quien lidera sí, y solo eso.
select pg_temp.soy(3);
select pg_temp.debe('quien lidera ve la solicitud y con qué nombre, y sigue pendiente',
  (select membership_status = 'pending' and display_name = 'Nico' from public.church_memberships
    where user_id = '13000000-0000-4000-8000-000000000004'));
select pg_temp.no_puede('quien lidera repartió roles',
  $$update public.church_memberships set role = 'pastor', membership_status = 'active'
     where user_id = '13000000-0000-4000-8000-000000000004'$$);
select pg_temp.no_puede('quien lidera se ascendió',
  $$update public.church_memberships set role = 'administrator' where user_id = auth.uid()$$);
select pg_temp.no_puede('quien lidera sacó al pastor',
  $$update public.church_memberships set membership_status = 'inactive'
     where user_id = '13000000-0000-4000-8000-000000000002'$$);
select pg_temp.no_puede('quien lidera cambió el nombre de otra persona',
  $$update public.church_memberships set membership_status = 'active', display_name = 'Otro'
     where user_id = '13000000-0000-4000-8000-000000000004'$$);
update public.church_memberships set membership_status = 'active'
  where user_id = '13000000-0000-4000-8000-000000000004';
select pg_temp.debe('aceptar pone la fecha',
  (select membership_status = 'active' and joined_at is not null and role = 'member'
     from public.church_memberships where user_id = '13000000-0000-4000-8000-000000000004'));

-- Pedirlo otra vez, con la misma llamada que hace la aplicación, no le saca.
select pg_temp.soy(4);
insert into public.church_memberships (church_id, user_id, membership_status, display_name)
  values ('13000000-0000-4000-8000-0000000000a1', auth.uid(), 'pending', 'Nicolás')
  on conflict (church_id, user_id) do update
    set church_id = excluded.church_id, user_id = excluded.user_id,
        membership_status = excluded.membership_status, display_name = excluded.display_name;
select pg_temp.debe('volver a pedirlo no saca a quien ya está, y cambia su nombre',
  (select membership_status = 'active' and display_name = 'Nicolás'
     from public.church_memberships where user_id = auth.uid()));

-- Sin decir a quién: así no hace falta verla para cambiarla, y la política de
-- lectura no protege.
select pg_temp.soy(6);
select pg_temp.no_puede('quien lidera devolvió a la iglesia a quien se fue',
  'update public.church_memberships set membership_status = ''active''');
select pg_temp.soy(4);

-- ── Colarse en un grupo ──────────────────────────────────────────────────

insert into public.group_memberships (group_id, user_id, role, status)
  values ('13000000-0000-4000-8000-0000000000b1', auth.uid(), 'leader', 'active');
select pg_temp.debe('entrar en un grupo como líder deja una solicitud corriente',
  (select role = 'member' and status = 'pending' from public.group_memberships where user_id = auth.uid()));
select pg_temp.no_puede('alguien se aceptó en un grupo',
  $$update public.group_memberships set status = 'active' where user_id = auth.uid()$$);
select pg_temp.no_puede('alguien se hizo líder de un grupo',
  $$update public.group_memberships set role = 'leader' where user_id = auth.uid()$$);

select pg_temp.soy(1);
insert into public.group_memberships (group_id, user_id)
  values ('13000000-0000-4000-8000-0000000000b1', auth.uid());
select pg_temp.debe('quien espera no ve a los demás que esperan',
  (select count(*) = 1 from public.group_memberships));
update public.group_memberships set status = 'active'
  where user_id = '13000000-0000-4000-8000-000000000004';

select pg_temp.soy(6);
update public.group_memberships set status = 'active';

select pg_temp.soy(3);
select pg_temp.debe('quien lidera ve las dos solicitudes, y ninguna se coló',
  (select count(*) = 2 and bool_and(status = 'pending') from public.group_memberships
    where group_id = '13000000-0000-4000-8000-0000000000b1'));
select pg_temp.no_puede('quien lidera la iglesia nombró líder de grupo',
  $$update public.group_memberships set status = 'active', role = 'leader'$$);
update public.group_memberships set status = 'active'
  where group_id = '13000000-0000-4000-8000-0000000000b1';

-- ── Colarse como mentor ──────────────────────────────────────────────────

select pg_temp.soy(5);
select pg_temp.no_puede('alguien se declaró mentor de otra persona',
  $$insert into public.mentor_relationships (church_id, mentor_user_id, mentee_user_id, status) values
    ('13000000-0000-4000-8000-0000000000a1', auth.uid(), '13000000-0000-4000-8000-000000000001', 'active')$$);

select pg_temp.soy(1);
select pg_temp.no_puede('se eligió como mentor a quien no lo es',
  $$insert into public.mentor_relationships (church_id, mentor_user_id, mentee_user_id) values
    ('13000000-0000-4000-8000-0000000000a1', '13000000-0000-4000-8000-000000000004', auth.uid())$$);
insert into public.mentor_relationships (id, church_id, mentor_user_id, mentee_user_id, status, permissions)
  values ('13000000-0000-4000-8000-0000000000c1', '13000000-0000-4000-8000-0000000000a1',
          '13000000-0000-4000-8000-000000000005', auth.uid(), 'active', '{"oracionesCompartidas": true}');
select pg_temp.no_puede('quien pide acompañamiento se contestó',
  $$update public.mentor_relationships set status = 'active' where id = '13000000-0000-4000-8000-0000000000c1'$$);

select pg_temp.soy(5);
select pg_temp.no_puede('el mentor se amplió los permisos',
  $$update public.mentor_relationships set permissions = '{"objetivosCompartidos": true}'
     where id = '13000000-0000-4000-8000-0000000000c1'$$);
update public.mentor_relationships set status = 'active' where id = '13000000-0000-4000-8000-0000000000c1';
select pg_temp.debe('aceptarlo pone la fecha', (select status = 'active' and started_at is not null
  from public.mentor_relationships where id = '13000000-0000-4000-8000-0000000000c1'));

-- ── A quién se le puede compartir ────────────────────────────────────────

insert into public.user_sharing_keys (user_id, public_key) values (auth.uid(), 'publica-de-elisa');
select pg_temp.soy(4);
insert into public.user_sharing_keys (user_id, public_key) values (auth.uid(), 'publica-de-nico');

select pg_temp.soy(1);
select pg_temp.debe('la iglesia entera, sin una misma', (select count(*) = 4
  and bool_or(user_id = '13000000-0000-4000-8000-000000000004' and public_key = 'publica-de-nico')
  and bool_or(user_id = '13000000-0000-4000-8000-000000000002' and public_key is null)
  and not bool_or(user_id = auth.uid())
  from public.destinatarios_de_comparticion('church', '13000000-0000-4000-8000-0000000000a1')));
select pg_temp.debe('solo el pastor', (select array_agg(user_id) = array['13000000-0000-4000-8000-000000000002'::uuid]
  from public.destinatarios_de_comparticion('pastor', '13000000-0000-4000-8000-0000000000a1')));
select pg_temp.debe('solo el grupo', (select array_agg(user_id) = array['13000000-0000-4000-8000-000000000004'::uuid]
  from public.destinatarios_de_comparticion('group', '13000000-0000-4000-8000-0000000000b1')));
select pg_temp.debe('solo quien acompaña', (select array_agg(user_id) = array['13000000-0000-4000-8000-000000000005'::uuid]
  from public.destinatarios_de_comparticion('mentor', '13000000-0000-4000-8000-0000000000c1')));
select pg_temp.debe('un camino inventado no lleva a nadie', (select count(*) = 0
  from public.destinatarios_de_comparticion('todos', '13000000-0000-4000-8000-0000000000a1')));

-- Un mentor no puede usar el camino al revés, ni alguien de fuera ninguno.
select pg_temp.soy(5);
select pg_temp.debe('el acompañamiento no va al revés', (select count(*) = 0
  from public.destinatarios_de_comparticion('mentor', '13000000-0000-4000-8000-0000000000c1')));
select pg_temp.soy(6);
select pg_temp.debe('alguien de fuera no averigua quién hay', (select count(*) = 0 from (
  select * from public.destinatarios_de_comparticion('church', '13000000-0000-4000-8000-0000000000a1')
  union all select * from public.destinatarios_de_comparticion('group', '13000000-0000-4000-8000-0000000000b1')
  union all select * from public.destinatarios_de_comparticion('mentor', '13000000-0000-4000-8000-0000000000c1')) x));
select pg_temp.debe('ni preguntando por dos personas concretas', public.fn_llega_por(
  'church', '13000000-0000-4000-8000-0000000000a1',
  '13000000-0000-4000-8000-000000000001', '13000000-0000-4000-8000-000000000002') is false);

-- ── Compartir ────────────────────────────────────────────────────────────

select pg_temp.soy(1);
insert into public.prayers (id, user_id, status, visibility, encrypted_payload, key_id, nonce) values
  ('13000000-0000-4000-8000-0000000000d1', auth.uid(), 'active', 'private', 'sobre', gen_random_uuid(), 'n'),
  ('13000000-0000-4000-8000-0000000000d2', auth.uid(), 'active', 'private', 'sobre', gen_random_uuid(), 'n');

create or replace function pg_temp.compartir(p_peticion text, p_para int, p_via text, p_via_id text)
returns void language sql as $$
  insert into public.prayer_shares (prayer_id, owner_user_id, recipient_user_id, shared_via, shared_via_id,
    encrypted_shared_payload, encrypted_content_key, nonce)
  values (('13000000-0000-4000-8000-0000000000' || p_peticion)::uuid, auth.uid(),
    ('13000000-0000-4000-8000-00000000000' || p_para)::uuid, p_via,
    ('13000000-0000-4000-8000-0000000000' || p_via_id)::uuid, 'copia', 'clave', 'nonce');
$$;

select pg_temp.compartir('d1', 4, 'church', 'a1');
select pg_temp.compartir('d1', 2, 'pastor', 'a1');
select pg_temp.compartir('d1', 4, 'group', 'b1');
select pg_temp.compartir('d1', 5, 'mentor', 'c1');
select pg_temp.no_puede('se compartió con alguien de fuera',
  $$select pg_temp.compartir('d1', 6, 'church', 'a1')$$);
select pg_temp.no_puede('se compartió como pastor con quien no lo es',
  $$select pg_temp.compartir('d1', 4, 'pastor', 'a1')$$);
select pg_temp.no_puede('se compartió por el grupo con quien no está en él',
  $$select pg_temp.compartir('d1', 5, 'group', 'b1')$$);
select pg_temp.no_puede('se compartió como mentor con quien no lo es',
  $$select pg_temp.compartir('d1', 4, 'mentor', 'c1')$$);
select pg_temp.no_puede('se compartió sin decir por dónde',
  $$insert into public.prayer_shares (prayer_id, owner_user_id, recipient_user_id,
      encrypted_shared_payload, encrypted_content_key, nonce)
    values ('13000000-0000-4000-8000-0000000000d1', auth.uid(),
      '13000000-0000-4000-8000-000000000004', 'copia', 'clave', 'nonce')$$);
select pg_temp.no_puede('se cambió a quién va una copia ya comprobada',
  $$update public.prayer_shares set recipient_user_id = '13000000-0000-4000-8000-000000000006'$$);

-- El camino del acompañamiento va en una sola dirección.
select pg_temp.soy(5);
insert into public.prayers (id, user_id, status, visibility, encrypted_payload, key_id, nonce) values
  ('13000000-0000-4000-8000-0000000000d5', auth.uid(), 'active', 'private', 'sobre', gen_random_uuid(), 'n');
select pg_temp.no_puede('quien acompaña usó el acompañamiento para compartir lo suyo',
  $$select pg_temp.compartir('d5', 1, 'mentor', 'c1')$$);

select pg_temp.soy(4);
select pg_temp.no_puede('se compartió la petición de otra persona',
  $$select pg_temp.compartir('d1', 2, 'church', 'a1')$$);
select pg_temp.debe('a Nico le llegan las dos suyas y ninguna más',
  (select count(*) = 2 and bool_and(recipient_user_id = auth.uid()) from public.prayer_shares));
update public.prayer_shares set revoked_at = now();
select pg_temp.debe('quien la recibe no puede retirarla',
  (select count(*) = 2 from public.prayer_shares));

-- ── Retirar ──────────────────────────────────────────────────────────────

create or replace function pg_temp.copias(p_via text) returns text language sql as $$
  select string_agg(case when revoked_at is null then 'viva' else encrypted_shared_payload end, ',')
    from public.prayer_shares
   where shared_via = p_via and owner_user_id = '13000000-0000-4000-8000-000000000001';
$$;

select pg_temp.soy(1);
update public.prayer_shares set revoked_at = '2000-01-01' where shared_via = 'pastor';
select pg_temp.debe('retirar borra la copia, y solo esa',
  pg_temp.copias('pastor') = 'retirada' and pg_temp.copias('church') = 'viva');
select pg_temp.debe('la fecha la pone el servidor',
  (select revoked_at > now() - interval '1 minute' and encrypted_content_key = 'retirada' and nonce = 'retirada'
     from public.prayer_shares where shared_via = 'pastor'));
update public.prayer_shares set revoked_at = null where shared_via = 'pastor';
select pg_temp.debe('y no tiene vuelta atrás', pg_temp.copias('pastor') = 'retirada');

-- Salir del grupo retira lo del grupo.
update public.group_memberships set status = 'left' where user_id = auth.uid();
select pg_temp.debe('salir del grupo retira solo lo del grupo',
  pg_temp.copias('group') = 'retirada' and pg_temp.copias('church') = 'viva' and pg_temp.copias('mentor') = 'viva');
select pg_temp.no_puede('alguien volvió a un grupo sin que le aceptaran',
  $$update public.group_memberships set status = 'active' where user_id = auth.uid()$$);
select pg_temp.soy(3);
select pg_temp.no_puede('quien lidera devolvió a un grupo a quien se fue',
  $$update public.group_memberships set status = 'active' where user_id = '13000000-0000-4000-8000-000000000001'$$);

-- Terminar el acompañamiento, también si lo termina la otra persona.
select pg_temp.soy(5);
update public.mentor_relationships set status = 'ended', ended_at = now()
  where id = '13000000-0000-4000-8000-0000000000c1';
select pg_temp.no_puede('se reabrió un acompañamiento terminado',
  $$update public.mentor_relationships set status = 'active' where id = '13000000-0000-4000-8000-0000000000c1'$$);
select pg_temp.soy(1);
select pg_temp.debe('terminar el acompañamiento retira lo suyo',
  pg_temp.copias('mentor') = 'retirada' and pg_temp.copias('church') = 'viva');
select pg_temp.no_puede('se compartió por un acompañamiento terminado',
  $$select pg_temp.compartir('d1', 5, 'mentor', 'c1')$$);

-- Quien recibe y se va deja de leerla, aunque nadie la haya retirado.
select pg_temp.soy(4);
select pg_temp.debe('mientras está, la lee', (select count(*) = 1 from public.prayer_shares));
update public.church_memberships set membership_status = 'left' where user_id = auth.uid();
select pg_temp.debe('al salir, deja de leerla', (select count(*) = 0 from public.prayer_shares));
select pg_temp.debe('sale también de los grupos', (select status = 'left' from public.group_memberships
  where user_id = auth.uid()));
select pg_temp.debe('y no queda su nombre', (select display_name is null and role = 'member'
  from public.church_memberships where user_id = auth.uid()));
select pg_temp.soy(3);
select pg_temp.debe('quien lidera ya no la ve', (select count(*) = 0 from public.church_memberships
  where user_id = '13000000-0000-4000-8000-000000000004'));

-- Quien la compartió y se va la retira.
select pg_temp.soy(1);
select pg_temp.debe('sigue viva para quien quede', pg_temp.copias('church') = 'viva');
select pg_temp.compartir('d2', 6, 'church', 'a2');
insert into public.mentor_relationships (id, church_id, mentor_user_id, mentee_user_id)
  values ('13000000-0000-4000-8000-0000000000c2', '13000000-0000-4000-8000-0000000000a1',
          '13000000-0000-4000-8000-000000000005', auth.uid());
update public.church_memberships set membership_status = 'left'
  where user_id = auth.uid() and church_id = '13000000-0000-4000-8000-0000000000a1';
select pg_temp.debe('salir de la iglesia retira lo que se compartió en ella, y no en otra',
  (select array_agg(shared_via_id) = array['13000000-0000-4000-8000-0000000000a2'::uuid]
     from public.prayer_shares where revoked_at is null and shared_via = 'church' and owner_user_id = auth.uid()));
select pg_temp.debe('y termina el acompañamiento', (select status = 'ended'
  from public.mentor_relationships where id = '13000000-0000-4000-8000-0000000000c2'));
update public.church_memberships set membership_status = 'left'
  where user_id = auth.uid() and church_id = '13000000-0000-4000-8000-0000000000a2';

-- Volver es volver a pedirlo, y con el rol de cualquiera.
reset role;
update public.church_memberships set membership_status = 'active', role = 'pastor'
  where user_id = '13000000-0000-4000-8000-000000000001'
    and church_id = '13000000-0000-4000-8000-0000000000a1';
set role authenticated;
update public.church_memberships set membership_status = 'left' where user_id = auth.uid();
update public.church_memberships set membership_status = 'pending', display_name = 'Ana'
  where user_id = auth.uid() and church_id = '13000000-0000-4000-8000-0000000000a1';
select pg_temp.debe('quien fue pastor vuelve como cualquiera',
  (select role = 'member' and membership_status = 'pending' from public.church_memberships
    where user_id = auth.uid() and church_id = '13000000-0000-4000-8000-0000000000a1'));
select pg_temp.soy(3);
update public.church_memberships set membership_status = 'active'
  where user_id = '13000000-0000-4000-8000-000000000001'
    and church_id = '13000000-0000-4000-8000-0000000000a1';

-- Mandar la petición a la papelera, y pedir la eliminación de la cuenta.
select pg_temp.soy(1);
select pg_temp.compartir('d1', 3, 'church', 'a1');
select pg_temp.compartir('d2', 3, 'church', 'a1');
update public.prayers set deleted_at = now() where id = '13000000-0000-4000-8000-0000000000d1';
select pg_temp.debe('borrar la petición retira sus copias, y no las de otra',
  (select count(*) = 1 from public.prayer_shares where revoked_at is null
     and prayer_id = '13000000-0000-4000-8000-0000000000d2')
  and (select count(*) = 0 from public.prayer_shares where revoked_at is null
     and prayer_id = '13000000-0000-4000-8000-0000000000d1'));
select pg_temp.no_puede('se compartió una petición que está en la papelera',
  $$select pg_temp.compartir('d1', 3, 'church', 'a1')$$);
-- Cada copia va a un teléfono ajeno: que no se pueda mandar una de varios megas.
do $$
declare
  largo integer;
begin
  foreach largo in array array[20000, 20001] loop
    begin
      insert into public.prayer_shares (prayer_id, owner_user_id, recipient_user_id, shared_via,
          shared_via_id, encrypted_shared_payload, encrypted_content_key, nonce)
        values ('13000000-0000-4000-8000-0000000000d2', auth.uid(),
          '13000000-0000-4000-8000-000000000003', 'church',
          '13000000-0000-4000-8000-0000000000a1', repeat('a', largo), 'efimera', 'nonce');
      if largo > 20000 then
        raise exception 'FALLO: se guardó una copia más grande de lo que se puede enviar';
      end if;
    exception
      when check_violation then
        if largo <= 20000 then
          raise exception 'FALLO: no cabe lo que la aplicación deja escribir';
        end if;
    end;
  end loop;
end $$;
insert into public.account_deletion_requests (user_id) values (auth.uid());
select pg_temp.debe('pedir la eliminación retira todo lo compartido',
  (select count(*) = 0 from public.prayer_shares where revoked_at is null));

-- ── Un teléfono retirado ─────────────────────────────────────────────────

select set_config('request.jwt.claims', '{"session_id": "13000000-0000-4000-8000-0000000000f1"}', false);
insert into public.devices (user_id, device_public_id, platform, last_seen_at)
  values (auth.uid(), 'telefono-13', 'ios', now());
select pg_temp.debe('un teléfono autorizado sabe a quién puede compartir', (select count(*) = 3
  from public.destinatarios_de_comparticion('church', '13000000-0000-4000-8000-0000000000a1')));
reset role;
update public.devices set status = 'revoked', revoked_at = now() where user_id = auth.uid();
set role authenticated;
do $$
begin
  perform * from public.destinatarios_de_comparticion('church', '13000000-0000-4000-8000-0000000000a1');
  raise exception 'FALLO GRAVE: un teléfono retirado sigue sabiendo quién hay';
exception
  when sqlstate 'PT401' then null;
end $$;
select set_config('request.jwt.claims', '', false);

-- ── Limpieza y borrado de la cuenta ──────────────────────────────────────

select pg_temp.compartir('d2', 3, 'church', 'a1');
update public.prayer_shares set expires_at = now() - interval '1 minute' where revoked_at is null;
select pg_temp.no_puede('alguien con sesión lanzó la limpieza', 'select public.fn_limpiar_comparticiones()');
reset role;
alter table public.prayer_shares disable trigger prayer_shares_retirar;
update public.prayer_shares set revoked_at = now() - interval '31 days'
  where id = (select id from public.prayer_shares where shared_via = 'group' limit 1);
alter table public.prayer_shares enable trigger prayer_shares_retirar;
select pg_temp.debe('hay algo caducado y sin retirar',
  (select count(*) = 1 from public.prayer_shares where revoked_at is null and expires_at < now()
     and owner_user_id = '13000000-0000-4000-8000-000000000001'));
create temp table cuantas as select count(*) as n from public.prayer_shares;
select public.fn_limpiar_comparticiones();
select pg_temp.debe('lo caducado se borra por dentro',
  (select count(*) = 0 from public.prayer_shares where encrypted_shared_payload = 'copia'));
select pg_temp.debe('y lo retirado hace un mes, del todo',
  (select n from cuantas) - (select count(*) from public.prayer_shares) = 1);

delete from auth.users where id = '13000000-0000-4000-8000-000000000001';
select pg_temp.debe('borrar la cuenta se lleva todo', (select count(*) = 0 from public.prayer_shares
  where owner_user_id = '13000000-0000-4000-8000-000000000001'));
delete from public.churches where id = '13000000-0000-4000-8000-0000000000a1';

select 'compartir en la iglesia verificado' as resultado;
