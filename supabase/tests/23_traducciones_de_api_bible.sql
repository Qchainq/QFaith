-- Lo que hace la función Edge `Biblia` con el catálogo: poner traducciones de fuera, volver a
-- ponerlas sin duplicarlas y retirarlas sin borrarlas. Y que nadie más puede hacerlo.
-- Editorial y nombres inventados (invariante 15).

\set ON_ERROR_STOP on

begin;
set local role service_role;

-- Dos veces, como cada vez que se pone al día.
do $$
declare
  suya uuid;
  antes uuid;
begin
  for vez in 1..2 loop
    insert into public.bible_translations
      (code, name, language_code, publisher, license_type, license_reference,
       offline_available, audio_available, is_active)
    values ('1111111111111111-01', 'Ejemplo ' || vez, 'es', '© Ejemplo', 'licencia_comercial',
            null, false, false, vez = 2)
    on conflict (code) do update
      set name = excluded.name, is_active = excluded.is_active
    returning id into suya;
    if antes is not null and antes <> suya then
      raise exception 'Al ponerla al día es otra: se perderían las notas hechas en ella';
    end if;
    antes := suya;

    insert into public.bible_books
      (translation_id, book_code, book_name, testament, book_order, chapter_count)
    values (suya, 'RUT', 'Ejemplo', 'antiguo', 1, 4)
    on conflict (translation_id, book_code) do update set book_name = excluded.book_name;
  end loop;
end $$;

-- Con la sesión de una persona se ve si está puesta, y no se puede tocar.
set local role authenticated;
do $$
begin
  if not exists (select 1 from public.bible_translations where code = '1111111111111111-01') then
    raise exception 'Una traducción de API.Bible puesta no se ve';
  end if;
  begin
    update public.bible_translations set is_active = false where code = '1111111111111111-01';
    raise exception 'Una persona ha podido retirar una traducción';
  exception when insufficient_privilege then null;
  end;
end $$;

set local role service_role;
update public.bible_translations set is_active = false where code = '1111111111111111-01';

set local role authenticated;
do $$
begin
  if exists (select 1 from public.bible_translations where code = '1111111111111111-01') then
    raise exception 'Una traducción retirada se sigue viendo';
  end if;
end $$;

-- Sin sesión, ni verla: es como la función sabe si quien pregunta ha entrado.
set local role anon;
do $$
begin
  perform 1 from public.bible_translations;
  raise exception 'Se puede ver el catálogo sin haber entrado';
exception when insufficient_privilege then null;
end $$;
rollback;
