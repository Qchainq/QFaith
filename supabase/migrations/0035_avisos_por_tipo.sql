-- Migración 0035 — Elegir los avisos por tipo (Documento 13, criterio 1).
--
-- Solo había un interruptor para todos. Quien quería los de su agenda y no los de sus
-- hábitos tenía que quitar el recordatorio a cada hábito, o quedarse sin ninguno.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Se guarda lo apagado, y no lo encendido.** Vacío es «nada apagado», que es como
--    está hoy todo el mundo: nadie nota el cambio. Y un tipo de aviso que se invente
--    mañana nace encendido, en vez de callado sin que nadie lo haya pedido.
--
-- 2. **Va aquí y no solo en el teléfono**, como lo demás de la 0020: quien los elige
--    espera encontrárselos igual al cambiar de dispositivo.
--
-- 3. **La lista es cerrada, y la de seguridad no está.** De que alguien ha entrado en tu
--    cuenta te enteras siempre. Son las categorías de `politica.ts`, también las que
--    todavía no avisan de nada: añadir una allí pide una migración que la añada aquí, y
--    hay una prueba que lo mira.
--
-- 4. **Qué revela.** Que a alguien no le interesan los avisos de oración, por ejemplo. No
--    dice nada de lo que escribe, y es menos que las horas de sus hábitos, que ya van en
--    claro para poder programarlos.
--
-- 5. **Nada de esto abre una puerta nueva.** La tabla ya tiene su RLS desde la 0004 y la
--    columna la hereda.
--
-- Compatible con las versiones anteriores de la aplicación: nombran sus columnas una a una
-- y esta no la conocen, así que ni la piden ni la pisan. Tampoco hace falta aplicarla antes
-- de publicar la nueva, que mientras no esté guarda lo elegido en el teléfono.
--
-- Reversión: `alter table public.user_settings drop column muted_notification_categories`.
-- Se lleva su restricción y lo que cada cual hubiera apagado: volverían a sonar todos.

alter table public.user_settings
  add column muted_notification_categories text[] not null default '{}';

alter table public.user_settings
  add constraint user_settings_apagados_validos
    check (
      muted_notification_categories <@ array[
        'habito', 'oracion', 'devocional', 'lectura', 'sermon', 'agenda',
        'evento', 'iglesia', 'respaldo', 'resumen', 'promocional'
      ]::text[]
      and array_position(muted_notification_categories, null) is null
      -- Una vez cada una como mucho. Sin tope cabría la misma repetida un millón de veces.
      and cardinality(muted_notification_categories) <= 11
    );

comment on column public.user_settings.muted_notification_categories is
  'Los tipos de aviso que la persona ha apagado. Vacío: ninguno. La seguridad no se puede apagar.';
