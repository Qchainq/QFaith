-- Las metas de cada persona.
--
-- Las mismas preguntas que a las tablas de la 0031 (19), a la de la 0041. Una meta dice qué
-- le cuesta a alguien y por qué la quiere: ni su iglesia ni la empresa tienen que saberlo.

\set ON_ERROR_STOP on

-- ── Reparto ──────────────────────────────────────────────────────────────
--
-- Inés se pone una meta. Tomás es su pastor. Datos ficticios (invariante 15).

insert into auth.users (id, email) values
  ('4e7a0000-0000-4000-8000-000000000001', 'ines.metas@ejemplo.invalid'),
  ('4e7a0000-0000-4000-8000-000000000002', 'tomas.metas@ejemplo.invalid');
insert into public.churches (id, name, slug, timezone) values
  ('4e7a0000-0000-4000-8000-0000000000a1', 'Iglesia de las metas', 'iglesia-de-las-metas', 'UTC');
insert into public.church_memberships (church_id, user_id, role, membership_status) values
  ('4e7a0000-0000-4000-8000-0000000000a1', '4e7a0000-0000-4000-8000-000000000001', 'member', 'active'),
  ('4e7a0000-0000-4000-8000-0000000000a1', '4e7a0000-0000-4000-8000-000000000002', 'pastor', 'active');

-- ── Cómo es la tabla ─────────────────────────────────────────────────────

do $$
declare
  v_columnas text;
begin
  -- En claro, solo lo que hace falta para sincronizar.
  select string_agg(column_name, ',' order by column_name) into v_columnas
    from information_schema.columns
   where table_schema = 'public' and table_name = 'goals';
  if v_columnas <> 'content_hash,created_at,deleted_at,encrypted_payload,'
                || 'encryption_version,id,key_id,last_modified_device_id,nonce,'
                || 'sync_revision,updated_at,user_id,version' then
    raise exception 'goals ha cambiado de columnas. ¿Dicen algo de alguien? (%)', v_columnas;
  end if;
  if not (select relrowsecurity and relforcerowsecurity from pg_class
           where oid = 'public.goals'::regclass) then
    raise exception 'FALLO GRAVE: goals no fuerza RLS';
  end if;
  if has_table_privilege('anon', 'public.goals', 'SELECT, INSERT, UPDATE, DELETE') then
    raise exception 'FALLO GRAVE: sin sesión se llega a las metas';
  end if;
  if has_table_privilege('authenticated', 'public.goals', 'DELETE') then
    raise exception 'Una meta se puede borrar sin pasar por la papelera';
  end if;
  if not exists (select 1 from pg_policies
                  where schemaname = 'public' and tablename = 'goals'
                    and policyname = 'dispositivo_autorizado' and permissive = 'RESTRICTIVE') then
    raise exception 'FALLO GRAVE: un dispositivo retirado entra en las metas';
  end if;
  -- Una política de más, aunque sea amable, es una puerta.
  if (select count(*) from pg_policies where schemaname = 'public' and tablename = 'goals') <> 4 then
    raise exception 'goals tiene políticas que no son las de su dueña';
  end if;
end $$;

-- ── Su dueña la escribe, y llega a sus demás dispositivos ────────────────

set role authenticated;
select set_config('request.jwt.claim.sub', '4e7a0000-0000-4000-8000-000000000001', false);

insert into public.goals (id, user_id, encrypted_payload, key_id, nonce) values
  ('4e7a0000-0000-4000-8000-000000000011', '4e7a0000-0000-4000-8000-000000000001',
   'criptograma', gen_random_uuid(), 'n');

do $$
declare
  v_antes record;
  v_despues record;
begin
  select version, sync_revision into v_antes from public.goals
   where id = '4e7a0000-0000-4000-8000-000000000011';
  if v_antes.version <> 1 or v_antes.sync_revision = 0 then
    raise exception 'Una meta nueva no llega a los demás dispositivos';
  end if;
  update public.goals set encrypted_payload = 'otro'
   where id = '4e7a0000-0000-4000-8000-000000000011'
  returning version, sync_revision into v_despues;
  if v_despues.version <> 2 or v_despues.sync_revision <= v_antes.sync_revision then
    raise exception 'Cambiar una meta no llega a los demás dispositivos';
  end if;
  if not exists (select 1 from public.sync_change_log
                  where entity_type = 'goals'
                    and entity_id = '4e7a0000-0000-4000-8000-000000000011') then
    raise exception 'La bitácora no sabe nada de las metas';
  end if;

  begin
    delete from public.goals;
    raise exception 'FALLO GRAVE: una meta se borra sin pasar por la papelera';
  exception
    when insufficient_privilege then null;
  end;
  -- Ni regalarla cambiándole el dueño.
  begin
    update public.goals set user_id = '4e7a0000-0000-4000-8000-000000000002';
    raise exception 'FALLO GRAVE: una meta puede cambiar de dueño';
  exception
    when insufficient_privilege then null;
  end;
end $$;

-- ── Nadie más, tampoco quien lleva su iglesia ────────────────────────────

select set_config('request.jwt.claim.sub', '4e7a0000-0000-4000-8000-000000000002', false);

do $$
declare
  v_filas integer;
begin
  if (select count(*) from public.goals) <> 0 then
    raise exception 'FALLO GRAVE: el pastor ve las metas de alguien de su iglesia';
  end if;
  update public.goals set encrypted_payload = 'x'
   where id = '4e7a0000-0000-4000-8000-000000000011';
  get diagnostics v_filas = row_count;
  if v_filas <> 0 then
    raise exception 'FALLO GRAVE: el pastor cambia las metas de alguien de su iglesia';
  end if;
  begin
    insert into public.goals (user_id, encrypted_payload, key_id, nonce)
    values ('4e7a0000-0000-4000-8000-000000000001', 'criptograma', gen_random_uuid(), 'n');
    raise exception 'FALLO GRAVE: el pastor pone metas a alguien de su iglesia';
  exception
    when insufficient_privilege then null;
  end;
  if exists (select 1 from public.sync_change_log where entity_type = 'goals') then
    raise exception 'FALLO GRAVE: el pastor sabe cuándo cambia sus metas alguien de su iglesia';
  end if;
end $$;

-- ── La papelera ──────────────────────────────────────────────────────────

select set_config('request.jwt.claim.sub', '4e7a0000-0000-4000-8000-000000000001', false);
update public.goals set deleted_at = now() - interval '40 days'
 where id = '4e7a0000-0000-4000-8000-000000000011';
reset role;

do $$
begin
  -- La fecha la pone el servidor: un reloj atrasado no puede acortar los 30 días.
  if (select deleted_at from public.goals
       where id = '4e7a0000-0000-4000-8000-000000000011') < now() - interval '1 minute' then
    raise exception 'Una meta puede entrar en la papelera ya vencida';
  end if;
end $$;

set session_replication_role = replica;
update public.goals set deleted_at = now() - interval '31 days'
 where id = '4e7a0000-0000-4000-8000-000000000011';
set session_replication_role = origin;

do $$
begin
  perform public.fn_purgar_papelera();
  if exists (select 1 from public.goals where id = '4e7a0000-0000-4000-8000-000000000011') then
    raise exception 'La purga no pasa por las metas';
  end if;
  if not exists (select 1 from public.purged_records
                  where entity_type = 'goals'
                    and entity_id = '4e7a0000-0000-4000-8000-000000000011') then
    raise exception 'Una meta purgada no lo dice, y seguiría en los demás dispositivos';
  end if;
end $$;

-- ── Se va con la cuenta ──────────────────────────────────────────────────

insert into public.goals (user_id, encrypted_payload, key_id, nonce) values
  ('4e7a0000-0000-4000-8000-000000000001', 'criptograma', gen_random_uuid(), 'n');
delete from auth.users where email in ('ines.metas@ejemplo.invalid', 'tomas.metas@ejemplo.invalid');
do $$
begin
  if exists (select 1 from public.goals
              where user_id = '4e7a0000-0000-4000-8000-000000000001') then
    raise exception 'Las metas siguen ahí después de borrar la cuenta';
  end if;
end $$;
delete from public.churches where id = '4e7a0000-0000-4000-8000-0000000000a1';
