-- Lo propio de un líder: reuniones, personas y predicaciones.
--
-- Las mismas preguntas que en la agenda (18), a las tres tablas de la 0031. Aquí se escribe
-- sobre otras personas, que no han aceptado nada: que en claro no haya ni una columna suya
-- importa todavía más.

\set ON_ERROR_STOP on

-- ── Reparto ──────────────────────────────────────────────────────────────
--
-- Elías lleva un grupo. Olga es su pastora. Datos ficticios (invariante 15).

insert into auth.users (id, email) values
  ('1d300000-0000-4000-8000-000000000001', 'elias@ejemplo.invalid'),
  ('1d300000-0000-4000-8000-000000000002', 'olga@ejemplo.invalid');
insert into public.churches (id, name, slug, timezone) values
  ('1d300000-0000-4000-8000-0000000000a1', 'Iglesia del líder', 'iglesia-del-lider', 'UTC');
insert into public.church_memberships (church_id, user_id, role, membership_status) values
  ('1d300000-0000-4000-8000-0000000000a1', '1d300000-0000-4000-8000-000000000001', 'leader', 'active'),
  ('1d300000-0000-4000-8000-0000000000a1', '1d300000-0000-4000-8000-000000000002', 'pastor', 'active');

do $$
declare
  v_tabla text;
  v_columnas text;
  v_elias constant uuid := '1d300000-0000-4000-8000-000000000001';
  v_olga constant uuid := '1d300000-0000-4000-8000-000000000002';
  v_id uuid;
  v_filas integer;
  v_antes record;
  v_despues record;
begin
  foreach v_tabla in array array['encounters', 'people', 'teachings'] loop
    -- En claro, solo lo que hace falta para sincronizar.
    select string_agg(column_name, ',' order by column_name) into v_columnas
      from information_schema.columns
     where table_schema = 'public' and table_name = v_tabla;
    if v_columnas <> 'content_hash,created_at,deleted_at,encrypted_payload,'
                  || 'encryption_version,id,key_id,last_modified_device_id,nonce,'
                  || 'sync_revision,updated_at,user_id,version' then
      raise exception '% ha cambiado de columnas. ¿Dicen algo de alguien? (%)', v_tabla, v_columnas;
    end if;

    if not (select relrowsecurity and relforcerowsecurity from pg_class
             where oid = format('public.%I', v_tabla)::regclass) then
      raise exception 'FALLO GRAVE: % no fuerza RLS', v_tabla;
    end if;
    if has_table_privilege('anon', format('public.%I', v_tabla), 'SELECT, INSERT, UPDATE, DELETE') then
      raise exception 'FALLO GRAVE: sin sesión se llega a %', v_tabla;
    end if;
    if has_table_privilege('authenticated', format('public.%I', v_tabla), 'DELETE') then
      raise exception 'En % se puede borrar sin pasar por la papelera', v_tabla;
    end if;
    if not exists (select 1 from pg_policies
                    where schemaname = 'public' and tablename = v_tabla
                      and policyname = 'dispositivo_autorizado' and permissive = 'RESTRICTIVE') then
      raise exception 'FALLO GRAVE: un dispositivo retirado entra en %', v_tabla;
    end if;

    -- Su dueño escribe, y llega a sus demás dispositivos.
    set local role authenticated;
    perform set_config('request.jwt.claim.sub', v_elias::text, true);
    execute format(
      'insert into public.%I (user_id, encrypted_payload, key_id, nonce)
       values ($1, ''criptograma'', gen_random_uuid(), ''n'') returning id, version, sync_revision',
      v_tabla) into v_antes using v_elias;
    v_id := v_antes.id;
    if coalesce(v_antes.sync_revision, 0) = 0 then
      raise exception 'Lo nuevo de % no llega a los demás dispositivos', v_tabla;
    end if;
    execute format(
      'update public.%I set encrypted_payload = ''otro'' where id = $1
       returning version, sync_revision', v_tabla) into v_despues using v_id;
    if v_despues.version <> v_antes.version + 1
       or v_despues.sync_revision <= v_antes.sync_revision then
      raise exception 'Cambiar algo de % no llega a los demás dispositivos', v_tabla;
    end if;

    -- Ni regalarlo cambiándole el dueño.
    begin
      execute format('update public.%I set user_id = $1', v_tabla) using v_olga;
      raise exception 'FALLO GRAVE: algo de % puede cambiar de dueño', v_tabla;
    exception
      when insufficient_privilege then null;
    end;

    -- Nadie más: tampoco quien lleva su iglesia.
    perform set_config('request.jwt.claim.sub', v_olga::text, true);
    execute format('select count(*) from public.%I', v_tabla) into v_filas;
    if v_filas <> 0 then
      raise exception 'FALLO GRAVE: la pastora ve lo que alguien de su iglesia tiene en %', v_tabla;
    end if;
    execute format('update public.%I set encrypted_payload = ''x'' where id = $1', v_tabla) using v_id;
    get diagnostics v_filas = row_count;
    if v_filas <> 0 then
      raise exception 'FALLO GRAVE: la pastora cambia lo que alguien de su iglesia tiene en %', v_tabla;
    end if;
    begin
      execute format(
        'insert into public.%I (user_id, encrypted_payload, key_id, nonce)
         values ($1, ''criptograma'', gen_random_uuid(), ''n'')', v_tabla) using v_elias;
      raise exception 'FALLO GRAVE: la pastora escribe en % de otra persona', v_tabla;
    exception
      when insufficient_privilege then null;
    end;
    reset role;
  end loop;
end $$;

-- ── Se va con la cuenta ──────────────────────────────────────────────────

delete from auth.users where email in ('elias@ejemplo.invalid', 'olga@ejemplo.invalid');
do $$
begin
  if exists (
    select 1 from public.encounters union all
    select 1 from public.people union all
    select 1 from public.teachings
  ) then
    raise exception 'Lo de un líder sigue ahí después de borrar la cuenta';
  end if;
end $$;
delete from public.churches where id = '1d300000-0000-4000-8000-0000000000a1';
