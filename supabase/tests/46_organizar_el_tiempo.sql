-- Cómo organiza cada persona su tiempo.
--
-- Las mismas preguntas que a las tablas de la 0031 (19), a la de la 0046. A qué horas está
-- alguien y qué día descansa es cosa suya: ni su iglesia ni la empresa tienen que saberlo.

\set ON_ERROR_STOP on

-- ── Reparto ──────────────────────────────────────────────────────────────
--
-- Inés prepara su semana. Tomás es su pastor. Datos ficticios (invariante 15).

insert into auth.users (id, email) values
  ('a6e00000-0000-4000-8000-000000000001', 'ines.tiempo@ejemplo.invalid'),
  ('a6e00000-0000-4000-8000-000000000002', 'tomas.tiempo@ejemplo.invalid');
insert into public.churches (id, name, slug, timezone) values
  ('a6e00000-0000-4000-8000-0000000000a1', 'Iglesia del tiempo', 'iglesia-del-tiempo', 'UTC');
insert into public.church_memberships (church_id, user_id, role, membership_status) values
  ('a6e00000-0000-4000-8000-0000000000a1', 'a6e00000-0000-4000-8000-000000000001', 'member', 'active'),
  ('a6e00000-0000-4000-8000-0000000000a1', 'a6e00000-0000-4000-8000-000000000002', 'pastor', 'active');

-- ── Cómo es la tabla ─────────────────────────────────────────────────────

do $$
declare
  v_columnas text;
begin
  -- En claro, solo lo que hace falta para sincronizar.
  select string_agg(column_name, ',' order by column_name) into v_columnas
    from information_schema.columns
   where table_schema = 'public' and table_name = 'agenda_plans';
  if v_columnas <> 'content_hash,created_at,deleted_at,encrypted_payload,'
                || 'encryption_version,id,key_id,last_modified_device_id,nonce,'
                || 'sync_revision,updated_at,user_id,version' then
    raise exception 'agenda_plans ha cambiado de columnas. ¿Dicen algo de alguien? (%)', v_columnas;
  end if;
  if not (select relrowsecurity and relforcerowsecurity from pg_class
           where oid = 'public.agenda_plans'::regclass) then
    raise exception 'FALLO GRAVE: agenda_plans no fuerza RLS';
  end if;
  if has_table_privilege('anon', 'public.agenda_plans', 'SELECT, INSERT, UPDATE, DELETE') then
    raise exception 'FALLO GRAVE: sin sesión se llega al horario de alguien';
  end if;
  if has_table_privilege('authenticated', 'public.agenda_plans', 'DELETE') then
    raise exception 'Una semana se puede borrar sin pasar por la papelera';
  end if;
  if not exists (select 1 from pg_policies
                  where schemaname = 'public' and tablename = 'agenda_plans'
                    and policyname = 'dispositivo_autorizado' and permissive = 'RESTRICTIVE') then
    raise exception 'FALLO GRAVE: un dispositivo retirado entra en las semanas';
  end if;
  -- Una política de más, aunque sea amable, es una puerta.
  if (select count(*) from pg_policies where schemaname = 'public' and tablename = 'agenda_plans') <> 4 then
    raise exception 'agenda_plans tiene políticas que no son las de su dueña';
  end if;
end $$;

-- ── Su dueña la escribe, y llega a sus demás dispositivos ────────────────

set role authenticated;
select set_config('request.jwt.claim.sub', 'a6e00000-0000-4000-8000-000000000001', false);

insert into public.agenda_plans (id, user_id, encrypted_payload, key_id, nonce) values
  ('a6e00000-0000-4000-8000-000000000011', 'a6e00000-0000-4000-8000-000000000001',
   'criptograma', gen_random_uuid(), 'n');

do $$
declare
  v_antes record;
  v_despues record;
begin
  select version, sync_revision into v_antes from public.agenda_plans
   where id = 'a6e00000-0000-4000-8000-000000000011';
  if v_antes.version <> 1 or v_antes.sync_revision = 0 then
    raise exception 'Una semana nueva no llega a los demás dispositivos';
  end if;
  update public.agenda_plans set encrypted_payload = 'otro'
   where id = 'a6e00000-0000-4000-8000-000000000011'
  returning version, sync_revision into v_despues;
  if v_despues.version <> 2 or v_despues.sync_revision <= v_antes.sync_revision then
    raise exception 'Cambiar una semana no llega a los demás dispositivos';
  end if;
  if not exists (select 1 from public.sync_change_log
                  where entity_type = 'agenda_plans'
                    and entity_id = 'a6e00000-0000-4000-8000-000000000011') then
    raise exception 'La bitácora no sabe nada de las semanas';
  end if;

  begin
    delete from public.agenda_plans;
    raise exception 'FALLO GRAVE: una semana se borra sin pasar por la papelera';
  exception
    when insufficient_privilege then null;
  end;
  -- Ni regalarla cambiándole el dueño.
  begin
    update public.agenda_plans set user_id = 'a6e00000-0000-4000-8000-000000000002';
    raise exception 'FALLO GRAVE: una semana puede cambiar de dueño';
  exception
    when insufficient_privilege then null;
  end;
end $$;

-- ── Nadie más, tampoco quien lleva su iglesia ────────────────────────────

select set_config('request.jwt.claim.sub', 'a6e00000-0000-4000-8000-000000000002', false);

do $$
declare
  v_filas integer;
begin
  if (select count(*) from public.agenda_plans) <> 0 then
    raise exception 'FALLO GRAVE: el pastor ve las semanas de alguien de su iglesia';
  end if;
  update public.agenda_plans set encrypted_payload = 'x'
   where id = 'a6e00000-0000-4000-8000-000000000011';
  get diagnostics v_filas = row_count;
  if v_filas <> 0 then
    raise exception 'FALLO GRAVE: el pastor cambia las semanas de alguien de su iglesia';
  end if;
  begin
    insert into public.agenda_plans (user_id, encrypted_payload, key_id, nonce)
    values ('a6e00000-0000-4000-8000-000000000001', 'criptograma', gen_random_uuid(), 'n');
    raise exception 'FALLO GRAVE: el pastor pone semanas a alguien de su iglesia';
  exception
    when insufficient_privilege then null;
  end;
  if exists (select 1 from public.sync_change_log where entity_type = 'agenda_plans') then
    raise exception 'FALLO GRAVE: el pastor sabe cuándo prepara su semana alguien de su iglesia';
  end if;
end $$;

-- ── La papelera ──────────────────────────────────────────────────────────

select set_config('request.jwt.claim.sub', 'a6e00000-0000-4000-8000-000000000001', false);
update public.agenda_plans set deleted_at = now() - interval '40 days'
 where id = 'a6e00000-0000-4000-8000-000000000011';
reset role;

do $$
begin
  -- La fecha la pone el servidor: un reloj atrasado no puede acortar los 30 días.
  if (select deleted_at from public.agenda_plans
       where id = 'a6e00000-0000-4000-8000-000000000011') < now() - interval '1 minute' then
    raise exception 'Una semana puede entrar en la papelera ya vencida';
  end if;
end $$;

set session_replication_role = replica;
update public.agenda_plans set deleted_at = now() - interval '31 days'
 where id = 'a6e00000-0000-4000-8000-000000000011';
set session_replication_role = origin;

do $$
begin
  perform public.fn_purgar_papelera();
  if exists (select 1 from public.agenda_plans where id = 'a6e00000-0000-4000-8000-000000000011') then
    raise exception 'La purga no pasa por las semanas';
  end if;
  if not exists (select 1 from public.purged_records
                  where entity_type = 'agenda_plans'
                    and entity_id = 'a6e00000-0000-4000-8000-000000000011') then
    raise exception 'Una semana purgada no lo dice, y seguiría en los demás dispositivos';
  end if;
end $$;

-- ── Se va con la cuenta ──────────────────────────────────────────────────

insert into public.agenda_plans (user_id, encrypted_payload, key_id, nonce) values
  ('a6e00000-0000-4000-8000-000000000001', 'criptograma', gen_random_uuid(), 'n');
delete from auth.users where email in ('ines.tiempo@ejemplo.invalid', 'tomas.tiempo@ejemplo.invalid');
do $$
begin
  if exists (select 1 from public.agenda_plans
              where user_id = 'a6e00000-0000-4000-8000-000000000001') then
    raise exception 'Las semanas siguen ahí después de borrar la cuenta';
  end if;
end $$;
delete from public.churches where id = 'a6e00000-0000-4000-8000-0000000000a1';
