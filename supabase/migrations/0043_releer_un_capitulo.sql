-- Migración 0043 — Un capítulo se puede leer más de una vez (Documento 12, §21).
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Una fila por cada día que se leyó.** Había una por capítulo, y releerlo no se podía
--    apuntar: quien vuelve a Juan en enero ya lo tenía marcado desde marzo. Quitar la marca y
--    ponerla otra vez era la única manera, y borraba el día de antes. El día sale de
--    `created_at`, como hasta ahora: no hay columna nueva.
--
-- 2. **De un versículo guardado sigue habiendo uno.** Guardarlo dos veces no es nada distinto
--    de guardarlo una. El índice se queda solo para esos.
--
-- 3. **Que no haya dos del mismo día lo cuida la aplicación**, y no un índice: el servidor no
--    sabe en qué huso está cada quien, y no puede decir de qué día es una hora. El identificador
--    sale del capítulo y del día, así que dos teléfonos que lo marquen sin conexión suben la
--    misma fila.
--
-- Compatible con las versiones anteriores de la aplicación: nunca suben dos del mismo capítulo.
-- La nueva, sin esta migración, vería rechazada la segunda lectura.
--
-- Reversión: borrar las repetidas dejando la más reciente y volver a crear el índice de la 0018.

drop index public.bible_bookmarks_sin_duplicados_idx;

create unique index bible_bookmarks_sin_duplicados_idx
  on public.bible_bookmarks (user_id, translation_id, book_code, chapter_number, verse_number)
  where deleted_at is null and verse_number is not null;

comment on table public.bible_bookmarks is
  'Versículos guardados, y capítulos leídos si `verse_number` es nulo: uno por cada día que se '
  'leyó. Solo ubicación: no hay nada que cifrar porque la persona no escribe nada aquí.';
