-- Poner la Biblia Reina-Valera 1909 en la aplicación.
--
-- Cómo se usa (todo en la página de Supabase):
--   1. SQL Editor: pega este archivo entero y pulsa Run. Prepara una tabla vacía.
--   2. Table Editor › aaa_subir_biblia_aqui › Insert › Import data from CSV:
--      arrastra el archivo rv1909.csv, tal cual, sin abrirlo antes con Excel ni Numbers.
--   3. SQL Editor: pulsa Run otra vez.
-- Cada vez que se pulsa Run, abajo sale una línea que dice qué toca hacer.
--
-- Se puede repetir sin miedo: no duplica nada, no deja la Biblia a medias y, si ya está
-- bien puesta, no toca nada (los teléfonos que la tienen descargada no la vuelven a bajar).
-- La tabla de paso la crea este archivo y la borra él mismo al terminar.

do $carga$
declare
  -- Resumen del texto entero. Si cambia una sola letra por el camino, no coincide.
  c_huella   constant text := '4673d8d7fb6c952177caff9021b4a226';
  c_total    constant int  := 31102;
  v_id       uuid;
  v_llegados int;
  v_distintos int;
  v_huella   text;
  v_aviso    text;
begin
  -- ¿Está ya puesta, entera y sin una letra cambiada?
  select t.id into v_id
    from public.bible_translations t
   where t.code = 'rv1909' and t.is_active and t.offline_available
     and (select count(*) from public.bible_books b where b.translation_id = t.id) = 66
     and (select md5(string_agg(
                   v.book_code || ' ' || v.chapter_number || ':' || v.verse_number || ' ' || v.verse_text,
                   chr(10) order by v.book_code collate "C", v.chapter_number, v.verse_number))
            from public.bible_verses v where v.translation_id = t.id) = c_huella;

  if v_id is not null then
    drop table if exists public.aaa_subir_biblia_aqui;
    perform set_config('biblia.aviso', 'LISTO: la Biblia ya está puesta y completa. No hay que hacer nada más.', false);
    return;
  end if;

  -- La tabla de paso. Cerrada: solo se llega a ella desde este panel.
  if to_regclass('public.aaa_subir_biblia_aqui') is null then
    create table public.aaa_subir_biblia_aqui (libro text, capitulo int, versiculo int, texto text);
    alter table public.aaa_subir_biblia_aqui enable row level security;
    revoke all on public.aaa_subir_biblia_aqui from public, anon, authenticated;
  end if;

  select count(*) into v_llegados from public.aaa_subir_biblia_aqui;
  if v_llegados = 0 then
    perform set_config('biblia.aviso', 'AHORA SUBE EL TEXTO: Table Editor › aaa_subir_biblia_aqui › Insert › Import data from CSV › rv1909.csv. Después vuelve aquí y pulsa Run otra vez.', false);
    return;
  end if;

  -- Subirlo dos veces no estorba: las filas repetidas cuentan una.
  select count(*), md5(string_agg(libro || ' ' || capitulo || ':' || versiculo || ' ' || texto,
                                  chr(10) order by libro collate "C", capitulo, versiculo, texto collate "C"))
    into v_distintos, v_huella
    from (select distinct libro, capitulo, versiculo, texto from public.aaa_subir_biblia_aqui) d;

  if v_huella is distinct from c_huella then
    if v_distintos < c_total then
      v_aviso := format('FALTA TEXTO: han llegado %s versículos de %s. Si aún está subiendo, espera a que acabe y pulsa Run otra vez. Si se cortó, vuelve a subir rv1909.csv: lo repetido no estorba.', v_distintos, c_total);
    else
      truncate public.aaa_subir_biblia_aqui;
      v_aviso := 'EL TEXTO HA LLEGADO CAMBIADO. He vaciado la tabla de paso: vuelve a subir rv1909.csv tal cual, sin abrirlo antes con Excel ni Numbers, y pulsa Run otra vez.';
    end if;
    perform set_config('biblia.aviso', v_aviso || ' La Biblia de la aplicación no se ha tocado.', false);
    return;
  end if;

  -- La traducción, con su licencia.
  insert into public.bible_translations as t
    (id, code, name, language_code, publisher, license_type, license_reference,
     offline_available, audio_available, is_active)
  values
    ('710d4bd8-aeef-4e0b-8640-2094bcd732e3', 'rv1909', 'Reina-Valera 1909', 'es',
     'Dominio público. Texto digital de eBible.org', 'dominio_publico',
     'Dominio público: revisión de 1909 de la Biblia de Casiodoro de Reina (1569) y Cipriano de Valera (1602). '
     'Texto digital: https://ebible.org/details.php?id=spaRV1909 (módulo spaRV1909eb 2.60). '
     'Corregidas 18 erratas de la copia digital, quitadas las mayúsculas de imprenta con que empieza cada '
     'capítulo y puesta la numeración de versículos corriente en 22 capítulos.',
     true, false, true)
  on conflict (code) do update set
    name = excluded.name, language_code = excluded.language_code, publisher = excluded.publisher,
    license_type = excluded.license_type, license_reference = excluded.license_reference,
    offline_available = true, is_active = true
  where (t.name, t.language_code, t.publisher, t.license_type, t.license_reference, t.offline_available, t.is_active)
     is distinct from
        (excluded.name, excluded.language_code, excluded.publisher, excluded.license_type, excluded.license_reference, true, true);
  select id into strict v_id from public.bible_translations where code = 'rv1909';

  -- Los 66 libros.
  insert into public.bible_books as b
    (translation_id, book_code, book_name, testament, book_order, chapter_count)
  select v_id, l.codigo, l.nombre, case when l.orden <= 39 then 'antiguo' else 'nuevo' end, l.orden, l.capitulos
  from (values
    (1, 'GEN', 'Génesis', 50),
    (2, 'EXO', 'Éxodo', 40),
    (3, 'LEV', 'Levítico', 27),
    (4, 'NUM', 'Números', 36),
    (5, 'DEU', 'Deuteronomio', 34),
    (6, 'JOS', 'Josué', 24),
    (7, 'JDG', 'Jueces', 21),
    (8, 'RUT', 'Rut', 4),
    (9, '1SA', '1 Samuel', 31),
    (10, '2SA', '2 Samuel', 24),
    (11, '1KI', '1 Reyes', 22),
    (12, '2KI', '2 Reyes', 25),
    (13, '1CH', '1 Crónicas', 29),
    (14, '2CH', '2 Crónicas', 36),
    (15, 'EZR', 'Esdras', 10),
    (16, 'NEH', 'Nehemías', 13),
    (17, 'EST', 'Ester', 10),
    (18, 'JOB', 'Job', 42),
    (19, 'PSA', 'Salmos', 150),
    (20, 'PRO', 'Proverbios', 31),
    (21, 'ECC', 'Eclesiastés', 12),
    (22, 'SNG', 'Cantares', 8),
    (23, 'ISA', 'Isaías', 66),
    (24, 'JER', 'Jeremías', 52),
    (25, 'LAM', 'Lamentaciones', 5),
    (26, 'EZK', 'Ezequiel', 48),
    (27, 'DAN', 'Daniel', 12),
    (28, 'HOS', 'Oseas', 14),
    (29, 'JOL', 'Joel', 3),
    (30, 'AMO', 'Amós', 9),
    (31, 'OBA', 'Abdías', 1),
    (32, 'JON', 'Jonás', 4),
    (33, 'MIC', 'Miqueas', 7),
    (34, 'NAM', 'Nahúm', 3),
    (35, 'HAB', 'Habacuc', 3),
    (36, 'ZEP', 'Sofonías', 3),
    (37, 'HAG', 'Hageo', 2),
    (38, 'ZEC', 'Zacarías', 14),
    (39, 'MAL', 'Malaquías', 4),
    (40, 'MAT', 'Mateo', 28),
    (41, 'MRK', 'Marcos', 16),
    (42, 'LUK', 'Lucas', 24),
    (43, 'JHN', 'Juan', 21),
    (44, 'ACT', 'Hechos', 28),
    (45, 'ROM', 'Romanos', 16),
    (46, '1CO', '1 Corintios', 16),
    (47, '2CO', '2 Corintios', 13),
    (48, 'GAL', 'Gálatas', 6),
    (49, 'EPH', 'Efesios', 6),
    (50, 'PHP', 'Filipenses', 4),
    (51, 'COL', 'Colosenses', 4),
    (52, '1TH', '1 Tesalonicenses', 5),
    (53, '2TH', '2 Tesalonicenses', 3),
    (54, '1TI', '1 Timoteo', 6),
    (55, '2TI', '2 Timoteo', 4),
    (56, 'TIT', 'Tito', 3),
    (57, 'PHM', 'Filemón', 1),
    (58, 'HEB', 'Hebreos', 13),
    (59, 'JAS', 'Santiago', 5),
    (60, '1PE', '1 Pedro', 5),
    (61, '2PE', '2 Pedro', 3),
    (62, '1JN', '1 Juan', 5),
    (63, '2JN', '2 Juan', 1),
    (64, '3JN', '3 Juan', 1),
    (65, 'JUD', 'Judas', 1),
    (66, 'REV', 'Apocalipsis', 22)
  ) as l (orden, codigo, nombre, capitulos)
  on conflict (translation_id, book_code) do update set
    book_name = excluded.book_name, testament = excluded.testament,
    book_order = excluded.book_order, chapter_count = excluded.chapter_count
  where (b.book_name, b.testament, b.book_order, b.chapter_count)
     is distinct from (excluded.book_name, excluded.testament, excluded.book_order, excluded.chapter_count);

  -- Y los versículos: los que faltan se ponen, los que han cambiado se corrigen.
  insert into public.bible_verses as v
    (translation_id, book_code, chapter_number, verse_number, verse_text)
  select distinct v_id, libro, capitulo, versiculo, texto from public.aaa_subir_biblia_aqui
  on conflict (translation_id, book_code, chapter_number, verse_number) do update
    set verse_text = excluded.verse_text
  where v.verse_text is distinct from excluded.verse_text;

  -- Si algo no cuadra, se deshace todo lo de arriba.
  if (select count(*) from public.bible_verses where translation_id = v_id) <> c_total
     or (select count(*) from public.bible_books where translation_id = v_id) <> 66
     or exists (select 1 from public.bible_books b
                 where b.translation_id = v_id
                   and b.chapter_count <> (select count(distinct chapter_number) from public.bible_verses v
                                            where v.translation_id = v_id and v.book_code = b.book_code)) then
    raise exception 'La Biblia no ha quedado completa, así que no se ha guardado nada. Había otra Reina-Valera 1909 puesta de antes con libros o versículos de más.';
  end if;

  drop table public.aaa_subir_biblia_aqui;
  perform set_config('biblia.aviso', 'LISTO: la Biblia ya está en la aplicación.', false);
end
$carga$;

select current_setting('biblia.aviso') as que_hacer_ahora,
       (select count(*) from public.bible_books b
          join public.bible_translations t on t.id = b.translation_id where t.code = 'rv1909') as libros,
       (select count(*) from public.bible_verses v
          join public.bible_translations t on t.id = v.translation_id where t.code = 'rv1909') as versiculos;
