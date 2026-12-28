-- Buscar palabras en el texto bíblico (migración 0025).
--
-- Los versículos son inventados: el texto real depende de su licencia.

\set ON_ERROR_STOP on

reset role;
insert into auth.users (id, email) values
  ('12121212-1212-4212-8212-121212121212', 'lea@ejemplo.invalid');

insert into public.bible_translations
  (id, code, name, language_code, license_type, is_active)
values ('cccc0000-0000-4000-8000-000000000012', 'BUSCAR', 'Una', 'es', 'dominio_publico', true),
       ('cccc0000-0000-4000-8000-000000000013', 'OTRA', 'Otra', 'es', 'dominio_publico', true);

-- El segundo en leerse se inserta antes: el orden tiene que salir de la consulta.
insert into public.bible_books
  (translation_id, book_code, book_name, testament, book_order, chapter_count)
values ('cccc0000-0000-4000-8000-000000000012', 'JHN', 'Juan', 'nuevo', 43, 21),
       ('cccc0000-0000-4000-8000-000000000012', 'RUT', 'Rut', 'antiguo', 8, 4),
       ('cccc0000-0000-4000-8000-000000000013', 'RUT', 'Rut', 'antiguo', 8, 4);

insert into public.bible_verses
  (translation_id, book_code, chapter_number, verse_number, verse_text)
values ('cccc0000-0000-4000-8000-000000000012', 'JHN', 1, 2, 'La Oración del camino, y el pan.'),
       ('cccc0000-0000-4000-8000-000000000012', 'JHN', 1, 1, 'Camino con «oraciones» y sin prisa.'),
       ('cccc0000-0000-4000-8000-000000000012', 'RUT', 4, 1, 'El niño pidió pan en el camino.'),
       ('cccc0000-0000-4000-8000-000000000012', 'RUT', 4, 2, 'No hay nada más aquí.'),
       ('cccc0000-0000-4000-8000-000000000013', 'RUT', 1, 1, 'Otro camino.');

set role authenticated;
select set_config('request.jwt.claim.sub', '12121212-1212-4212-8212-121212121212', false);

create or replace function pg_temp.donde(p_palabras text[], p_limite integer default 100)
returns text language sql as $$
  select coalesce(string_agg(book_code || chapter_number || ':' || verse_number, ' ' order by n), '')
    from (
      select *, row_number() over () as n
        from public.buscar_versiculos('cccc0000-0000-4000-8000-000000000012', p_palabras, p_limite)
    ) as hallados;
$$;

do $$
declare
  caso record;
begin
  for caso in
    select * from (values
      -- Sin tildes ni mayúsculas, por el principio y en el orden en que se leen.
      ('por el principio', array['oracion'], 'JHN1:1 JHN1:2'),
      ('con tilde da lo mismo', array['ORACIÓN'], 'JHN1:1 JHN1:2'),
      ('no por la mitad', array['mino'], ''),
      ('orden de lectura', array['camino'], 'RUT4:1 JHN1:1 JHN1:2'),
      ('todas las palabras', array['cam', 'pan'], 'RUT4:1 JHN1:2'),
      ('la eñe', array['nino'], 'RUT4:1'),
      ('palabras corrientes', array['no', 'nada'], 'RUT4:2'),
      ('nada que buscar', array[]::text[], ''),
      ('solo signos', array['''', '\'], ''),
      ('sin palabras', null::text[], ''),
      -- Los signos de la consulta se buscan como texto: ni valen ni rompen nada.
      ('signos', array['camino | prisa'], ''),
      ('comillas', array['cam'':* | ''prisa'], ''),
      ('negación', array['!camino'], 'RUT4:1 JHN1:1 JHN1:2')
    ) as c (que, palabras, esperado)
  loop
    if pg_temp.donde(caso.palabras) is distinct from caso.esperado then
      raise exception 'Buscar «%»: salió «%» y se esperaba «%»',
        caso.que, pg_temp.donde(caso.palabras), caso.esperado;
    end if;
  end loop;

  if pg_temp.donde(array['camino'], 1) <> 'RUT4:1' then
    raise exception 'El límite no se respeta';
  end if;
  if pg_temp.donde(array['camino'], 0) <> 'RUT4:1' or pg_temp.donde(array['camino'], null) = '' then
    raise exception 'Un límite que no vale no puede dejar la búsqueda sin nada';
  end if;
end $$;

-- Sin haber entrado no se busca.
reset role;
set role anon;
do $$
begin
  perform public.buscar_versiculos('cccc0000-0000-4000-8000-000000000012', array['camino'], 1);
  raise exception 'Se puede buscar sin sesión';
exception when insufficient_privilege then null;
end $$;
reset role;
