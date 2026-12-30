-- Migración 0037 — Planes de lectura a medida, y el aviso de cada plan.
--
-- Hasta ahora un plan solo podía ser del catálogo. Quien quiere leer la Biblia en un año, o
-- Romanos en dos semanas, elige qué leer, a qué ritmo y qué días, y el plan se hace en su
-- teléfono. Falta dónde guardarlo.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Es una inscripción sin `plan_id`, y no una tabla nueva.** El plan es de quien lo
--    hizo y de nadie más: con ponerlo en su inscripción no hace falta nada en el catálogo.
--    Avanzar, pausarlo, dejarlo, repetirlo y escribir cada día es lo mismo que ya había,
--    con sus políticas, su papelera y su purga.
--
-- 2. **Cómo se llama, qué se lee, cuándo y a qué hora avisa va cifrado.** Que alguien esté
--    leyendo Lamentaciones, o que haya llamado a su plan «Para salir de esta», cuenta algo
--    de él. En claro queda lo mismo que en los demás: por qué lectura va, si está en marcha
--    y cuándo lo empezó. Y que es a medida, que es lo que dice no tener `plan_id`.
--
-- 3. **En los del catálogo el sobre es opcional.** Lleva los días y la hora del aviso, que
--    dicen a qué horas está alguien en su casa. Qué plan sigue ya estaba en claro.
--
-- 4. **Uno a medida sin sobre no se admite.** Sería un plan que no dice qué hay que leer, y
--    no habría de dónde sacarlo. Por lo mismo, un sobre sin su clave o su nonce tampoco: no
--    se podría volver a abrir (como la 0017 en `reading_progress`).
--
-- 5. **Se pueden llevar varios a medida a la vez.** El índice que deja una sola inscripción
--    viva por plan no cuenta los nulos, así que sigue valiendo sin tocarlo: es para los del
--    catálogo. Que un mismo plan no se empiece dos veces lo cuida el teléfono, con
--    identificadores que salen iguales en todos los de la persona.
--
-- Compatible con las versiones anteriores de la aplicación. Nombran sus columnas una a una:
-- ni piden las nuevas ni las pisan al cambiar por dónde se va. Uno a medida no lo enseñan,
-- porque no sabrían qué es, y no se les estropea nada. Tampoco hace falta aplicarla antes de
-- publicar la nueva: mientras no esté, lo hecho a medida espera en el teléfono y lo demás
-- se sigue sincronizando.
--
-- Reversión. **El servidor pierde los planes a medida y lo que cada cual haya escrito al
-- leerlos**: sin `plan_id` no caben en la tabla de antes. En los teléfonos siguen, y para eso
-- se borran sin avisar de que se han purgado: con el aviso los quitarían ellos también.
--
--     begin;
--     alter table public.user_reading_plans disable trigger user_reading_plans_purga;
--     alter table public.reading_progress disable trigger reading_progress_purga;
--     delete from public.user_reading_plans where plan_id is null;
--     alter table public.user_reading_plans enable trigger user_reading_plans_purga;
--     alter table public.reading_progress enable trigger reading_progress_purga;
--     alter table public.user_reading_plans
--       drop constraint user_reading_plans_sobre_completo,
--       drop constraint user_reading_plans_que_se_lee,
--       drop column encrypted_payload,
--       drop column encryption_version,
--       drop column key_id,
--       drop column nonce,
--       drop column content_hash,
--       alter column plan_id set not null;
--     commit;

alter table public.user_reading_plans
  alter column plan_id drop not null,
  add column encrypted_payload text,
  add column encryption_version smallint not null default 1,
  add column key_id uuid,
  add column nonce text,
  add column content_hash text,
  add constraint user_reading_plans_sobre_completo check (
    encrypted_payload is null or (key_id is not null and nonce is not null and length(nonce) > 0)
  ),
  add constraint user_reading_plans_que_se_lee check (
    plan_id is not null or encrypted_payload is not null
  );

comment on table public.user_reading_plans is
  'Dónde va cada persona en un plan, del catálogo o hecho a medida. Sin racha, sin días '
  'perdidos y sin porcentaje: no hay columna con la que calcularlos (invariante 12).';
comment on column public.user_reading_plans.plan_id is
  'El plan del catálogo. Nulo si es a medida: entonces qué se lee va en el sobre.';
comment on column public.user_reading_plans.encrypted_payload is
  'Cifrado en el teléfono. En uno a medida, su nombre, sus lecturas, sus días y su aviso. En '
  'uno del catálogo, los días y el aviso, o nulo si no se han elegido.';
