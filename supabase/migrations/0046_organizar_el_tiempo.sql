-- Migración 0046 — Cómo organiza cada persona su tiempo.
--
-- Con qué horas cuenta, qué día descansa, las semanas que ha preparado y lo que más le
-- importa de un día. Lo demás de la agenda nueva —de qué es cada cosa, cuánto corre, cuánto
-- se tarda en llegar, a qué espera— no necesita nada aquí: va dentro de lo cifrado de
-- `agenda_items`, donde el servidor no lo ve.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Todo cifrado, y ninguna columna suelta**, como en las tres de la 0031. A qué hora se
--    levanta alguien, qué noche guarda para su familia y qué día no está son su vida. El
--    servidor solo sabe cuántas filas hay.
--
-- 2. **Una tabla para las tres cosas, y qué es cada fila va dentro.** Una columna `clase`
--    contaría quién prepara su semana y quién no.
--
-- 3. **El identificador lo calcula el teléfono con su clave**, el mismo en todos los de la
--    misma persona: dos sin conexión hablan de la misma semana y no de dos. Sin la clave no
--    se puede averiguar de qué semana es.
--
-- 4. **Con la clave de la agenda.** Quien puede leer una cosa necesita la otra, y otra clave
--    obligaría a repartirla a las cuentas que ya existen.
--
-- Compatible con las versiones anteriores de la aplicación, que no la conocen. Para volver
-- atrás: `drop table public.agenda_plans`, que borra el horario y las semanas de todos, y
-- ninguna de sus citas.

create table public.agenda_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,

  -- Las horas de cada día, la semana preparada o lo importante de un día.
  encrypted_payload text not null,
  encryption_version smallint not null default 1,
  key_id uuid not null,
  nonce text not null,
  content_hash text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version bigint not null default 1,
  last_modified_device_id uuid references public.devices (id) on delete set null,
  sync_revision bigint not null default 0,

  constraint agenda_plans_payload_no_vacio check (length(encrypted_payload) > 0),
  constraint agenda_plans_nonce_no_vacio check (length(nonce) > 0),
  constraint agenda_plans_version_positiva check (version >= 1),
  -- Los topes de la 0045, que solo se pusieron en lo que había.
  constraint agenda_plans_encrypted_payload_tope
    check (octet_length(encrypted_payload) <= 2000000),
  constraint agenda_plans_nonce_tope check (octet_length(nonce) <= 4000),
  constraint agenda_plans_content_hash_tope check (octet_length(content_hash) <= 4000)
);

comment on table public.agenda_plans is
  'Con qué horas cuenta alguien, las semanas que prepara y lo importante de sus días. Cifrado '
  'entero, también qué es cada fila. Solo lo lee su dueño: ni su iglesia ni la empresa.';

create index agenda_plans_user_revision_idx on public.agenda_plans (user_id, sync_revision);
create index agenda_plans_papelera_idx on public.agenda_plans (deleted_at) where deleted_at is not null;

create trigger agenda_plans_updated_at before update on public.agenda_plans
  for each row execute function public.fn_actualizar_updated_at();
create trigger agenda_plans_version before update on public.agenda_plans
  for each row execute function public.fn_incrementar_version();
create trigger agenda_plans_sync_log before insert or update on public.agenda_plans
  for each row execute function public.fn_registrar_cambio_sincronizacion();

-- Lo que se escribe cuenta en el tope del día (0045).
create trigger agenda_plans_medida before insert or update on public.agenda_plans
  for each row execute function public.fn_medir_lo_escrito();

-- La papelera, como en todas (0022). La purga encuentra la tabla por este último.
create trigger agenda_plans_papelera before insert or update on public.agenda_plans
  for each row execute function public.fn_fechar_papelera();
create trigger agenda_plans_purga after delete on public.agenda_plans
  for each row execute function public.fn_anotar_purga();

-- **No hay política para el liderazgo de la iglesia, y no debe añadirse ninguna.**
alter table public.agenda_plans enable row level security;
alter table public.agenda_plans force row level security;

create policy agenda_plans_lectura_propia on public.agenda_plans
  for select using (user_id = (select auth.uid()));
create policy agenda_plans_insercion_propia on public.agenda_plans
  for insert with check (user_id = (select auth.uid()));
create policy agenda_plans_actualizacion_propia on public.agenda_plans
  for update using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Un teléfono retirado no entra tampoco aquí (0024).
create policy dispositivo_autorizado on public.agenda_plans
  as restrictive for all to authenticated
  using ((select public.fn_dispositivo_autorizado()));

-- Sin `delete`: lo que se borra se marca (invariante 6). `anon`, nada.
revoke all on public.agenda_plans from anon, authenticated;
grant select, insert, update on public.agenda_plans to authenticated;
