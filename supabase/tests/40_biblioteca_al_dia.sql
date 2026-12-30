-- La Biblioteca de Vida, al día (migración 0040).
--
-- Lo que se escribe al leer un plan también tiene su sitio, y de lo que se borra del todo no
-- queda ni de qué trataba. Rut y Noemí no se conocen. Datos ficticios (invariante 15).

\set ON_ERROR_STOP on

reset role;
select set_config('request.jwt.claims', '', false);

insert into auth.users (id, email) values
  ('40b10000-0000-4000-8000-000000000001', 'rut-40@ejemplo.invalid'),
  ('40b10000-0000-4000-8000-000000000002', 'noemi-40@ejemplo.invalid');

create function pg_temp.soy(p_quien int) returns void language sql as $$
  select set_config('request.jwt.claim.sub',
    '40b10000-0000-4000-8000-00000000000' || p_quien, false);
$$;
create function pg_temp.debe(p_que text, p_bien boolean) returns void
language plpgsql as $$
begin
  if p_bien is not true then
    raise exception 'No se cumple: %', p_que;
  end if;
end $$;

/** Una entrada del diario y los temas que se le pusieron. */
create function pg_temp.escribir_y_poner_temas(p_entrada uuid) returns void language sql as $$
  insert into public.journal_entries (id, user_id, entry_type, entry_date, encrypted_payload, key_id, nonce)
    values (p_entrada, auth.uid(), 'reflection', current_date, 'criptograma', gen_random_uuid(), 'n');
  insert into public.life_library_items
    (id, user_id, source_type, source_id, encrypted_payload, key_id, nonce)
    values ('40b10000-0000-4000-8000-0000000000f1', auth.uid(), 'diario', p_entrada,
            'criptograma', gen_random_uuid(), 'n');
$$;

set role authenticated;

-- ── De dónde puede ser una ficha ─────────────────────────────────────────

select pg_temp.soy(1);
insert into public.life_library_items
  (id, user_id, source_type, source_id, encrypted_payload, key_id, nonce)
  values ('40b10000-0000-4000-8000-0000000000f2', auth.uid(), 'lecturaDePlan',
          '40b10000-0000-4000-8000-0000000000d2', 'criptograma', gen_random_uuid(), 'n');

do $$
begin
  insert into public.life_library_items
    (user_id, source_type, source_id, encrypted_payload, key_id, nonce)
    values (auth.uid(), 'conversacion', gen_random_uuid(), 'criptograma', gen_random_uuid(), 'n');
  raise exception 'La Biblioteca admite fichas de cualquier cosa';
exception
  when check_violation then null;
end $$;

-- Nadie puede llamar a mano a lo que borra fichas.
do $$
begin
  if has_function_privilege('authenticated', 'public.fn_retirar_ficha_de_biblioteca()', 'execute')
     or has_function_privilege('anon', 'public.fn_retirar_ficha_de_biblioteca()', 'execute') then
    raise exception 'Se puede llamar desde fuera a lo que retira las fichas';
  end if;
end $$;

-- ── En la papelera se conserva, y al purgar se va ────────────────────────

select pg_temp.escribir_y_poner_temas('40b10000-0000-4000-8000-0000000000d1');
select pg_temp.soy(2);
select pg_temp.escribir_y_poner_temas('40b10000-0000-4000-8000-0000000000d3');

select pg_temp.soy(1);
update public.journal_entries set deleted_at = now()
 where id = '40b10000-0000-4000-8000-0000000000d1';
select pg_temp.debe('quien recupera algo de la papelera encuentra los temas que le puso',
  exists (select 1 from public.life_library_items
           where id = '40b10000-0000-4000-8000-0000000000f1' and deleted_at is null));

reset role;
-- Que pase el tiempo, solo para Rut. Sin disparadores, que lo impiden.
set session_replication_role = replica;
update public.journal_entries set deleted_at = now() - interval '31 days'
 where user_id = '40b10000-0000-4000-8000-000000000001';
set session_replication_role = origin;
do $$
begin
  if (select tablas_fallidas from public.fn_purgar_papelera()) <> 0 then
    raise exception 'La purga falla en alguna tabla';
  end if;
end $$;

set role authenticated;
select pg_temp.soy(1);
select pg_temp.debe('FALLO GRAVE: de algo purgado queda de qué trataba',
  not exists (select 1 from public.life_library_items
               where id = '40b10000-0000-4000-8000-0000000000f1'));
select pg_temp.debe('sus demás dispositivos se enteran de las dos cosas',
  (select count(*) = 2 from public.purged_records
    where (entity_type, entity_id) in (
      ('journal_entries', '40b10000-0000-4000-8000-0000000000d1'),
      ('life_library_items', '40b10000-0000-4000-8000-0000000000f1'))));
select pg_temp.debe('la ficha de otra cosa sigue ahí',
  exists (select 1 from public.life_library_items
           where id = '40b10000-0000-4000-8000-0000000000f2'));

select pg_temp.soy(2);
select pg_temp.debe('FALLO GRAVE: purgar lo de Rut se ha llevado lo de Noemí',
  exists (select 1 from public.life_library_items
           where id = '40b10000-0000-4000-8000-0000000000f1'));

-- ── Borrar la cuenta se lo lleva todo, sin tropezar ──────────────────────

reset role;
delete from auth.users where email in ('rut-40@ejemplo.invalid', 'noemi-40@ejemplo.invalid');
do $$
begin
  if exists (select 1 from public.life_library_items
              where user_id in ('40b10000-0000-4000-8000-000000000001',
                                '40b10000-0000-4000-8000-000000000002')) then
    raise exception 'Quedan fichas de la Biblioteca después de borrar la cuenta';
  end if;
end $$;
