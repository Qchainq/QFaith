-- Migración 0025 — Buscar palabras en el texto bíblico (Documentos 10 y 12).
--
-- `bible_verses.search_vector` y su índice existen desde la 0008, pero nadie los
-- rellenaba: buscar no habría encontrado nada.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **La columna se calcula sola.** Quien carga una traducción no tiene que
--    acordarse de nada, y no puede quedar un versículo sin buscar.
--
-- 2. **Las mismas reglas que en el teléfono**: sin tildes ni mayúsculas, y por el
--    principio de cada palabra. Con la traducción descargada se busca allí, y no
--    puede salir otra cosa según haya o no conexión. Por eso no se usan las raíces
--    de cada idioma, que además dejarían fuera palabras como «no» o «yo».
--
-- 3. **Una función y no un filtro en la dirección.** Las direcciones quedan escritas
--    en los registros de acceso. Lo que alguien busca en la Biblia dice cómo está,
--    así que va en el cuerpo, y aquí no se guarda.
--
-- 4. **Se busca con los permisos de quien pregunta.** El texto es público, pero si un
--    día una traducción deja de serlo bastará con cambiar su política.
--
-- Reversión: `drop function public.buscar_versiculos`, y devolver `search_vector` a
-- una columna corriente. No contiene nada que no esté en `verse_text`.

-- Lo mismo que hace `palabrasDe` en el dispositivo.
create or replace function public.fn_texto_para_buscar(p_texto text)
returns text
language sql
immutable
strict
parallel safe
set search_path = pg_catalog, pg_temp
as $$
  select regexp_replace(normalize(lower(p_texto), nfd), '[\u0300-\u036f]', '', 'g');
$$;

-- No hay nada que perder: estaba vacía. Al quitarla se va también su índice.
alter table public.bible_verses drop column search_vector;
alter table public.bible_verses
  add column search_vector tsvector
  generated always as (to_tsvector('simple', public.fn_texto_para_buscar(verse_text))) stored;
create index bible_verses_busqueda_idx on public.bible_verses using gin (search_vector);

create or replace function public.buscar_versiculos(
  p_traduccion uuid,
  p_palabras text[],
  p_limite integer default 100
)
returns table (
  book_code varchar,
  chapter_number smallint,
  verse_number smallint,
  verse_text text
)
language plpgsql
stable
security invoker
set search_path = public, pg_temp
as $$
declare
  v_consulta tsquery;
begin
  -- Cada palabra va entre comillas: dentro, los signos de la consulta no significan
  -- nada. Las comillas y las barras, que sí, se quitan.
  select to_tsquery('simple', string_agg(quote_literal(limpia) || ':*', ' & '))
    into v_consulta
    from (
      select regexp_replace(public.fn_texto_para_buscar(palabra), '[''\\]', '', 'g') as limpia
        from unnest(p_palabras[1:10]) as palabra
    ) as palabras
   where limpia <> '';

  if v_consulta is null or numnode(v_consulta) = 0 then
    return;
  end if;

  return query
    select v.book_code, v.chapter_number, v.verse_number, v.verse_text
      from public.bible_verses v
      join public.bible_books b
        on b.translation_id = v.translation_id and b.book_code = v.book_code
     where v.translation_id = p_traduccion
       and v.search_vector @@ v_consulta
     order by b.book_order, v.chapter_number, v.verse_number
     limit least(greatest(coalesce(p_limite, 100), 1), 100);
end;
$$;

comment on function public.buscar_versiculos(uuid, text[], integer) is
  'Versículos con todas esas palabras. No guarda lo que se busca.';

revoke all on function public.buscar_versiculos(uuid, text[], integer) from public, anon;
grant execute on function public.buscar_versiculos(uuid, text[], integer) to authenticated;
