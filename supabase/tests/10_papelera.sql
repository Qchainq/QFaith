-- La papelera.
--
-- Las mismas dos preguntas que al eliminar una cuenta: que a los 30 días
-- desaparezca **todo** lo que toca, y que no desaparezca **nada** que no toca.
-- Y una tercera: que los demás dispositivos se enteren.

\set ON_ERROR_STOP on

-- ── Ninguna tabla se queda fuera ─────────────────────────────────────────

do $$
declare
  v_tabla text;
begin
  for v_tabla in
    select c.table_name
      from information_schema.columns c
     where c.table_schema = 'public' and c.column_name = 'sync_revision'
       and (select count(distinct t.tgfoid) from pg_trigger t
             where t.tgrelid = format('public.%I', c.table_name)::regclass
               and t.tgenabled = 'O'
               and t.tgfoid in ('public.fn_fechar_papelera()'::regprocedure,
                                'public.fn_anotar_purga()'::regprocedure)) <> 2
  loop
    raise exception 'public.% se sincroniza y no tiene papelera', v_tabla;
  end loop;
end $$;

-- ── Reparto ──────────────────────────────────────────────────────────────
--
-- Dora borra cosas. Elías no. Datos ficticios (invariante 15).

insert into auth.users (id, email) values
  ('d0a00000-0000-4000-8000-000000000001', 'dora@ejemplo.invalid'),
  ('e1a00000-0000-4000-8000-000000000002', 'elias@ejemplo.invalid');

create function pg_temp.id(n integer) returns uuid language sql
  as $$ select ('0b000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
grant execute on function pg_temp.id(integer) to authenticated;

set role authenticated;
select set_config('request.jwt.claim.sub', 'd0a00000-0000-4000-8000-000000000001', false);

insert into public.prayers (id, user_id, encrypted_payload, key_id, nonce)
select pg_temp.id(n), 'd0a00000-0000-4000-8000-000000000001', 'criptograma', gen_random_uuid(), 'n'
  from generate_series(1, 4) n;
insert into public.prayer_updates (id, user_id, prayer_id, encrypted_payload, key_id, nonce)
values (pg_temp.id(11), 'd0a00000-0000-4000-8000-000000000001', pg_temp.id(1),
        'criptograma', gen_random_uuid(), 'n');
insert into public.memorials (id, user_id, prayer_id, encrypted_payload, key_id, nonce)
values (pg_temp.id(21), 'd0a00000-0000-4000-8000-000000000001', pg_temp.id(1),
        'criptograma', gen_random_uuid(), 'n');

-- ── La fecha no la decide quien borra ────────────────────────────────────

do $$
declare
  v_primera timestamptz;
begin
  update public.prayers set deleted_at = now() - interval '1 year' where id = pg_temp.id(1);
  select deleted_at into v_primera from public.prayers where id = pg_temp.id(1);
  if v_primera is distinct from now() then
    raise exception 'FALLO GRAVE: el cliente puede fechar lo que borra';
  end if;

  -- Ni al crearlo ya borrado: quien lo escribió y lo borró sin conexión.
  insert into public.prayers (id, user_id, encrypted_payload, key_id, nonce, deleted_at)
  values (pg_temp.id(5), 'd0a00000-0000-4000-8000-000000000001', 'criptograma',
          gen_random_uuid(), 'n', now() - interval '1 year');
  if (select deleted_at from public.prayers where id = pg_temp.id(5)) is distinct from now() then
    raise exception 'FALLO GRAVE: el cliente puede crear algo ya caducado';
  end if;
end $$;

-- Otra transacción, otro `now()`: si se moviera, se vería.
do $$
begin
  update public.prayers set deleted_at = now() - interval '1 year', nonce = 'n2'
   where id = pg_temp.id(1);
  if (select deleted_at from public.prayers where id = pg_temp.id(1)) not between
       now() - interval '1 minute' and now() - interval '1 microsecond' then
    raise exception 'La fecha de lo que ya estaba en la papelera se ha movido';
  end if;
end $$;

-- Sacarlo la quita, y volver a borrarlo empieza de cero.
do $$
begin
  update public.prayers set deleted_at = null where id = pg_temp.id(1);
  if (select deleted_at from public.prayers where id = pg_temp.id(1)) is not null then
    raise exception 'No se puede sacar nada de la papelera';
  end if;
  update public.prayers set deleted_at = now() where id = pg_temp.id(1);
  if (select deleted_at from public.prayers where id = pg_temp.id(1)) is distinct from now() then
    raise exception 'Volver a borrar no empieza el plazo de cero';
  end if;
end $$;

-- ── Nadie con sesión puede vaciarla ni tocar los avisos ──────────────────

do $$
declare
  v_rol text;
begin
  foreach v_rol in array array['anon', 'authenticated'] loop
    if has_function_privilege(v_rol, 'public.fn_purgar_papelera(integer)', 'EXECUTE') then
      raise exception 'FALLO GRAVE: % puede purgar la papelera', v_rol;
    end if;
    if has_table_privilege(v_rol, 'public.purged_records', 'INSERT, UPDATE, DELETE, TRUNCATE') then
      raise exception 'FALLO GRAVE: % puede hacer que otro dispositivo borre algo', v_rol;
    end if;
  end loop;
  if not (select relrowsecurity and relforcerowsecurity from pg_class
           where oid = 'public.purged_records'::regclass) then
    raise exception 'FALLO GRAVE: purged_records no fuerza RLS';
  end if;
  if has_table_privilege('anon', 'public.purged_records', 'SELECT') then
    raise exception 'anon puede leer los avisos de purga';
  end if;
end $$;

-- ── Lo que hay antes de purgar ───────────────────────────────────────────
--
-- 1: vencida, con un avance y un memorial. 2: en la papelera desde hace 29
-- días. 3: vencida y sacada. 4: nunca se borró. 5: vencida.

update public.prayers set deleted_at = now() where id in (pg_temp.id(2), pg_temp.id(3));

insert into public.private_media
  (id, user_id, owner_type, owner_id, storage_path, encrypted_file_key, file_nonce, mime_type,
   file_size_bytes, content_hash, key_id, deleted_at)
select pg_temp.id(n), 'd0a00000-0000-4000-8000-000000000001', 'prayer', pg_temp.id(1),
       'd0a00000-0000-4000-8000-000000000001/' || pg_temp.id(n), 'clave', 'n', 'image/png',
       10, 'hash-' || n, gen_random_uuid(), case when n = 31 then now() end
  from generate_series(31, 32) n;

select set_config('request.jwt.claim.sub', 'e1a00000-0000-4000-8000-000000000002', false);
insert into public.journal_entries (id, user_id, entry_date, encrypted_payload, key_id, nonce)
values (pg_temp.id(41), 'e1a00000-0000-4000-8000-000000000002', current_date, 'criptograma',
        gen_random_uuid(), 'n');

reset role;

insert into storage.objects (bucket_id, name)
select 'archivos-privados', 'd0a00000-0000-4000-8000-000000000001/' || pg_temp.id(n)
  -- 33 no tiene ficha: es uno que todavía se está subiendo.
  from generate_series(31, 33) n;

-- Que pase el tiempo. Sin disparadores, porque impiden justo esto.
set session_replication_role = replica;
update public.prayers set deleted_at = now() - interval '30 days 1 minute'
 where id in (pg_temp.id(1), pg_temp.id(3), pg_temp.id(5));
update public.prayers set deleted_at = now() - interval '29 days 23 hours' where id = pg_temp.id(2);
update public.private_media set deleted_at = now() - interval '31 days' where id = pg_temp.id(31);
set session_replication_role = origin;
update public.prayers set deleted_at = null where id = pg_temp.id(3);

create temp table antes as
  select max(revision) as revision from public.sync_change_log;

-- ── Purgar ───────────────────────────────────────────────────────────────

set role service_role;
do $$
declare
  v record;
begin
  -- De una en una: lo que no quepa hoy se purga mañana.
  select * into v from public.fn_purgar_papelera(1);
  if v.purgados <> 2 or v.tablas_fallidas <> 0 then
    raise exception 'Con un máximo de 1 por tabla se han purgado % (% fallos)',
      v.purgados, v.tablas_fallidas;
  end if;
  select * into v from public.fn_purgar_papelera();
  if v.purgados <> 1 or v.tablas_fallidas <> 0 then
    raise exception 'No se ha purgado lo que faltaba (% / %)', v.purgados, v.tablas_fallidas;
  end if;
  select * into v from public.fn_purgar_papelera();
  if v.purgados <> 0 then
    raise exception 'Se ha purgado algo que no tocaba';
  end if;
end $$;
reset role;

do $$
begin
  if (select array_agg(id order by id) from public.prayers
       where user_id = 'd0a00000-0000-4000-8000-000000000001')
     is distinct from array[pg_temp.id(2), pg_temp.id(3), pg_temp.id(4)] then
    raise exception 'FALLO GRAVE: no quedan las peticiones que deberían quedar';
  end if;
  if exists (select 1 from public.prayer_updates where id = pg_temp.id(11)) then
    raise exception 'El avance de una petición purgada sigue ahí';
  end if;
  -- El recuerdo de lo que pasó es suyo aunque se borre lo que se pidió.
  if (select prayer_id from public.memorials where id = pg_temp.id(21)) is not null
     or not exists (select 1 from public.memorials where id = pg_temp.id(21)) then
    raise exception 'FALLO GRAVE: purgar una petición se ha llevado su memorial';
  end if;
  if not exists (select 1 from public.journal_entries where id = pg_temp.id(41)) then
    raise exception 'FALLO GRAVE: se ha purgado algo de otra persona';
  end if;
end $$;

-- ── Los demás dispositivos se enteran, y nadie más ───────────────────────

set role authenticated;
select set_config('request.jwt.claim.sub', 'd0a00000-0000-4000-8000-000000000001', false);
do $$
declare
  v_avisos text[];
begin
  select array_agg(entity_type || ':' || right(entity_id::text, 2) order by entity_type, entity_id)
    into v_avisos from public.purged_records;
  if v_avisos is distinct from
     array['prayer_updates:11', 'prayers:01', 'prayers:05', 'private_media:31'] then
    raise exception 'Los avisos no son los que tocan: %', v_avisos;
  end if;
end $$;
select set_config('request.jwt.claim.sub', 'e1a00000-0000-4000-8000-000000000002', false);
do $$
begin
  if exists (select 1 from public.purged_records) then
    raise exception 'FALLO GRAVE: se ve lo que ha purgado otra persona';
  end if;
end $$;
reset role;

do $$
begin
  -- Quien ya había leído hasta la última revisión tiene que verlos.
  if (select min(revision) from public.purged_records) <= (select revision from antes) then
    raise exception 'Un dispositivo al día no se enteraría de lo purgado';
  end if;
end $$;

-- ── El mismo dos veces ───────────────────────────────────────────────────
--
-- Vuelve desde un teléfono que llevaba meses sin conexión, y se borra otra vez.

do $$
declare
  v_antes bigint;
begin
  select revision into v_antes from public.purged_records where entity_id = pg_temp.id(5);
  insert into public.prayers (id, user_id, encrypted_payload, key_id, nonce)
  values (pg_temp.id(5), 'd0a00000-0000-4000-8000-000000000001', 'criptograma',
          gen_random_uuid(), 'n');
  delete from public.prayers where id = pg_temp.id(5);
  if (select revision from public.purged_records where entity_id = pg_temp.id(5)) <= v_antes then
    raise exception 'La segunda purga no se avisa';
  end if;
end $$;

-- ── Los archivos ─────────────────────────────────────────────────────────

do $$
declare
  v_archivos text[];
begin
  select array_agg(right(nombre, 2)) into v_archivos
    from public.fn_archivos_sin_cuenta() nombre
   where nombre like 'd0a00000%';
  -- 32 tiene su ficha y 33 puede estar subiéndose.
  if v_archivos is distinct from array['31'] then
    raise exception 'Los archivos por borrar no son los que tocan: %', v_archivos;
  end if;

  -- Si la ficha vuelve desde otro dispositivo, su archivo se vuelve a usar.
  insert into public.private_media
    (id, user_id, owner_type, owner_id, storage_path, encrypted_file_key, file_nonce, mime_type,
     file_size_bytes, content_hash, key_id)
  values (pg_temp.id(31), 'd0a00000-0000-4000-8000-000000000001', 'prayer', pg_temp.id(2),
          'd0a00000-0000-4000-8000-000000000001/' || pg_temp.id(31), 'clave', 'n', 'image/png',
          10, 'hash-31', gen_random_uuid());
  if exists (select 1 from public.fn_archivos_sin_cuenta() nombre where nombre like 'd0a00000%') then
    raise exception 'FALLO GRAVE: se borraría un archivo que se está usando';
  end if;
end $$;

-- ── Con la cuenta se va también esto ─────────────────────────────────────

do $$
begin
  delete from auth.users where id in
    ('d0a00000-0000-4000-8000-000000000001', 'e1a00000-0000-4000-8000-000000000002');
  if exists (select 1 from public.purged_records) then
    raise exception 'FALLO GRAVE: quedan avisos de una cuenta que ya no existe';
  end if;
end $$;

delete from storage.objects where name like 'd0a00000-0000-4000-8000-000000000001/%';
