-- Migración 0040 — La Biblioteca de Vida, al día (Documento 11, módulo 6).
--
-- La Biblioteca se ordena sola en el teléfono y ya no guarda una ficha por cada cosa. En
-- `life_library_items` solo queda lo que la persona corrige: los temas que pone a mano, en
-- su sobre cifrado.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Un origen más: lo que se escribe al leer un plan.** Hasta ahora no salía en la
--    Biblioteca, y la tabla no lo admitía.
--
-- 2. **Cuando algo se borra del todo, sus temas también.** `source_id` no puede ser una clave
--    ajena, porque apunta a seis tablas distintas, y nadie recogía la ficha. Quedaría para
--    siempre un «esto trataba de…» de algo que su dueño quiso quitar. Se hace al purgar y no
--    al mandarlo a la papelera: quien lo recupera lo encuentra como lo tenía.
--
-- 3. **La ficha se borra como cualquier otra cosa purgada**, y por eso su propio disparador
--    (0022) avisa a los demás dispositivos.
--
-- Compatible con las versiones anteriores de la aplicación: solo admite un valor más. Para
-- volver atrás: `drop function public.fn_retirar_ficha_de_biblioteca() cascade`, y poner otra
-- vez la restricción de la 0009, que obliga a borrar antes las fichas de `lecturaDePlan`.

alter table public.life_library_items
  drop constraint life_library_origen_valido,
  add constraint life_library_origen_valido check (
    source_type in (
      'diario', 'oracion', 'habito', 'notaBiblica', 'memorial', 'notaSermon', 'lecturaDePlan'
    )
  );

create function public.fn_retirar_ficha_de_biblioteca()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  delete from public.life_library_items
   where user_id = old.user_id
     and source_type = tg_argv[0]
     and source_id = old.id;
  return null;
end
$$;

comment on function public.fn_retirar_ficha_de_biblioteca() is
  'Al purgar algo, se va también lo que la Biblioteca de Vida sabía de ello.';

revoke all on function public.fn_retirar_ficha_de_biblioteca() from public, anon, authenticated;

do $$
declare
  v_uno record;
begin
  for v_uno in
    select * from (values
      ('journal_entries', 'diario'),
      ('prayers', 'oracion'),
      ('memorials', 'memorial'),
      ('sermon_notes', 'notaSermon'),
      ('bible_notes', 'notaBiblica'),
      ('reading_progress', 'lecturaDePlan')
    ) as origenes (tabla, origen)
  loop
    execute format(
      'create trigger %I after delete on public.%I
         for each row execute function public.fn_retirar_ficha_de_biblioteca(%L)',
      v_uno.tabla || '_ficha', v_uno.tabla, v_uno.origen);

    -- Las que ya se quedaron sin su original. Solo si consta que se purgó: si no está puede
    -- ser también que todavía no ha subido.
    execute format(
      'delete from public.life_library_items ficha
        using public.purged_records purgado
        where ficha.source_type = %L
          and purgado.user_id = ficha.user_id
          and purgado.entity_type = %L
          and purgado.entity_id = ficha.source_id
          and not exists (select 1 from public.%I original
                           where original.id = ficha.source_id
                             and original.user_id = ficha.user_id)',
      v_uno.origen, v_uno.tabla, v_uno.tabla);
  end loop;
end
$$;
