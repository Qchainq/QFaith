-- Migración 0030 — La agenda: citas y tareas de la persona.
--
-- El Documento 12 no tenía dónde guardarlas: había hábitos, recordatorios de oración y
-- propósitos de un sermón, pero ninguna tabla para «Café con Marta el jueves a las 5».
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Una tabla para las dos cosas.** Una cita y una tarea tienen lo mismo —un título,
--    quizá un día, quizá una hora— y una se convierte en la otra con un toque. Cuál de
--    las dos es, va cifrado.
--
-- 2. **El día y la hora también van cifrados.** En otras tablas la fecha está en claro
--    porque algo del servidor la necesitaba. Aquí nada la necesita: avisa el teléfono. Y
--    un calendario sin títulos sigue contando la vida de alguien: a qué horas se reúne,
--    cada cuánto, qué noches no está en casa.
--
-- 3. **`completed_at` en claro.** Es el único dato suelto. Permite marcar una tarea en un
--    teléfono mientras se corrige en otro sin tener que elegir entre las dos versiones, y
--    no dice nada que no diga ya `updated_at`. De una tarea que se repite, qué días se
--    hizo va dentro de lo cifrado.
--
-- 4. **Sin relación con ninguna otra tabla.** Lo que viene de los hábitos, las oraciones,
--    los sermones y la iglesia se lee de donde está y se junta en el teléfono. Copiarlo
--    aquí sería tenerlo dos veces y que un día no dijeran lo mismo.
--
-- Compatible con las versiones anteriores de la aplicación, que no la conocen. Para
-- volver atrás: `drop table public.agenda_items`, que borra lo que cada cual haya apuntado.

create table public.agenda_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,

  -- Todo: qué es, el título, el día, la hora, el sitio, las personas, las notas, cuándo
  -- avisa y cómo se repite.
  encrypted_payload text not null,
  encryption_version smallint not null default 1,
  key_id uuid not null,
  nonce text not null,
  content_hash text,

  completed_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version bigint not null default 1,
  last_modified_device_id uuid references public.devices (id) on delete set null,
  sync_revision bigint not null default 0,

  constraint agenda_items_payload_no_vacio check (length(encrypted_payload) > 0),
  constraint agenda_items_nonce_no_vacio check (length(nonce) > 0),
  constraint agenda_items_version_positiva check (version >= 1)
);

comment on table public.agenda_items is
  'Citas y tareas de la persona. Cifradas enteras, también el día y la hora. Solo las lee '
  'su dueño: ni su iglesia ni la empresa.';

create index agenda_items_user_revision_idx on public.agenda_items (user_id, sync_revision);

create trigger agenda_items_updated_at
  before update on public.agenda_items
  for each row execute function public.fn_actualizar_updated_at();

create trigger agenda_items_version
  before update on public.agenda_items
  for each row execute function public.fn_incrementar_version();

create trigger agenda_items_sync_log
  before insert or update on public.agenda_items
  for each row execute function public.fn_registrar_cambio_sincronizacion();

-- ── La papelera, como en todas (0022) ────────────────────────────────────

create trigger agenda_items_papelera
  before insert or update on public.agenda_items
  for each row execute function public.fn_fechar_papelera();

create trigger agenda_items_purga
  after delete on public.agenda_items
  for each row execute function public.fn_anotar_purga();

create index agenda_items_papelera_idx
  on public.agenda_items (deleted_at) where deleted_at is not null;

-- ── Row Level Security ───────────────────────────────────────────────────
--
-- **No hay política para el liderazgo de la iglesia, y no debe añadirse ninguna.**

alter table public.agenda_items enable row level security;
alter table public.agenda_items force row level security;

create policy agenda_items_lectura_propia on public.agenda_items
  for select using (user_id = (select auth.uid()));
create policy agenda_items_insercion_propia on public.agenda_items
  for insert with check (user_id = (select auth.uid()));
create policy agenda_items_actualizacion_propia on public.agenda_items
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Un teléfono retirado no entra tampoco aquí (0024).
create policy dispositivo_autorizado on public.agenda_items
  as restrictive for all to authenticated
  using ((select public.fn_dispositivo_autorizado()));

-- Sin `delete`: lo que se borra se marca (invariante 6). `anon`, nada.
revoke all on public.agenda_items from anon, authenticated;
grant select, insert, update on public.agenda_items to authenticated;
