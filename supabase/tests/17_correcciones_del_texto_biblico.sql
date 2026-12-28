-- Tocar el texto de una traducción cambia su fecha, y solo la suya: es lo que hace que
-- los teléfonos que la tienen la bajen de nuevo. Texto inventado (invariante 15).

\set ON_ERROR_STOP on

create function pg_temp.exigir_anotada(p_que text, p_orden text) returns void
language plpgsql as $$
begin
  alter table public.bible_translations disable trigger bible_translations_updated_at;
  update public.bible_translations set updated_at = '2020-01-01Z'
   where code in ('CORR1', 'CORR2');
  alter table public.bible_translations enable trigger bible_translations_updated_at;
  execute p_orden;
  if (select updated_at from public.bible_translations where code = 'CORR1') = '2020-01-01Z' then
    raise exception '%: los teléfonos no se enterarían', p_que;
  end if;
  if (select updated_at from public.bible_translations where code = 'CORR2') <> '2020-01-01Z' then
    raise exception '%: se bajaría de nuevo una traducción que no ha cambiado', p_que;
  end if;
end $$;

begin;
insert into public.bible_translations (id, code, name, language_code, license_type) values
  ('c0110000-0000-4000-8000-000000000001', 'CORR1', 'Ejemplo uno', 'es', 'dominio_publico'),
  ('c0110000-0000-4000-8000-000000000002', 'CORR2', 'Ejemplo dos', 'es', 'dominio_publico');

select pg_temp.exigir_anotada('Un libro nuevo', $q$
  insert into public.bible_books
    (translation_id, book_code, book_name, testament, book_order, chapter_count)
  values ('c0110000-0000-4000-8000-000000000001', 'RUT', 'Ejemplo', 'antiguo', 8, 4) $q$);
select pg_temp.exigir_anotada('Un libro corregido',
  $q$ update public.bible_books set book_name = 'Otro' where book_code = 'RUT'
       and translation_id = 'c0110000-0000-4000-8000-000000000001' $q$);
select pg_temp.exigir_anotada('Un versículo nuevo', $q$
  insert into public.bible_verses
    (translation_id, book_code, chapter_number, verse_number, verse_text)
  values ('c0110000-0000-4000-8000-000000000001', 'RUT', 1, 1, 'Texto de ejemplo.') $q$);
select pg_temp.exigir_anotada('Un versículo corregido',
  $q$ update public.bible_verses set verse_text = 'Texto corregido.'
       where translation_id = 'c0110000-0000-4000-8000-000000000001' $q$);
select pg_temp.exigir_anotada('Un versículo quitado',
  $q$ delete from public.bible_verses
       where translation_id = 'c0110000-0000-4000-8000-000000000001' $q$);
select pg_temp.exigir_anotada('Un libro quitado',
  $q$ delete from public.bible_books
       where translation_id = 'c0110000-0000-4000-8000-000000000001' $q$);

-- Y quitar la traducción entera sigue siendo una sola orden.
insert into public.bible_verses
  (translation_id, book_code, chapter_number, verse_number, verse_text)
values ('c0110000-0000-4000-8000-000000000001', 'RUT', 1, 1, 'Texto de ejemplo.');
delete from public.bible_translations where code = 'CORR1';
rollback;
