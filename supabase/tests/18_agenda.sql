-- La agenda.
--
-- Dos preguntas. Que nadie más que su dueño la lea, tampoco quien lleva su iglesia. Y que
-- en claro no haya nada que diga qué hace ni cuándo: por eso se comprueban las columnas
-- una a una.

\set ON_ERROR_STOP on

-- ── En claro, solo lo que hace falta para sincronizar ────────────────────

do $$
declare
  v_columnas text;
begin
  select string_agg(column_name, ',' order by column_name) into v_columnas
    from information_schema.columns
   where table_schema = 'public' and table_name = 'agenda_items';
  if v_columnas <> 'completed_at,content_hash,created_at,deleted_at,encrypted_payload,'
                || 'encryption_version,id,key_id,last_modified_device_id,nonce,sync_revision,'
                || 'updated_at,user_id,version' then
    raise exception 'agenda_items ha cambiado de columnas. ¿Dicen algo de alguien? (%)', v_columnas;
  end if;
end $$;

-- ── Reparto ──────────────────────────────────────────────────────────────
--
-- Nora es miembro de una iglesia. Saúl es su pastor. Datos ficticios (invariante 15).

insert into auth.users (id, email) values
  ('a6e00000-0000-4000-8000-000000000001', 'nora@ejemplo.invalid'),
  ('a6e00000-0000-4000-8000-000000000002', 'saul@ejemplo.invalid');
insert into public.churches (id, name, slug, timezone) values
  ('a6e00000-0000-4000-8000-0000000000a1', 'Iglesia de la agenda', 'iglesia-de-la-agenda', 'UTC');
insert into public.church_memberships (church_id, user_id, role, membership_status) values
  ('a6e00000-0000-4000-8000-0000000000a1', 'a6e00000-0000-4000-8000-000000000001', 'member', 'active'),
  ('a6e00000-0000-4000-8000-0000000000a1', 'a6e00000-0000-4000-8000-000000000002', 'pastor', 'active');

set role authenticated;
select set_config('request.jwt.claim.sub', 'a6e00000-0000-4000-8000-000000000001', false);

insert into public.agenda_items (id, user_id, encrypted_payload, key_id, nonce)
values ('a6e00000-0000-4000-8000-000000000011', 'a6e00000-0000-4000-8000-000000000001',
        'criptograma', gen_random_uuid(), 'n');

do $$
declare
  v_antes record;
  v_despues record;
begin
  select version, sync_revision into v_antes from public.agenda_items;
  if v_antes.sync_revision is null or v_antes.sync_revision = 0 then
    raise exception 'Una cita nueva no llega a los demás dispositivos';
  end if;
  update public.agenda_items set completed_at = now();
  select version, sync_revision into v_despues from public.agenda_items;
  if v_despues.version <> v_antes.version + 1
     or v_despues.sync_revision <= v_antes.sync_revision then
    raise exception 'Cambiar una cita no llega a los demás dispositivos';
  end if;
end $$;

-- ── Nadie más ────────────────────────────────────────────────────────────

select set_config('request.jwt.claim.sub', 'a6e00000-0000-4000-8000-000000000002', false);

do $$
declare
  v_filas integer;
begin
  if (select count(*) from public.agenda_items) <> 0 then
    raise exception 'FALLO GRAVE: el pastor ve la agenda de alguien de su iglesia';
  end if;
  update public.agenda_items set completed_at = null
   where id = 'a6e00000-0000-4000-8000-000000000011';
  get diagnostics v_filas = row_count;
  if v_filas <> 0 then
    raise exception 'FALLO GRAVE: el pastor cambia la agenda de alguien de su iglesia';
  end if;
  begin
    insert into public.agenda_items (user_id, encrypted_payload, key_id, nonce)
    values ('a6e00000-0000-4000-8000-000000000001', 'criptograma', gen_random_uuid(), 'n');
    raise exception 'FALLO GRAVE: el pastor escribe en la agenda de alguien de su iglesia';
  exception
    when insufficient_privilege then null;
  end;
end $$;

-- Ni quedarse con ella cambiándole el dueño.
select set_config('request.jwt.claim.sub', 'a6e00000-0000-4000-8000-000000000001', false);
do $$
begin
  begin
    update public.agenda_items set user_id = 'a6e00000-0000-4000-8000-000000000002';
    raise exception 'FALLO GRAVE: una cita puede cambiar de dueño';
  exception
    when insufficient_privilege then null;
  end;
end $$;

reset role;

do $$
begin
  if not (select relrowsecurity and relforcerowsecurity from pg_class
           where oid = 'public.agenda_items'::regclass) then
    raise exception 'FALLO GRAVE: agenda_items no fuerza RLS';
  end if;
  if has_table_privilege('anon', 'public.agenda_items', 'SELECT, INSERT, UPDATE, DELETE') then
    raise exception 'FALLO GRAVE: sin sesión se llega a la agenda';
  end if;
end $$;

-- ── Se va con la cuenta ──────────────────────────────────────────────────

delete from auth.users where email in ('nora@ejemplo.invalid', 'saul@ejemplo.invalid');
do $$
begin
  if exists (select 1 from public.agenda_items
              where user_id = 'a6e00000-0000-4000-8000-000000000001') then
    raise exception 'La agenda sigue ahí después de borrar la cuenta';
  end if;
end $$;
delete from public.churches where id = 'a6e00000-0000-4000-8000-0000000000a1';
