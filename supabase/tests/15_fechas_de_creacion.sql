-- Cuándo se escribió algo lo sabe el teléfono donde se escribió, no el servidor, que
-- solo sabe cuándo se subió. Todo lo que se sincroniza tiene que aceptar esa fecha y
-- devolverla: sin ella, en un teléfono nuevo una conversación saldría desordenada.

\set ON_ERROR_STOP on

do $$
declare
  v_tabla text;
begin
  for v_tabla in
    -- Primero cuáles son, y después sus permisos: preguntar por una columna en una tabla que
    -- no la tiene es un error. En un solo `where`, Postgres elige qué mira antes, y no
    -- siempre elige lo mismo: esta prueba fallaba unas veces sí y otras no.
    with sincronizadas as materialized (
      select c.table_name, format('%I.%I', c.table_schema, c.table_name) as tabla
        from information_schema.columns c
       where c.table_schema = 'public' and c.column_name = 'sync_revision'
    )
    select s.table_name
      from sincronizadas s
     where not (
       has_column_privilege('authenticated', s.tabla, 'created_at', 'insert')
       and has_column_privilege('authenticated', s.tabla, 'created_at', 'select')
       and has_column_privilege('authenticated', s.tabla, 'updated_at', 'select')
     )
  loop
    raise exception 'public.% no guarda o no devuelve cuándo se escribió', v_tabla;
  end loop;
end $$;

insert into auth.users (id, email) values
  ('f0a00000-0000-4000-8000-000000000001', 'fermina@ejemplo.invalid');

begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"f0a00000-0000-4000-8000-000000000001","role":"authenticated"}';

insert into public.prayers
  (id, user_id, encrypted_payload, encryption_version, key_id, nonce, created_at)
values
  ('f0b00000-0000-4000-8000-000000000001', 'f0a00000-0000-4000-8000-000000000001',
   'cifrado', 1, 'f0c00000-0000-4000-8000-000000000001', 'nonce', '2026-08-01T10:00:00.120Z');

do $$
begin
  if (select created_at from public.prayers
       where id = 'f0b00000-0000-4000-8000-000000000001') <> '2026-08-01T10:00:00.120Z' then
    raise exception 'La fecha en que se escribió no se ha conservado';
  end if;
end $$;
rollback;
