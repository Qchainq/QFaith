-- Migración 0029 — Que corregir un versículo llegue a los teléfonos que lo tienen.
--
-- Quien ha descargado una traducción la lee de su teléfono y no vuelve a pedirla. Una
-- vez al día pregunta por ella, y si `updated_at` ha cambiado la baja de nuevo. Para
-- que quien corrige no tenga que acordarse de nada, tocar los versículos o los libros
-- cambia también la fecha de su traducción.
--
-- Una vez por orden y no por fila: cargar una Biblia son más de treinta mil.
--
-- Compatible con cualquier versión de la aplicación. Para volver atrás: quitar los seis
-- disparadores y la función.

create function public.fn_anotar_correccion_biblica()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  update public.bible_translations set updated_at = now()
   where id in (select translation_id from tocadas);
  return null;
end
$$;

revoke all on function public.fn_anotar_correccion_biblica() from public, anon, authenticated;

create trigger bible_verses_correccion_alta after insert on public.bible_verses
  referencing new table as tocadas
  for each statement execute function public.fn_anotar_correccion_biblica();
create trigger bible_verses_correccion_cambio after update on public.bible_verses
  referencing new table as tocadas
  for each statement execute function public.fn_anotar_correccion_biblica();
create trigger bible_verses_correccion_baja after delete on public.bible_verses
  referencing old table as tocadas
  for each statement execute function public.fn_anotar_correccion_biblica();
create trigger bible_books_correccion_alta after insert on public.bible_books
  referencing new table as tocadas
  for each statement execute function public.fn_anotar_correccion_biblica();
create trigger bible_books_correccion_cambio after update on public.bible_books
  referencing new table as tocadas
  for each statement execute function public.fn_anotar_correccion_biblica();
create trigger bible_books_correccion_baja after delete on public.bible_books
  referencing old table as tocadas
  for each statement execute function public.fn_anotar_correccion_biblica();
