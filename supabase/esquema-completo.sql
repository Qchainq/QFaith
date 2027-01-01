-- ═══════════════════════════════════════════════════════════════════════
-- QFaith · Esquema completo
--
-- ARCHIVO GENERADO. No lo edites: se regenera desde supabase/migrations/.
-- Concatenación de todos los archivos de supabase/migrations/ en orden.
--
-- No incluye supabase/tests/00_sustituto_auth.sql, que solo sirve para
-- ejecutar las migraciones en un PostgreSQL local: en Supabase, el esquema
-- `auth` y la función `auth.uid()` los proporciona la propia plataforma.
-- ═══════════════════════════════════════════════════════════════════════

-- ───────────────────────────────────────────────────────────
-- 0001_extensiones_y_enums.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0001 — Extensiones, enumeraciones y utilidades comunes.
--
-- Fase 1. Base sobre la que se apoyan las demás migraciones.
-- Documento 12: todos los identificadores son UUID y todas las fechas van en
-- UTC (TIMESTAMPTZ).

create extension if not exists "pgcrypto";

-- ── Enumeraciones (Documento 12) ─────────────────────────────────────────

create type public.account_status as enum ('active', 'suspended', 'pending_deletion', 'deleted');

create type public.device_status as enum ('active', 'revoked', 'lost', 'inactive');

create type public.visibility_level as enum ('private', 'trusted_person', 'group', 'church');

create type public.sync_operation as enum ('create', 'update', 'delete');

create type public.sync_status as enum ('pending', 'processing', 'synced', 'failed', 'conflict');

create type public.prayer_status as enum ('active', 'answered', 'archived');

create type public.habit_frequency as enum ('daily', 'weekly', 'monthly', 'custom');

create type public.journal_type as enum (
  'reflection',
  'testimony',
  'learning',
  'gratitude',
  'dream',
  'private_confession',
  'general'
);

create type public.church_role as enum (
  'visitor',
  'member',
  'mentor',
  'leader',
  'pastor',
  'administrator'
);

create type public.notification_channel as enum ('push', 'email', 'local');

-- ── Secuencia de revisiones de sincronización ────────────────────────────
--
-- Los clientes piden los cambios posteriores a una revisión concreta,
-- siempre filtrando por su propio usuario. Basta con que la secuencia sea
-- monótona: si lo es globalmente, también lo es dentro de cada usuario. Se
-- usa una secuencia global en lugar de un contador por usuario para evitar
-- que dos dispositivos del mismo usuario compitan por bloquear la misma
-- fila al escribir a la vez. Los huecos en la numeración de un usuario son
-- esperables y no afectan a la sincronización incremental.
create sequence public.sync_revision_seq as bigint start 1;

-- ── Utilidades ───────────────────────────────────────────────────────────

-- Mantiene updated_at y evita que el cliente lo falsee.
create or replace function public.fn_actualizar_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Incrementa `version` en cada modificación real. Es lo que permite detectar
-- conflictos entre dispositivos (Documento 7).
create or replace function public.fn_incrementar_version()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' then
    new.version := old.version + 1;
  end if;
  return new;
end;
$$;

comment on sequence public.sync_revision_seq is
  'Revisión monótona global usada como cursor de sincronización incremental.';

-- ───────────────────────────────────────────────────────────
-- 0002_identidad_y_claves.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0002 — Identidad, dispositivos y claves.
--
-- Ninguna de estas tablas guarda una clave en claro. `user_key_envelopes` y
-- `recovery_configurations` contienen exclusivamente material ya cifrado en
-- el dispositivo: el servidor no puede abrirlo (Documento 5).

-- ── profiles ─────────────────────────────────────────────────────────────

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  avatar_path text,
  language_code varchar(10) not null default 'es',
  timezone text not null default 'UTC',
  country_code varchar(2),
  birth_year smallint,
  account_status public.account_status not null default 'active',
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint profiles_birth_year_valido
    check (birth_year is null or birth_year between 1900 and extract(year from now())::int),
  constraint profiles_language_code_soportado
    check (language_code in ('es', 'en'))
);

comment on table public.profiles is
  'Datos generales del usuario. Nunca contiene información espiritual privada.';
comment on column public.profiles.birth_year is
  'Solo el año: no se almacena la fecha completa porque no hace falta.';

create index profiles_account_status_idx on public.profiles (account_status);
create index profiles_created_at_idx on public.profiles (created_at);

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.fn_actualizar_updated_at();

-- ── user_settings ────────────────────────────────────────────────────────

create table public.user_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  theme varchar(20) not null default 'system',
  accent_preference varchar(30),
  font_scale numeric(3, 2) not null default 1.00,
  bible_translation_id uuid,
  notifications_enabled boolean not null default true,
  -- La analítica está desactivada por defecto: privacidad por defecto.
  analytics_enabled boolean not null default false,
  biometric_lock_enabled boolean not null default false,
  auto_lock_seconds integer not null default 60,
  cloud_backup_enabled boolean not null default true,
  wifi_only_downloads boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_settings_theme_valido check (theme in ('system', 'light', 'dark')),
  constraint user_settings_font_scale_valido check (font_scale between 0.80 and 2.00),
  constraint user_settings_auto_lock_valido check (auto_lock_seconds between 0 and 3600)
);

comment on table public.user_settings is
  'Preferencias del usuario. Nunca contiene PIN, claves ni secretos.';

create trigger user_settings_updated_at
  before update on public.user_settings
  for each row execute function public.fn_actualizar_updated_at();

-- ── devices ──────────────────────────────────────────────────────────────

create table public.devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  device_public_id text not null,
  device_name text,
  platform varchar(20) not null,
  os_version text,
  app_version text,
  -- Clave pública del dispositivo. Sirve para entregarle claves cifradas sin
  -- que pasen en claro por el servidor.
  public_key text,
  status public.device_status not null default 'active',
  last_seen_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint devices_unico_por_usuario unique (user_id, device_public_id),
  constraint devices_platform_valida check (platform in ('ios', 'android', 'web')),
  constraint devices_revocado_con_fecha
    check ((status <> 'revoked') or (revoked_at is not null))
);

comment on table public.devices is
  'Dispositivos autorizados. Nunca se almacenan identificadores publicitarios.';

create index devices_user_id_idx on public.devices (user_id);
create index devices_status_idx on public.devices (user_id, status);
create index devices_last_seen_idx on public.devices (user_id, last_seen_at desc);

create trigger devices_updated_at
  before update on public.devices
  for each row execute function public.fn_actualizar_updated_at();

-- ── user_key_envelopes ───────────────────────────────────────────────────

create table public.user_key_envelopes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  device_id uuid references public.devices (id) on delete set null,
  key_id uuid not null,
  key_type varchar(30) not null,
  -- Siempre material envuelto. Que aquí llegue una clave en claro sería un
  -- fallo grave: el servidor no debe poder descifrar nada.
  encrypted_key text not null,
  encryption_method varchar(50) not null,
  key_version smallint not null default 1,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  constraint user_key_envelopes_key_type_valido
    check (key_type in ('contenido', 'maestra_envuelta', 'dispositivo')),
  constraint user_key_envelopes_unico unique (user_id, key_id, device_id)
);

comment on table public.user_key_envelopes is
  'Contenedores de claves ya cifradas. La empresa no puede abrirlos.';

create index user_key_envelopes_user_id_idx on public.user_key_envelopes (user_id);
create index user_key_envelopes_device_id_idx on public.user_key_envelopes (device_id);
create index user_key_envelopes_key_id_idx on public.user_key_envelopes (user_id, key_id);

-- ── recovery_configurations ──────────────────────────────────────────────

create table public.recovery_configurations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  recovery_method varchar(30) not null default 'frase',
  -- Clave maestra envuelta con una clave derivada de la frase de
  -- recuperación. Sin la frase, esto es indescifrable.
  encrypted_recovery_envelope text not null,
  recovery_nonce text not null,
  kdf_algorithm varchar(30) not null,
  kdf_parameters jsonb not null,
  recovery_version smallint not null default 1,
  configured_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint recovery_configurations_metodo_valido check (recovery_method in ('frase')),
  constraint recovery_configurations_kdf_valido check (kdf_algorithm in ('argon2id')),
  -- Los parámetros no son secretos, pero deben validarse: un cliente
  -- malicioso no puede rebajarlos para debilitar el sobre de otro.
  constraint recovery_configurations_kdf_parametros_minimos check (
    (kdf_parameters ->> 'memoriaKiB')::int >= 19456
    and (kdf_parameters ->> 'iteraciones')::int >= 2
    and (kdf_parameters ->> 'paralelismo')::int >= 1
    and length(kdf_parameters ->> 'salBase64') >= 16
  )
);

comment on table public.recovery_configurations is
  'Solo el contenedor cifrado y los parámetros de derivación. Nunca la frase.';

create trigger recovery_configurations_updated_at
  before update on public.recovery_configurations
  for each row execute function public.fn_actualizar_updated_at();

-- ── account_deletion_requests ────────────────────────────────────────────

create table public.account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  requested_at timestamptz not null default now(),
  scheduled_for timestamptz not null,
  cancelled_at timestamptz,
  completed_at timestamptz,
  status varchar(20) not null default 'pendiente',
  constraint account_deletion_requests_status_valido
    check (status in ('pendiente', 'cancelada', 'completada')),
  -- Periodo de cancelación: el borrado nunca es inmediato.
  constraint account_deletion_requests_periodo_gracia
    check (scheduled_for > requested_at)
);

create unique index account_deletion_requests_una_activa
  on public.account_deletion_requests (user_id)
  where status = 'pendiente';

-- ───────────────────────────────────────────────────────────
-- 0003_contenido_privado_y_sincronizacion.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0003 — Contenido privado y sincronización.
--
-- `journal_entries` es la tabla privada de referencia de la Fase 1: sobre
-- ella se demuestra el criterio de salida (crear, cifrar, sincronizar y
-- restaurar un registro entre dos dispositivos). Las demás tablas de
-- contenido de la Fase 2 seguirán exactamente este mismo patrón.

-- ── journal_entries ──────────────────────────────────────────────────────

create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  entry_type public.journal_type not null default 'general',
  entry_date date not null,

  -- El servidor no interpreta nada de esto. Título, contenido y etiquetas
  -- privadas viajan dentro de encrypted_payload.
  encrypted_payload text not null,
  encryption_version smallint not null default 1,
  key_id uuid not null,
  nonce text not null,
  content_hash text,

  is_favorite boolean not null default false,
  -- Modo Arca: exige autenticación adicional en el cliente. El servidor no
  -- puede distinguir el contenido de una confesión privada del resto.
  is_ark_protected boolean not null default false,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version bigint not null default 1,
  last_modified_device_id uuid references public.devices (id) on delete set null,
  sync_revision bigint not null default 0,

  constraint journal_entries_payload_no_vacio check (length(encrypted_payload) > 0),
  constraint journal_entries_nonce_no_vacio check (length(nonce) > 0),
  constraint journal_entries_version_positiva check (version >= 1)
);

comment on table public.journal_entries is
  'Diario espiritual. Contenido cifrado en el dispositivo; el servidor solo ve el sobre.';
comment on column public.journal_entries.content_hash is
  'HMAC con clave derivada del usuario, no un hash simple: el servidor no puede confirmar hipótesis sobre el contenido.';

create index journal_entries_user_fecha_idx
  on public.journal_entries (user_id, entry_date desc)
  where deleted_at is null;
create index journal_entries_user_tipo_idx
  on public.journal_entries (user_id, entry_type)
  where deleted_at is null;
create index journal_entries_user_actualizado_idx
  on public.journal_entries (user_id, updated_at desc);
create index journal_entries_user_revision_idx
  on public.journal_entries (user_id, sync_revision);
-- Índice de la papelera: sirve para el purgado a los 30 días.
create index journal_entries_papelera_idx
  on public.journal_entries (deleted_at)
  where deleted_at is not null;

create trigger journal_entries_updated_at
  before update on public.journal_entries
  for each row execute function public.fn_actualizar_updated_at();

create trigger journal_entries_version
  before update on public.journal_entries
  for each row execute function public.fn_incrementar_version();

-- ── sync_change_log ──────────────────────────────────────────────────────

create table public.sync_change_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  entity_type varchar(40) not null,
  entity_id uuid not null,
  operation public.sync_operation not null,
  revision bigint not null,
  device_id uuid references public.devices (id) on delete set null,
  changed_at timestamptz not null default now()
);

comment on table public.sync_change_log is
  'Solo identificadores, operación y revisión. Nunca contenido privado.';

create index sync_change_log_user_revision_idx on public.sync_change_log (user_id, revision);
create index sync_change_log_user_changed_idx on public.sync_change_log (user_id, changed_at desc);

-- Registra el cambio y sella la revisión en la propia fila. Es SECURITY
-- DEFINER porque el usuario no debe poder escribir en la bitácora a mano:
-- solo el trigger la alimenta.
create or replace function public.fn_registrar_cambio_sincronizacion()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_revision bigint;
  v_operacion public.sync_operation;
  v_fila record;
begin
  v_revision := nextval('public.sync_revision_seq');
  v_fila := coalesce(new, old);

  if tg_op = 'INSERT' then
    v_operacion := 'create';
  elsif tg_op = 'DELETE' then
    v_operacion := 'delete';
  elsif new.deleted_at is not null and old.deleted_at is null then
    -- El borrado normal es lógico: se propaga como delete para que los otros
    -- dispositivos lo retiren de su vista.
    v_operacion := 'delete';
  else
    v_operacion := 'update';
  end if;

  insert into public.sync_change_log (user_id, entity_type, entity_id, operation, revision, device_id)
  values (
    v_fila.user_id,
    tg_table_name,
    v_fila.id,
    v_operacion,
    v_revision,
    v_fila.last_modified_device_id
  );

  if tg_op = 'DELETE' then
    return old;
  end if;

  new.sync_revision := v_revision;
  return new;
end;
$$;

create trigger journal_entries_sync_log
  before insert or update on public.journal_entries
  for each row execute function public.fn_registrar_cambio_sincronizacion();

-- ── sync_conflicts ───────────────────────────────────────────────────────

create table public.sync_conflicts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  entity_type varchar(40) not null,
  entity_id uuid not null,
  local_version bigint not null,
  remote_version bigint not null,
  -- Las dos versiones en conflicto se conservan cifradas hasta que el
  -- usuario decide. Nunca se sobrescribe en silencio (Documento 7).
  encrypted_local_snapshot text,
  encrypted_remote_snapshot text,
  status varchar(20) not null default 'pendiente',
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  constraint sync_conflicts_status_valido
    check (status in ('pendiente', 'resuelto_local', 'resuelto_remoto', 'resuelto_fusion')),
  constraint sync_conflicts_resuelto_con_fecha
    check ((status = 'pendiente') or (resolved_at is not null))
);

create index sync_conflicts_user_pendientes_idx
  on public.sync_conflicts (user_id)
  where status = 'pendiente';

-- ── audit_events ─────────────────────────────────────────────────────────

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  device_id uuid references public.devices (id) on delete set null,
  event_type varchar(50) not null,
  severity varchar(20) not null default 'info',
  metadata jsonb not null default '{}'::jsonb,
  -- La IP se guarda como hash: sirve para detectar accesos sospechosos sin
  -- conservar un dato personal en claro.
  ip_hash text,
  created_at timestamptz not null default now(),
  constraint audit_events_severity_valida check (severity in ('info', 'aviso', 'error', 'critico'))
);

comment on table public.audit_events is
  'Errores, accesos y eventos críticos. Nunca contenido espiritual, claves ni tokens.';

create index audit_events_user_idx on public.audit_events (user_id, created_at desc);
create index audit_events_tipo_idx on public.audit_events (event_type, created_at desc);

-- ───────────────────────────────────────────────────────────
-- 0004_politicas_rls.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0004 — Row Level Security.
--
-- Regla base: un usuario solo alcanza las filas cuyo user_id coincide con
-- auth.uid(). No existe ninguna política que permita a líderes, pastores,
-- mentores ni administradores leer contenido privado, y no debe añadirse
-- ninguna (Documento 12).
--
-- RLS se activa en todas las tablas y además con `force`, de modo que ni
-- siquiera el propietario de las tablas las lea sin política. El acceso
-- administrativo legítimo pasa por la clave de servicio, que salta RLS de
-- forma explícita y auditada.

alter table public.profiles enable row level security;
alter table public.profiles force row level security;
alter table public.user_settings enable row level security;
alter table public.user_settings force row level security;
alter table public.devices enable row level security;
alter table public.devices force row level security;
alter table public.user_key_envelopes enable row level security;
alter table public.user_key_envelopes force row level security;
alter table public.recovery_configurations enable row level security;
alter table public.recovery_configurations force row level security;
alter table public.journal_entries enable row level security;
alter table public.journal_entries force row level security;
alter table public.sync_change_log enable row level security;
alter table public.sync_change_log force row level security;
alter table public.sync_conflicts enable row level security;
alter table public.sync_conflicts force row level security;
alter table public.audit_events enable row level security;
alter table public.audit_events force row level security;
alter table public.account_deletion_requests enable row level security;
alter table public.account_deletion_requests force row level security;

-- ── profiles ─────────────────────────────────────────────────────────────

create policy profiles_lectura_propia on public.profiles
  for select using (id = (select auth.uid()));

create policy profiles_insercion_propia on public.profiles
  for insert with check (id = (select auth.uid()));

create policy profiles_actualizacion_propia on public.profiles
  for update using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Sin política de DELETE: los perfiles no se borran directamente, se marcan
-- y los retira el proceso de eliminación de cuenta.

-- ── user_settings ────────────────────────────────────────────────────────

create policy user_settings_lectura_propia on public.user_settings
  for select using (user_id = (select auth.uid()));

create policy user_settings_insercion_propia on public.user_settings
  for insert with check (user_id = (select auth.uid()));

create policy user_settings_actualizacion_propia on public.user_settings
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ── devices ──────────────────────────────────────────────────────────────

create policy devices_lectura_propia on public.devices
  for select using (user_id = (select auth.uid()));

create policy devices_insercion_propia on public.devices
  for insert with check (user_id = (select auth.uid()));

create policy devices_actualizacion_propia on public.devices
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy devices_borrado_propio on public.devices
  for delete using (user_id = (select auth.uid()));

-- ── user_key_envelopes ───────────────────────────────────────────────────

create policy user_key_envelopes_lectura_propia on public.user_key_envelopes
  for select using (user_id = (select auth.uid()));

create policy user_key_envelopes_insercion_propia on public.user_key_envelopes
  for insert with check (user_id = (select auth.uid()));

-- Un sobre no se edita: se revoca creando otro. Solo se permite marcar la
-- revocación.
create policy user_key_envelopes_revocacion_propia on public.user_key_envelopes
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy user_key_envelopes_borrado_propio on public.user_key_envelopes
  for delete using (user_id = (select auth.uid()));

-- ── recovery_configurations ──────────────────────────────────────────────

create policy recovery_configurations_lectura_propia on public.recovery_configurations
  for select using (user_id = (select auth.uid()));

create policy recovery_configurations_insercion_propia on public.recovery_configurations
  for insert with check (user_id = (select auth.uid()));

create policy recovery_configurations_actualizacion_propia on public.recovery_configurations
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ── journal_entries ──────────────────────────────────────────────────────
--
-- Patrón que seguirán todas las tablas de contenido privado de la Fase 2.

create policy journal_entries_lectura_propia on public.journal_entries
  for select using (user_id = (select auth.uid()));

create policy journal_entries_insercion_propia on public.journal_entries
  for insert with check (user_id = (select auth.uid()));

create policy journal_entries_actualizacion_propia on public.journal_entries
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Sin política de DELETE: el borrado es lógico mediante deleted_at y el
-- purgado definitivo lo hace un proceso con clave de servicio tras la
-- papelera de 30 días (Documento 12).

-- ── sync_change_log ──────────────────────────────────────────────────────
--
-- Solo lectura para el cliente. La bitácora la escribe el trigger, no el
-- usuario: si pudiera insertar filas podría falsear revisiones y provocar
-- que otro de sus dispositivos se saltara cambios.

create policy sync_change_log_lectura_propia on public.sync_change_log
  for select using (user_id = (select auth.uid()));

-- ── sync_conflicts ───────────────────────────────────────────────────────

create policy sync_conflicts_lectura_propia on public.sync_conflicts
  for select using (user_id = (select auth.uid()));

create policy sync_conflicts_insercion_propia on public.sync_conflicts
  for insert with check (user_id = (select auth.uid()));

create policy sync_conflicts_actualizacion_propia on public.sync_conflicts
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy sync_conflicts_borrado_propio on public.sync_conflicts
  for delete using (user_id = (select auth.uid()));

-- ── audit_events ─────────────────────────────────────────────────────────
--
-- El usuario puede consultar su propia actividad (dispositivos, accesos),
-- que es un derecho de acceso a sus datos. No puede escribirla ni borrarla:
-- una auditoría que el auditado puede editar no sirve de nada.

create policy audit_events_lectura_propia on public.audit_events
  for select using (user_id = (select auth.uid()));

-- ── account_deletion_requests ────────────────────────────────────────────

create policy account_deletion_requests_lectura_propia on public.account_deletion_requests
  for select using (user_id = (select auth.uid()));

create policy account_deletion_requests_insercion_propia on public.account_deletion_requests
  for insert with check (user_id = (select auth.uid()));

-- Cancelar una solicitud es un derecho del usuario durante el periodo de
-- gracia.
create policy account_deletion_requests_cancelacion_propia on public.account_deletion_requests
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ── Permisos de esquema ──────────────────────────────────────────────────
--
-- Los roles anónimo y autenticado no reciben permisos por defecto sobre
-- objetos futuros: cada tabla nueva debe conceder los suyos de forma
-- explícita, para que olvidarse de RLS no exponga datos por descuido.

alter default privileges in schema public revoke all on tables from anon, authenticated;
revoke all on all tables in schema public from anon;

grant select, insert, update on
  public.profiles,
  public.user_settings,
  public.devices,
  public.user_key_envelopes,
  public.recovery_configurations,
  public.journal_entries,
  public.sync_conflicts,
  public.account_deletion_requests
  to authenticated;

grant delete on
  public.devices,
  public.user_key_envelopes,
  public.sync_conflicts
  to authenticated;

grant select on public.sync_change_log, public.audit_events to authenticated;

-- ───────────────────────────────────────────────────────────
-- 0005_revocar_privilegios_heredados.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0005 — Revocar los privilegios heredados de Supabase.
--
-- Supabase concede por defecto TODOS los privilegios sobre las tablas nuevas
-- de `public` a `anon` y `authenticated`. La migración 0004 revoca ese ajuste
-- para las tablas *futuras* (`alter default privileges`), pero eso no toca las
-- que ya existían: las de 0002 y 0003 nacieron con los privilegios heredados
-- y ahí siguen.
--
-- El resultado es que `authenticated` conservaba DELETE sobre `journal_entries`
-- y UPDATE y DELETE sobre `sync_change_log` y `audit_events`, operaciones que
-- 0004 nunca concedió. No hubo pérdida de datos porque no existen políticas de
-- borrado y RLS filtra todas las filas, pero eso deja a RLS como única defensa
-- y hace que un intento de borrado responda «correcto, cero filas» en lugar de
-- «no tienes permiso». Añadir mañana una política de lectura amplia por
-- descuido convertiría ese privilegio inofensivo en pérdida de datos.
--
-- Esta migración parte de cero: revoca todo y vuelve a conceder únicamente lo
-- que cada rol necesita. Es idempotente y se puede reaplicar sin efecto.

-- ── Punto de partida: ningún privilegio ──────────────────────────────────

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

-- Y que las tablas futuras tampoco los reciban, por si 0004 se aplicó en un
-- orden distinto o alguien restauró los ajustes de Supabase.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;

-- ── Lo que el usuario autenticado sí necesita ────────────────────────────
--
-- Lectura, alta y modificación de su propio contenido. El filtrado por
-- usuario lo hacen las políticas de 0004; esto solo abre la operación.

grant select, insert, update on
  public.profiles,
  public.user_settings,
  public.devices,
  public.user_key_envelopes,
  public.recovery_configurations,
  public.journal_entries,
  public.sync_conflicts,
  public.account_deletion_requests
  to authenticated;

-- Borrado real solo donde tiene sentido: un dispositivo se desvincula, un
-- sobre de clave se revoca y un conflicto resuelto desaparece. El contenido
-- espiritual nunca se borra así, siempre con `deleted_at` (invariante 6).
grant delete on
  public.devices,
  public.user_key_envelopes,
  public.sync_conflicts
  to authenticated;

-- Solo lectura: la bitácora la escribe el trigger y la auditoría no la edita
-- el auditado.
grant select on public.sync_change_log, public.audit_events to authenticated;

-- La secuencia de revisiones la consume `fn_registrar_cambio_sincronizacion`,
-- que es SECURITY DEFINER y corre como propietaria. Ningún cliente necesita
-- tocarla: si pudiera, podría agotarla o desordenar los cursores de
-- sincronización de sus propios dispositivos.

-- El rol anónimo no recibe nada. No se le concede ninguna tabla.

-- ───────────────────────────────────────────────────────────
-- 0006_oracion.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0006 — Módulo de Oración (Documento 12, tablas 10 y 11).
--
-- Sigue exactamente el patrón de `journal_entries`: el contenido va cifrado,
-- fuera quedan solo los campos que el servidor necesita para ordenar y
-- filtrar, el borrado es lógico y la revisión la sella el mismo trigger.
--
-- Lo que **no** entra aquí: `prayer_shares`. Compartir una petición es del
-- módulo Iglesia y tiene su propio modelo de permisos; mezclarlo ahora
-- abriría una vía de acceso de terceros antes de tener las reglas escritas.

-- ── prayers ──────────────────────────────────────────────────────────────

create table public.prayers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,

  status public.prayer_status not null default 'active',
  -- Por defecto privada. Compartir es siempre un acto voluntario y explícito.
  visibility public.visibility_level not null default 'private',
  category_code varchar(40),

  -- Título, descripción, personas y detalles viajan aquí dentro.
  encrypted_payload text not null,
  encryption_version smallint not null default 1,
  key_id uuid not null,
  nonce text not null,
  content_hash text,

  reminder_enabled boolean not null default false,
  next_reminder_at timestamptz,
  -- Marcar respondida no borra la petición: cambia su estado y deja la fecha.
  answered_at timestamptz,
  archived_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version bigint not null default 1,
  last_modified_device_id uuid references public.devices (id) on delete set null,
  sync_revision bigint not null default 0,

  constraint prayers_payload_no_vacio check (length(encrypted_payload) > 0),
  constraint prayers_nonce_no_vacio check (length(nonce) > 0),
  constraint prayers_version_positiva check (version >= 1),
  -- Las categorías del Documento 11. Es un código, no un texto del usuario:
  -- si fuera libre revelaría información y no se podría traducir.
  constraint prayers_categoria_valida check (
    category_code is null
    or category_code in (
      'personal', 'familia', 'iglesia', 'trabajo',
      'salud', 'finanzas', 'amigos', 'ministerio'
    )
  ),
  constraint prayers_respondida_con_fecha
    check ((status <> 'answered') or (answered_at is not null)),
  constraint prayers_archivada_con_fecha
    check ((status <> 'archived') or (archived_at is not null))
);

comment on table public.prayers is
  'Peticiones de oración. Contenido cifrado en el dispositivo; el servidor solo ve el sobre.';
comment on column public.prayers.category_code is
  'Código cerrado, no texto libre: un texto del usuario aquí sería contenido sin cifrar.';

create index prayers_user_estado_idx
  on public.prayers (user_id, status)
  where deleted_at is null;
create index prayers_user_recordatorio_idx
  on public.prayers (user_id, next_reminder_at)
  where deleted_at is null and reminder_enabled;
create index prayers_user_actualizado_idx on public.prayers (user_id, updated_at desc);
create index prayers_user_revision_idx on public.prayers (user_id, sync_revision);
create index prayers_papelera_idx on public.prayers (deleted_at) where deleted_at is not null;

create trigger prayers_updated_at
  before update on public.prayers
  for each row execute function public.fn_actualizar_updated_at();

create trigger prayers_version
  before update on public.prayers
  for each row execute function public.fn_incrementar_version();

create trigger prayers_sync_log
  before insert or update on public.prayers
  for each row execute function public.fn_registrar_cambio_sincronizacion();

-- ── prayer_updates ───────────────────────────────────────────────────────
--
-- Cada avance que el usuario anota sobre una petición. Se guarda aparte para
-- conservar la cronología: sobrescribir la petición perdería el recorrido,
-- que es justo lo que da sentido al memorial.

create table public.prayer_updates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  prayer_id uuid not null references public.prayers (id) on delete cascade,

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

  constraint prayer_updates_payload_no_vacio check (length(encrypted_payload) > 0),
  constraint prayer_updates_version_positiva check (version >= 1)
);

create index prayer_updates_peticion_idx on public.prayer_updates (prayer_id, created_at desc);
create index prayer_updates_user_actualizado_idx
  on public.prayer_updates (user_id, updated_at desc);
create index prayer_updates_user_revision_idx on public.prayer_updates (user_id, sync_revision);

create trigger prayer_updates_updated_at
  before update on public.prayer_updates
  for each row execute function public.fn_actualizar_updated_at();

create trigger prayer_updates_version
  before update on public.prayer_updates
  for each row execute function public.fn_incrementar_version();

create trigger prayer_updates_sync_log
  before insert or update on public.prayer_updates
  for each row execute function public.fn_registrar_cambio_sincronizacion();

-- ── Row Level Security ───────────────────────────────────────────────────
--
-- Mismo patrón que el diario. Ninguna política permite a líderes, pastores,
-- mentores ni administradores leer estas filas, y no debe añadirse ninguna.

alter table public.prayers enable row level security;
alter table public.prayers force row level security;
alter table public.prayer_updates enable row level security;
alter table public.prayer_updates force row level security;

create policy prayers_lectura_propia on public.prayers
  for select using (user_id = (select auth.uid()));
create policy prayers_insercion_propia on public.prayers
  for insert with check (user_id = (select auth.uid()));
create policy prayers_actualizacion_propia on public.prayers
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy prayer_updates_lectura_propia on public.prayer_updates
  for select using (user_id = (select auth.uid()));
create policy prayer_updates_insercion_propia on public.prayer_updates
  for insert with check (user_id = (select auth.uid()));
create policy prayer_updates_actualizacion_propia on public.prayer_updates
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Sin política de DELETE en ninguna de las dos: el borrado es lógico y el
-- purgado lo hace un proceso con clave de servicio tras la papelera de 30
-- días (invariante 6).

-- ── Privilegios ──────────────────────────────────────────────────────────
--
-- Las tablas nuevas nacen sin privilegios porque la migración 0005 revocó los
-- que Supabase concede por defecto. Se conceden aquí de forma explícita, que
-- es justo lo que evita que olvidarse de RLS exponga datos por descuido.

grant select, insert, update on public.prayers, public.prayer_updates to authenticated;

-- ───────────────────────────────────────────────────────────
-- 0007_habitos.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0007 — Hábitos (Documento 12, tablas 7 y 8).
--
-- Desviación consciente del Documento 12: la tabla 7 describe
-- `title_encrypted` y `description_encrypted` como columnas separadas. Aquí se
-- usa el **sobre común** (`encrypted_payload` + nonce + key_id + versión), con
-- el título y la descripción dentro.
--
-- El motivo no es comodidad. El motor de sincronización, el control de
-- versión y el vínculo criptográfico están construidos sobre un sobre por
-- fila: dos columnas cifradas necesitarían dos nonces y dos vínculos, y un
-- conflicto podría dejar el título de una versión con la descripción de otra.
-- La privacidad es idéntica; la coherencia, no.
--
-- Lo que sí se respeta al pie de la letra: **nada de rachas punitivas**
-- (invariante 12). Por eso no existe ninguna columna de racha ni de fallos
-- consecutivos. Contar lo que alguien no hizo es una decisión de esquema, no
-- solo de interfaz, y no se toma.

-- ── habits ───────────────────────────────────────────────────────────────

create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,

  -- Título y descripción viajan aquí dentro: un hábito puede ser «dejar de
  -- beber» o «volver a hablar con mi padre».
  encrypted_payload text not null,
  encryption_version smallint not null default 1,
  key_id uuid not null,
  nonce text not null,
  content_hash text,

  category_code varchar(40),
  frequency public.habit_frequency not null default 'daily',
  -- Días y reglas de repetición. Es lo que necesita el servidor para los
  -- recordatorios, y no dice nada del contenido del hábito.
  schedule_config jsonb not null default '{}'::jsonb,
  start_date date not null,
  end_date date,
  reminder_enabled boolean not null default false,
  reminder_time time,
  is_active boolean not null default true,
  sort_order integer not null default 0,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version bigint not null default 1,
  last_modified_device_id uuid references public.devices (id) on delete set null,
  sync_revision bigint not null default 0,

  constraint habits_payload_no_vacio check (length(encrypted_payload) > 0),
  constraint habits_nonce_no_vacio check (length(nonce) > 0),
  constraint habits_version_positiva check (version >= 1),
  constraint habits_fechas_coherentes check (end_date is null or end_date >= start_date),
  -- Categorías generales, nunca texto de la persona.
  constraint habits_categoria_valida check (
    category_code is null
    or category_code in (
      'oracion', 'lectura', 'gratitud', 'servicio',
      'ayuno', 'comunidad', 'descanso', 'otro'
    )
  )
);

comment on table public.habits is
  'Hábitos espirituales. Título y descripción cifrados; sin rachas ni conteo de fallos.';
comment on column public.habits.schedule_config is
  'Días y reglas de repetición. No describe el hábito, solo cuándo toca.';

create index habits_user_idx on public.habits (user_id) where deleted_at is null;
create index habits_user_activos_idx on public.habits (user_id, is_active) where deleted_at is null;
create index habits_user_actualizado_idx on public.habits (user_id, updated_at desc);
create index habits_user_revision_idx on public.habits (user_id, sync_revision);

create trigger habits_updated_at
  before update on public.habits
  for each row execute function public.fn_actualizar_updated_at();

create trigger habits_version
  before update on public.habits
  for each row execute function public.fn_incrementar_version();

create trigger habits_sync_log
  before insert or update on public.habits
  for each row execute function public.fn_registrar_cambio_sincronizacion();

-- ── habit_logs ───────────────────────────────────────────────────────────
--
-- Un registro por día cumplido. **Solo se anota lo que se hizo**: no existe
-- fila para un día fallado, y por eso no hay forma de construir una racha
-- punitiva a partir de esta tabla aunque alguien quisiera.

create table public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  habit_id uuid not null references public.habits (id) on delete cascade,

  completion_date date not null,
  completed boolean not null default true,
  completed_at timestamptz,

  -- Nota opcional del día. Siempre hay sobre, aunque la nota esté vacía: así
  -- el motor trata todas las filas igual.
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

  constraint habit_logs_payload_no_vacio check (length(encrypted_payload) > 0),
  constraint habit_logs_version_positiva check (version >= 1),
  -- Un día se cumple una vez. Sin esto, dos dispositivos sin conexión
  -- crearían dos registros del mismo día y el recuento saldría doblado.
  constraint habit_logs_un_dia_por_habito unique (habit_id, completion_date)
);

create index habit_logs_user_fecha_idx on public.habit_logs (user_id, completion_date desc);
create index habit_logs_habito_fecha_idx on public.habit_logs (habit_id, completion_date desc);
create index habit_logs_user_revision_idx on public.habit_logs (user_id, sync_revision);

create trigger habit_logs_updated_at
  before update on public.habit_logs
  for each row execute function public.fn_actualizar_updated_at();

create trigger habit_logs_version
  before update on public.habit_logs
  for each row execute function public.fn_incrementar_version();

create trigger habit_logs_sync_log
  before insert or update on public.habit_logs
  for each row execute function public.fn_registrar_cambio_sincronizacion();

-- ── Row Level Security ───────────────────────────────────────────────────

alter table public.habits enable row level security;
alter table public.habits force row level security;
alter table public.habit_logs enable row level security;
alter table public.habit_logs force row level security;

create policy habits_lectura_propia on public.habits
  for select using (user_id = (select auth.uid()));
create policy habits_insercion_propia on public.habits
  for insert with check (user_id = (select auth.uid()));
create policy habits_actualizacion_propia on public.habits
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy habit_logs_lectura_propia on public.habit_logs
  for select using (user_id = (select auth.uid()));
create policy habit_logs_insercion_propia on public.habit_logs
  for insert with check (user_id = (select auth.uid()));
create policy habit_logs_actualizacion_propia on public.habit_logs
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ── Privilegios ──────────────────────────────────────────────────────────

grant select, insert, update on public.habits, public.habit_logs to authenticated;

-- ───────────────────────────────────────────────────────────
-- 0008_biblia.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0008 — Biblia (Documento 12, tablas 16 a 20).
--
-- Este módulo rompe el molde de los anteriores, y el esquema tiene que
-- reflejarlo. Hay dos naturalezas distintas conviviendo:
--
--   · **Texto bíblico**: público, compartido por todos, licenciado por un
--     tercero. No pertenece al usuario y no se cifra. Se puede cachear.
--   · **Notas del usuario sobre un versículo**: privadas y cifradas, como el
--     resto de su contenido.
--
-- Mezclarlas en una sola tabla habría sido el error fácil. Van separadas
-- porque sus reglas de acceso son opuestas.
--
-- **El catálogo lo carga un proceso administrativo con la clave de servicio,
-- nunca el cliente.** Un cliente que pudiera escribir versículos podría
-- corromper el texto bíblico para todo el mundo, no solo para él.

-- ── bible_translations ───────────────────────────────────────────────────

create table public.bible_translations (
  id uuid primary key default gen_random_uuid(),
  code varchar(20) not null unique,
  name text not null,
  language_code varchar(10) not null,
  publisher text,
  -- Sin licencia válida no se publica una traducción. Es una obligación
  -- legal, no una preferencia.
  license_type varchar(40) not null,
  license_reference text,
  offline_available boolean not null default false,
  audio_available boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bible_translations_licencia_valida
    check (license_type in ('dominio_publico', 'licencia_abierta', 'licencia_comercial'))
);

comment on table public.bible_translations is
  'Catálogo de traducciones. No publicar ninguna sin licencia válida.';

create index bible_translations_idioma_idx
  on public.bible_translations (language_code)
  where is_active;

create trigger bible_translations_updated_at
  before update on public.bible_translations
  for each row execute function public.fn_actualizar_updated_at();

-- ── bible_books ──────────────────────────────────────────────────────────

create table public.bible_books (
  id uuid primary key default gen_random_uuid(),
  translation_id uuid not null references public.bible_translations (id) on delete cascade,
  book_code varchar(20) not null,
  book_name text not null,
  testament varchar(20) not null,
  book_order smallint not null,
  chapter_count smallint not null,
  constraint bible_books_unico unique (translation_id, book_code),
  constraint bible_books_testamento_valido check (testament in ('antiguo', 'nuevo')),
  constraint bible_books_capitulos_positivos check (chapter_count > 0)
);

create index bible_books_orden_idx on public.bible_books (translation_id, book_order);

-- ── bible_verses ─────────────────────────────────────────────────────────

create table public.bible_verses (
  id uuid primary key default gen_random_uuid(),
  translation_id uuid not null references public.bible_translations (id) on delete cascade,
  book_code varchar(20) not null,
  chapter_number smallint not null,
  verse_number smallint not null,
  verse_text text not null,
  search_vector tsvector,
  constraint bible_verses_unico
    unique (translation_id, book_code, chapter_number, verse_number),
  constraint bible_verses_numeros_positivos
    check (chapter_number > 0 and verse_number > 0)
);

comment on table public.bible_verses is
  'Texto bíblico. Público y licenciado: no pertenece al usuario y no se cifra.';

create index bible_verses_capitulo_idx
  on public.bible_verses (translation_id, book_code, chapter_number, verse_number);
create index bible_verses_busqueda_idx on public.bible_verses using gin (search_vector);

-- ── bible_notes ──────────────────────────────────────────────────────────
--
-- La otra cara: lo que la persona escribe sobre un pasaje. Va cifrado y pasa
-- por el mismo motor de sincronización que el diario o las oraciones.
--
-- La **referencia** (libro, capítulo, versículos) queda en claro porque hace
-- falta para mostrar la nota junto a su pasaje sin descargar y descifrar
-- todas las notas de la persona. Es un compromiso consciente: revela qué
-- pasajes le interesan, no qué piensa de ellos.

create table public.bible_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  translation_id uuid references public.bible_translations (id) on delete set null,
  book_code varchar(20) not null,
  chapter_number smallint not null,
  verse_start smallint,
  verse_end smallint,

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

  constraint bible_notes_payload_no_vacio check (length(encrypted_payload) > 0),
  constraint bible_notes_nonce_no_vacio check (length(nonce) > 0),
  constraint bible_notes_version_positiva check (version >= 1),
  constraint bible_notes_rango_coherente
    check (verse_end is null or verse_start is null or verse_end >= verse_start)
);

create index bible_notes_user_pasaje_idx
  on public.bible_notes (user_id, book_code, chapter_number)
  where deleted_at is null;
create index bible_notes_user_actualizado_idx on public.bible_notes (user_id, updated_at desc);
create index bible_notes_user_revision_idx on public.bible_notes (user_id, sync_revision);

create trigger bible_notes_updated_at
  before update on public.bible_notes
  for each row execute function public.fn_actualizar_updated_at();

create trigger bible_notes_version
  before update on public.bible_notes
  for each row execute function public.fn_incrementar_version();

create trigger bible_notes_sync_log
  before insert or update on public.bible_notes
  for each row execute function public.fn_registrar_cambio_sincronizacion();

-- ── Row Level Security ───────────────────────────────────────────────────
--
-- Las tablas públicas también llevan RLS activado. No es redundante: sin
-- política, la tabla queda cerrada por defecto, y así conceder lectura es un
-- acto explícito y visible en lugar de un olvido.

alter table public.bible_translations enable row level security;
alter table public.bible_translations force row level security;
alter table public.bible_books enable row level security;
alter table public.bible_books force row level security;
alter table public.bible_verses enable row level security;
alter table public.bible_verses force row level security;
alter table public.bible_notes enable row level security;
alter table public.bible_notes force row level security;

-- El catálogo se lee, no se escribe. Cualquiera con sesión puede leerlo: es
-- el mismo texto para todos y no revela nada de nadie.
create policy bible_translations_lectura on public.bible_translations
  for select using (is_active);
create policy bible_books_lectura on public.bible_books for select using (true);
create policy bible_verses_lectura on public.bible_verses for select using (true);

-- Sin políticas de INSERT, UPDATE ni DELETE en las tres: el catálogo lo carga
-- un proceso con clave de servicio, que salta RLS de forma explícita.

create policy bible_notes_lectura_propia on public.bible_notes
  for select using (user_id = (select auth.uid()));
create policy bible_notes_insercion_propia on public.bible_notes
  for insert with check (user_id = (select auth.uid()));
create policy bible_notes_actualizacion_propia on public.bible_notes
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ── Privilegios ──────────────────────────────────────────────────────────

grant select on public.bible_translations, public.bible_books, public.bible_verses
  to authenticated;
grant select, insert, update on public.bible_notes to authenticated;

-- ───────────────────────────────────────────────────────────
-- 0009_biblioteca_de_vida.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0009 — Biblioteca de Vida (Documento 12, tabla 31).
--
-- Guarda **referencias y clasificación**, nunca una copia del contenido. Si
-- duplicara el original, cada entrada del diario existiría dos veces y
-- borrarla dejaría un rastro legible en el otro sitio. La regla del Documento
-- 12 es explícita y aquí la impone la forma de la tabla: hay `source_type` y
-- `source_id`, no hay columna de contenido original.
--
-- Misma desviación consciente que en `habits`: el Documento describe
-- `encrypted_title`, `encrypted_summary` y `encrypted_tags` como columnas
-- separadas; aquí van los tres dentro del sobre común. Tres columnas cifradas
-- necesitarían tres nonces y tres vínculos, y un conflicto podría dejar el
-- título de una versión con las etiquetas de otra.
--
-- **La clasificación ocurre en el dispositivo, después de descifrar.** El
-- servidor nunca sabe de qué trata una entrada: solo ve que existe una
-- referencia a un registro que ya conocía.

create table public.life_library_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,

  -- Qué módulo y qué registro. No añade información: el servidor ya veía ese
  -- registro y su tipo en la bitácora de sincronización.
  source_type varchar(30) not null,
  source_id uuid not null,

  -- Título, resumen y temas espirituales, cifrados. Los temas dicen mucho:
  -- «ansiedad» o «perdón» describen un momento de la vida de alguien.
  encrypted_payload text not null,
  encryption_version smallint not null default 1,
  key_id uuid not null,
  nonce text not null,
  content_hash text,

  occurred_at timestamptz,
  is_favorite boolean not null default false,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version bigint not null default 1,
  last_modified_device_id uuid references public.devices (id) on delete set null,
  sync_revision bigint not null default 0,

  constraint life_library_payload_no_vacio check (length(encrypted_payload) > 0),
  constraint life_library_nonce_no_vacio check (length(nonce) > 0),
  constraint life_library_version_positiva check (version >= 1),
  -- Una referencia por registro de origen. Sin esto, reclasificar crearía una
  -- entrada nueva cada vez y la biblioteca se llenaría de duplicados.
  constraint life_library_una_por_origen unique (user_id, source_type, source_id),
  constraint life_library_origen_valido check (
    source_type in ('diario', 'oracion', 'habito', 'notaBiblica', 'memorial', 'notaSermon')
  )
);

comment on table public.life_library_items is
  'Referencias clasificadas. Nunca una copia del contenido original.';

create index life_library_user_idx
  on public.life_library_items (user_id, occurred_at desc)
  where deleted_at is null;
create index life_library_user_origen_idx on public.life_library_items (user_id, source_type);
create index life_library_user_revision_idx on public.life_library_items (user_id, sync_revision);

create trigger life_library_updated_at
  before update on public.life_library_items
  for each row execute function public.fn_actualizar_updated_at();

create trigger life_library_version
  before update on public.life_library_items
  for each row execute function public.fn_incrementar_version();

create trigger life_library_sync_log
  before insert or update on public.life_library_items
  for each row execute function public.fn_registrar_cambio_sincronizacion();

-- ── Row Level Security ───────────────────────────────────────────────────

alter table public.life_library_items enable row level security;
alter table public.life_library_items force row level security;

create policy life_library_lectura_propia on public.life_library_items
  for select using (user_id = (select auth.uid()));
create policy life_library_insercion_propia on public.life_library_items
  for insert with check (user_id = (select auth.uid()));
create policy life_library_actualizacion_propia on public.life_library_items
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update on public.life_library_items to authenticated;

-- ───────────────────────────────────────────────────────────
-- 0010_ia.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0010 — Asistente de IA (Documento 12, tablas 29 y 30).
--
-- Es el módulo con más superficie de riesgo del proyecto, y el esquema
-- refleja tres decisiones que no son negociables:
--
--   1. **Las conversaciones se cifran en reposo.** Ni el título ni un solo
--      mensaje quedan legibles en el servidor. Lo que alguien le cuenta a
--      este asistente puede ser lo más delicado que escriba en toda la
--      aplicación.
--
--   2. **`provider_reference_hash` no puede revelar nada del usuario.** Es
--      una referencia opaca a la conversación en el proveedor, no un
--      identificador derivado de quién es la persona.
--
--   3. **`safety_category` es un código cerrado.** Marca que un mensaje entró
--      en Modo Crisis, sin decir nada de su contenido. Sirve para aplicar la
--      política de retención especial, no para clasificar a nadie.
--
-- **Estas conversaciones nunca se usan para entrenamiento.** No hay columna
-- que lo permita ni proceso que las exporte.

create table public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,

  -- El título lo escribe o lo deduce el cliente, y va cifrado como todo lo
  -- demás: «¿por qué Dios permitió lo de mi hija?» es un título.
  encrypted_payload text not null,
  encryption_version smallint not null default 1,
  key_id uuid not null,
  nonce text not null,
  content_hash text,

  conversation_type varchar(30) not null default 'general',
  -- Referencia opaca en el proveedor. Nunca se deriva del usuario.
  provider_reference_hash text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version bigint not null default 1,
  last_modified_device_id uuid references public.devices (id) on delete set null,
  sync_revision bigint not null default 0,

  constraint ai_conversations_payload_no_vacio check (length(encrypted_payload) > 0),
  constraint ai_conversations_nonce_no_vacio check (length(nonce) > 0),
  constraint ai_conversations_version_positiva check (version >= 1),
  constraint ai_conversations_tipo_valido
    check (conversation_type in ('general', 'biblia', 'devocional', 'plan', 'pulso'))
);

comment on table public.ai_conversations is
  'Conversaciones con el asistente. Cifradas en reposo y nunca usadas para entrenamiento.';
comment on column public.ai_conversations.provider_reference_hash is
  'Referencia opaca en el proveedor. No se deriva del usuario ni revela nada de él.';

create index ai_conversations_user_idx
  on public.ai_conversations (user_id, updated_at desc)
  where deleted_at is null;
create index ai_conversations_user_revision_idx on public.ai_conversations (user_id, sync_revision);

create trigger ai_conversations_updated_at
  before update on public.ai_conversations
  for each row execute function public.fn_actualizar_updated_at();

create trigger ai_conversations_version
  before update on public.ai_conversations
  for each row execute function public.fn_incrementar_version();

create trigger ai_conversations_sync_log
  before insert or update on public.ai_conversations
  for each row execute function public.fn_registrar_cambio_sincronizacion();

-- ── ai_messages ──────────────────────────────────────────────────────────

create table public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  conversation_id uuid not null references public.ai_conversations (id) on delete cascade,

  role varchar(20) not null,

  encrypted_payload text not null,
  encryption_version smallint not null default 1,
  key_id uuid not null,
  nonce text not null,
  content_hash text,

  -- Solo el hecho de que hubo una señal de crisis, nunca cuál ni qué se dijo.
  safety_category varchar(30),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version bigint not null default 1,
  last_modified_device_id uuid references public.devices (id) on delete set null,
  sync_revision bigint not null default 0,

  constraint ai_messages_payload_no_vacio check (length(encrypted_payload) > 0),
  constraint ai_messages_version_positiva check (version >= 1),
  constraint ai_messages_rol_valido check (role in ('usuario', 'asistente')),
  constraint ai_messages_categoria_valida
    check (safety_category is null or safety_category in ('crisis'))
);

comment on column public.ai_messages.safety_category is
  'Marca que el mensaje entró en Modo Crisis. No describe el contenido ni clasifica a la persona.';

create index ai_messages_conversacion_idx on public.ai_messages (conversation_id, created_at);
create index ai_messages_user_revision_idx on public.ai_messages (user_id, sync_revision);

create trigger ai_messages_updated_at
  before update on public.ai_messages
  for each row execute function public.fn_actualizar_updated_at();

create trigger ai_messages_version
  before update on public.ai_messages
  for each row execute function public.fn_incrementar_version();

create trigger ai_messages_sync_log
  before insert or update on public.ai_messages
  for each row execute function public.fn_registrar_cambio_sincronizacion();

-- ── Row Level Security ───────────────────────────────────────────────────

alter table public.ai_conversations enable row level security;
alter table public.ai_conversations force row level security;
alter table public.ai_messages enable row level security;
alter table public.ai_messages force row level security;

create policy ai_conversations_lectura_propia on public.ai_conversations
  for select using (user_id = (select auth.uid()));
create policy ai_conversations_insercion_propia on public.ai_conversations
  for insert with check (user_id = (select auth.uid()));
create policy ai_conversations_actualizacion_propia on public.ai_conversations
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy ai_messages_lectura_propia on public.ai_messages
  for select using (user_id = (select auth.uid()));
create policy ai_messages_insercion_propia on public.ai_messages
  for insert with check (user_id = (select auth.uid()));
create policy ai_messages_actualizacion_propia on public.ai_messages
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Sin políticas para nadie más. Ningún líder, pastor ni administrador puede
-- leer una conversación con el asistente, y no debe añadirse ninguna política
-- que lo permita: es donde alguien cuenta lo que no le cuenta a nadie.

grant select, insert, update on public.ai_conversations, public.ai_messages to authenticated;

-- ───────────────────────────────────────────────────────────
-- 0011_memorial.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0011 — Memorial (Documento 12, tabla 13).
--
-- El memorial es el registro de lo que alguien vio que Dios hizo. Nace casi
-- siempre de una oración marcada como respondida, y por eso `prayer_id` es la
-- única relación de la tabla.
--
-- Tres decisiones sobre la forma:
--
--   1. **`prayer_id` es opcional y `on delete set null`.** Un memorial puede
--      escribirse sin que haya una petición detrás —hay cosas que uno no pidió
--      y agradece igual—, y borrar la petición no puede llevarse por delante
--      el recuerdo de la respuesta.
--
--   2. **`occurred_on` es una fecha, no un instante.** Nadie recuerda a qué
--      hora pasó algo importante; recuerda el día. Un `timestamptz` obligaría
--      a inventar una hora y a convertirla entre zonas horarias, y la fecha
--      del recuerdo cambiaría al viajar.
--
--   3. **Nada del contenido queda fuera del sobre.** Ni un título, ni un
--      resumen. El Documento 12 lo deja en `encrypted_payload` y aquí no se
--      añade ninguna columna de texto que el servidor pueda leer.
--
-- El invariante 3 se aplica sin matices: **ningún líder, pastor, mentor ni
-- administrador puede leer un memorial**, ni siquiera cuando la petición de la
-- que nació estuviera compartida. Compartir una oración no comparte lo que
-- alguien escribió después sobre lo que le pasó.

create table public.memorials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,

  -- La petición de la que nació, si nació de una. Ver decisión 1.
  prayer_id uuid references public.prayers (id) on delete set null,

  -- El día en que ocurrió, no el día en que se escribió. Ver decisión 2.
  occurred_on date,

  encrypted_payload text not null,
  encryption_version smallint not null default 1,
  key_id uuid not null,
  nonce text not null,
  content_hash text,

  is_favorite boolean not null default false,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version bigint not null default 1,
  last_modified_device_id uuid references public.devices (id) on delete set null,
  sync_revision bigint not null default 0,

  constraint memorials_payload_no_vacio check (length(encrypted_payload) > 0),
  constraint memorials_nonce_no_vacio check (length(nonce) > 0),
  constraint memorials_version_positiva check (version >= 1)
);

comment on table public.memorials is
  'Registro de respuestas recibidas. Cifrado entero; ni la iglesia ni un mentor pueden leerlo.';
comment on column public.memorials.prayer_id is
  'Petición de origen, opcional. Borrarla no borra el memorial.';

create index memorials_user_fecha_idx
  on public.memorials (user_id, occurred_on desc)
  where deleted_at is null;
create index memorials_user_favoritos_idx
  on public.memorials (user_id, is_favorite)
  where deleted_at is null and is_favorite;
create index memorials_peticion_idx on public.memorials (prayer_id);
create index memorials_user_revision_idx on public.memorials (user_id, sync_revision);

create trigger memorials_updated_at
  before update on public.memorials
  for each row execute function public.fn_actualizar_updated_at();

create trigger memorials_version
  before update on public.memorials
  for each row execute function public.fn_incrementar_version();

create trigger memorials_sync_log
  before insert or update on public.memorials
  for each row execute function public.fn_registrar_cambio_sincronizacion();

-- ── Row Level Security ───────────────────────────────────────────────────

alter table public.memorials enable row level security;
alter table public.memorials force row level security;

create policy memorials_lectura_propia on public.memorials
  for select using (user_id = (select auth.uid()));
create policy memorials_insercion_propia on public.memorials
  for insert with check (user_id = (select auth.uid()));
create policy memorials_actualizacion_propia on public.memorials
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Sin política de borrado: el memorial se retira con `deleted_at` y espera en
-- la papelera 30 días (invariante 6). Es justo el contenido que alguien puede
-- borrar en un mal día y querer de vuelta al siguiente.
grant select, insert, update on public.memorials to authenticated;

-- ───────────────────────────────────────────────────────────
-- 0012_iglesia.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0012 — Iglesia y comunidad (Documento 12, tablas 32 a 38, y 12).
--
-- Es la migración con más superficie de permisos del proyecto, y por eso
-- conviene decir primero lo que **no** hace:
--
--   **Ninguna política de este archivo permite a un líder, un pastor, un
--   mentor ni un administrador leer contenido espiritual privado.** No hay
--   una política sobre `journal_entries`, ni sobre `prayers`, ni sobre
--   `memorials`, ni sobre `ai_messages`. Ni siquiera una restringida. El
--   invariante 3 no admite matices y la forma de garantizarlo es que el
--   permiso no exista, no que esté apagado.
--
-- Lo que sí se comparte es siempre **una copia cifrada para el destinatario**
-- (`prayer_shares`), nunca acceso a la fila original. Esa diferencia es todo
-- el modelo: revocar es dejar de descifrar, no confiar en que una política
-- deje de aplicarse.
--
-- Cuatro decisiones de diseño:
--
--   1. **La pertenencia se comprueba con una función `security definer`.**
--      Una política que consultara `church_memberships` directamente se
--      llamaría a sí misma al evaluar las políticas de esa misma tabla. La
--      función corta la recursión y además se puede probar aparte.
--
--   2. **Un miembro ve a los demás miembros de su iglesia, no sus perfiles.**
--      `church_memberships` dice que alguien pertenece y con qué rol. El
--      nombre y el resto del perfil siguen protegidos por la política de
--      `profiles`, que no se toca aquí.
--
--   3. **`prayer_shares` tiene un único destino válido**, impuesto por una
--      restricción y no por el código: tres columnas de destino con dos
--      rellenas serían un permiso ambiguo, y un permiso ambiguo se acaba
--      resolviendo a favor de quien pide.
--
--   4. **Un permiso caducado o revocado no concede nada.** Se comprueba en la
--      propia política, no al leer: si dependiera del cliente, bastaría con
--      no preguntar.

-- ── churches ─────────────────────────────────────────────────────────────

create table public.churches (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null,
  description text,
  logo_path text,
  country_code varchar(2),
  city text,
  address text,
  timezone text not null default 'UTC',
  contact_email text,
  website_url text,
  status varchar(20) not null default 'active',

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint churches_nombre_no_vacio check (length(trim(name)) > 0),
  constraint churches_slug_valido check (slug ~ '^[a-z0-9][a-z0-9-]{1,60}$'),
  constraint churches_status_valido check (status in ('active', 'suspended', 'closed'))
);

comment on table public.churches is
  'Datos públicos de una iglesia. Nunca contiene información de sus miembros.';

create index churches_status_idx on public.churches (status);

create trigger churches_updated_at
  before update on public.churches
  for each row execute function public.fn_actualizar_updated_at();

-- ── church_memberships ───────────────────────────────────────────────────

create table public.church_memberships (
  id uuid primary key default gen_random_uuid(),
  church_id uuid not null references public.churches (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,

  role public.church_role not null default 'member',
  membership_status varchar(20) not null default 'active',
  joined_at timestamptz,
  invited_by uuid references auth.users (id) on delete set null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint church_memberships_unica unique (church_id, user_id),
  constraint church_memberships_status_valido
    check (membership_status in ('pending', 'active', 'inactive', 'left'))
);

comment on table public.church_memberships is
  'Pertenencia y rol. Un rol NUNCA concede acceso a contenido espiritual privado.';

create index church_memberships_church_idx
  on public.church_memberships (church_id, membership_status);
create index church_memberships_user_idx on public.church_memberships (user_id);

create trigger church_memberships_updated_at
  before update on public.church_memberships
  for each row execute function public.fn_actualizar_updated_at();

-- ── Funciones de pertenencia ─────────────────────────────────────────────
--
-- `security definer` para cortar la recursión de políticas (decisión 1).
-- `search_path` fijado: sin él, un esquema en el camino de búsqueda del
-- llamante podría suplantar a `public` y la función devolvería lo que otro
-- quisiera.

create or replace function public.fn_es_miembro_activo(p_church_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.church_memberships
    where church_id = p_church_id
      and user_id = (select auth.uid())
      and membership_status = 'active'
  );
$$;

comment on function public.fn_es_miembro_activo(uuid) is
  'Pertenencia activa del usuario actual. No concede acceso a nada privado.';

create or replace function public.fn_lidera_iglesia(p_church_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.church_memberships
    where church_id = p_church_id
      and user_id = (select auth.uid())
      and membership_status = 'active'
      and role in ('leader', 'pastor', 'administrator')
  );
$$;

comment on function public.fn_lidera_iglesia(uuid) is
  'Permite administrar la vida institucional: eventos, grupos y publicaciones. '
  'NUNCA leer contenido espiritual privado de un miembro.';

revoke all on function public.fn_es_miembro_activo(uuid) from public;
revoke all on function public.fn_lidera_iglesia(uuid) from public;
grant execute on function public.fn_es_miembro_activo(uuid) to authenticated;
grant execute on function public.fn_lidera_iglesia(uuid) to authenticated;

-- ── church_groups ────────────────────────────────────────────────────────

create table public.church_groups (
  id uuid primary key default gen_random_uuid(),
  church_id uuid not null references public.churches (id) on delete cascade,

  name text not null,
  description text,
  group_type varchar(30) not null default 'grupo',
  leader_user_id uuid references auth.users (id) on delete set null,
  meeting_schedule jsonb,
  status varchar(20) not null default 'active',

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint church_groups_nombre_no_vacio check (length(trim(name)) > 0),
  constraint church_groups_tipo_valido check (
    group_type in ('grupo', 'mentoria', 'discipulado', 'escuela', 'ministerio')
  ),
  constraint church_groups_status_valido check (status in ('active', 'inactive', 'closed'))
);

create index church_groups_church_idx on public.church_groups (church_id, status);

create trigger church_groups_updated_at
  before update on public.church_groups
  for each row execute function public.fn_actualizar_updated_at();

-- ── group_memberships ────────────────────────────────────────────────────

create table public.group_memberships (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.church_groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,

  role varchar(20) not null default 'member',
  status varchar(20) not null default 'active',
  joined_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint group_memberships_unica unique (group_id, user_id),
  constraint group_memberships_rol_valido check (role in ('member', 'leader')),
  constraint group_memberships_status_valido check (status in ('pending', 'active', 'left'))
);

create index group_memberships_group_idx on public.group_memberships (group_id, status);
create index group_memberships_user_idx on public.group_memberships (user_id);

create trigger group_memberships_updated_at
  before update on public.group_memberships
  for each row execute function public.fn_actualizar_updated_at();

create or replace function public.fn_pertenece_al_grupo(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.group_memberships
    where group_id = p_group_id
      and user_id = (select auth.uid())
      and status = 'active'
  );
$$;

revoke all on function public.fn_pertenece_al_grupo(uuid) from public;
grant execute on function public.fn_pertenece_al_grupo(uuid) to authenticated;

-- ── church_events ────────────────────────────────────────────────────────

create table public.church_events (
  id uuid primary key default gen_random_uuid(),
  church_id uuid not null references public.churches (id) on delete cascade,
  group_id uuid references public.church_groups (id) on delete set null,

  title text not null,
  description text,
  location text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  capacity integer,
  registration_required boolean not null default false,
  status varchar(20) not null default 'scheduled',

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,

  constraint church_events_titulo_no_vacio check (length(trim(title)) > 0),
  constraint church_events_fechas_coherentes check (ends_at is null or ends_at >= starts_at),
  constraint church_events_aforo_valido check (capacity is null or capacity > 0),
  constraint church_events_status_valido check (status in ('scheduled', 'cancelled', 'finished'))
);

create index church_events_church_idx
  on public.church_events (church_id, starts_at)
  where deleted_at is null;

create trigger church_events_updated_at
  before update on public.church_events
  for each row execute function public.fn_actualizar_updated_at();

-- ── event_registrations ──────────────────────────────────────────────────

create table public.event_registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.church_events (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,

  status varchar(20) not null default 'registered',
  registered_at timestamptz not null default now(),
  checked_in_at timestamptz,

  constraint event_registrations_unica unique (event_id, user_id),
  constraint event_registrations_status_valido
    check (status in ('registered', 'cancelled', 'attended'))
);

create index event_registrations_event_idx on public.event_registrations (event_id, status);
create index event_registrations_user_idx on public.event_registrations (user_id);

-- ── mentor_relationships ─────────────────────────────────────────────────

create table public.mentor_relationships (
  id uuid primary key default gen_random_uuid(),
  church_id uuid references public.churches (id) on delete set null,
  mentor_user_id uuid not null references auth.users (id) on delete cascade,
  mentee_user_id uuid not null references auth.users (id) on delete cascade,

  status varchar(20) not null default 'pending',
  -- Solo describe qué información compartida alcanza el mentor. Nunca concede
  -- acceso general al diario, a la IA ni al memorial: no hay política que lo
  -- permita, así que ningún valor de este campo puede abrirla.
  permissions jsonb not null default '{}'::jsonb,
  started_at timestamptz,
  ended_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint mentor_relationships_distintos check (mentor_user_id <> mentee_user_id),
  constraint mentor_relationships_status_valido
    check (status in ('pending', 'active', 'ended', 'rejected'))
);

comment on column public.mentor_relationships.permissions is
  'Qué información compartida alcanza el mentor. Nunca acceso general a nada privado.';

create index mentor_relationships_mentor_idx
  on public.mentor_relationships (mentor_user_id, status);
create index mentor_relationships_mentee_idx
  on public.mentor_relationships (mentee_user_id, status);

create trigger mentor_relationships_updated_at
  before update on public.mentor_relationships
  for each row execute function public.fn_actualizar_updated_at();

-- ── prayer_shares ────────────────────────────────────────────────────────
--
-- Aquí está el corazón del modelo de compartición. El destinatario **no lee
-- la fila de `prayers`**: lee esta, que contiene una copia cifrada para él.
-- Revocar es dejar de poder descifrar, no confiar en que una política deje de
-- aplicarse.

create table public.prayer_shares (
  id uuid primary key default gen_random_uuid(),
  prayer_id uuid not null references public.prayers (id) on delete cascade,
  owner_user_id uuid not null references auth.users (id) on delete cascade,

  -- Un único destino. Ver decisión 3.
  recipient_user_id uuid references auth.users (id) on delete cascade,
  group_id uuid references public.church_groups (id) on delete cascade,
  church_id uuid references public.churches (id) on delete cascade,

  -- Copia cifrada para el destinatario, con su clave de contenido envuelta.
  -- El servidor no puede abrir ninguna de las dos.
  encrypted_shared_payload text not null,
  encrypted_content_key text not null,
  nonce text not null,

  permission_level varchar(30) not null default 'read',
  expires_at timestamptz,
  revoked_at timestamptz,

  created_at timestamptz not null default now(),

  constraint prayer_shares_payload_no_vacio check (length(encrypted_shared_payload) > 0),
  constraint prayer_shares_clave_no_vacia check (length(encrypted_content_key) > 0),
  constraint prayer_shares_permiso_valido check (permission_level in ('read', 'read_and_pray')),
  -- Exactamente un destino, ni cero ni dos.
  constraint prayer_shares_un_solo_destino check (
    (recipient_user_id is not null)::int
    + (group_id is not null)::int
    + (church_id is not null)::int = 1
  )
  -- Sin restricción sobre `expires_at`. La tentación era exigir que fuera
  -- futura, pero eso impediría acortar una caducidad ya puesta —una forma
  -- legítima de cortar el acceso— y dejaría la ruta de caducidad sin poder
  -- probarse. Una caducidad en el pasado falla hacia el lado seguro: la
  -- política la deja invisible, que es justo lo que se quiere.
);

comment on table public.prayer_shares is
  'Copia cifrada de una petición para un destinatario. No concede acceso a la petición original '
  'ni a ningún otro contenido del usuario.';

create index prayer_shares_owner_idx on public.prayer_shares (owner_user_id, prayer_id);
create index prayer_shares_destinatario_idx
  on public.prayer_shares (recipient_user_id)
  where revoked_at is null;
create index prayer_shares_grupo_idx on public.prayer_shares (group_id) where revoked_at is null;
create index prayer_shares_iglesia_idx on public.prayer_shares (church_id) where revoked_at is null;

/**
 * ¿Sigue vigente esta compartición?
 *
 * Se comprueba en la política, no al leer (decisión 4). Si dependiera del
 * cliente, bastaría con no preguntar.
 */
create or replace function public.fn_comparticion_vigente(
  p_revoked_at timestamptz,
  p_expires_at timestamptz
)
returns boolean
language sql
immutable
as $$
  select p_revoked_at is null and (p_expires_at is null or p_expires_at > now());
$$;

-- ── Row Level Security ───────────────────────────────────────────────────

alter table public.churches enable row level security;
alter table public.churches force row level security;
alter table public.church_memberships enable row level security;
alter table public.church_memberships force row level security;
alter table public.church_groups enable row level security;
alter table public.church_groups force row level security;
alter table public.group_memberships enable row level security;
alter table public.group_memberships force row level security;
alter table public.church_events enable row level security;
alter table public.church_events force row level security;
alter table public.event_registrations enable row level security;
alter table public.event_registrations force row level security;
alter table public.mentor_relationships enable row level security;
alter table public.mentor_relationships force row level security;
alter table public.prayer_shares enable row level security;
alter table public.prayer_shares force row level security;

-- Iglesias: cualquiera con sesión puede buscarlas para unirse. Solo hay datos
-- institucionales, ninguno de una persona.
create policy churches_lectura on public.churches
  for select using (status = 'active');
create policy churches_actualizacion_por_liderazgo on public.churches
  for update using (public.fn_lidera_iglesia(id))
  with check (public.fn_lidera_iglesia(id));

-- Membresías: se ve la propia siempre, y las de la iglesia a la que se
-- pertenece. Ver decisión 2: esto dice quién pertenece, no quién es.
create policy church_memberships_lectura on public.church_memberships
  for select using (
    user_id = (select auth.uid()) or public.fn_es_miembro_activo(church_id)
  );
-- Unirse es un acto propio: se inserta la fila de uno mismo.
create policy church_memberships_insercion_propia on public.church_memberships
  for insert with check (user_id = (select auth.uid()));
-- El usuario puede abandonar la iglesia cuando quiera; el liderazgo gestiona
-- roles y estados de los demás.
create policy church_memberships_actualizacion on public.church_memberships
  for update using (
    user_id = (select auth.uid()) or public.fn_lidera_iglesia(church_id)
  )
  with check (
    user_id = (select auth.uid()) or public.fn_lidera_iglesia(church_id)
  );

create policy church_groups_lectura on public.church_groups
  for select using (public.fn_es_miembro_activo(church_id));
create policy church_groups_gestion on public.church_groups
  for insert with check (public.fn_lidera_iglesia(church_id));
create policy church_groups_actualizacion on public.church_groups
  for update using (public.fn_lidera_iglesia(church_id))
  with check (public.fn_lidera_iglesia(church_id));

create policy group_memberships_lectura on public.group_memberships
  for select using (
    user_id = (select auth.uid()) or public.fn_pertenece_al_grupo(group_id)
  );
create policy group_memberships_insercion_propia on public.group_memberships
  for insert with check (user_id = (select auth.uid()));
create policy group_memberships_actualizacion_propia on public.group_memberships
  for update using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy church_events_lectura on public.church_events
  for select using (deleted_at is null and public.fn_es_miembro_activo(church_id));
create policy church_events_gestion on public.church_events
  for insert with check (public.fn_lidera_iglesia(church_id));
create policy church_events_actualizacion on public.church_events
  for update using (public.fn_lidera_iglesia(church_id))
  with check (public.fn_lidera_iglesia(church_id));

-- Inscripciones: cada uno ve la suya. El liderazgo ve las de sus eventos,
-- porque para eso existe el control de asistencia.
create policy event_registrations_lectura on public.event_registrations
  for select using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.church_events e
      where e.id = event_id and public.fn_lidera_iglesia(e.church_id)
    )
  );
create policy event_registrations_insercion_propia on public.event_registrations
  for insert with check (user_id = (select auth.uid()));
create policy event_registrations_actualizacion on public.event_registrations
  for update using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.church_events e
      where e.id = event_id and public.fn_lidera_iglesia(e.church_id)
    )
  )
  with check (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.church_events e
      where e.id = event_id and public.fn_lidera_iglesia(e.church_id)
    )
  );

-- Mentorías: las ven las dos partes y nadie más. Ni siquiera el liderazgo de
-- la iglesia: a quién acompaña quién no es información institucional.
create policy mentor_relationships_lectura on public.mentor_relationships
  for select using (
    mentor_user_id = (select auth.uid()) or mentee_user_id = (select auth.uid())
  );
create policy mentor_relationships_insercion on public.mentor_relationships
  for insert with check (
    mentor_user_id = (select auth.uid()) or mentee_user_id = (select auth.uid())
  );
-- El acompañado puede revocar cuando quiera; el mentor solo puede aceptar o
-- terminar la suya.
create policy mentor_relationships_actualizacion on public.mentor_relationships
  for update using (
    mentor_user_id = (select auth.uid()) or mentee_user_id = (select auth.uid())
  )
  with check (
    mentor_user_id = (select auth.uid()) or mentee_user_id = (select auth.uid())
  );

-- Comparticiones: el propietario ve las suyas; el destinatario ve solo las
-- vigentes que le apuntan a él, a un grupo suyo o a su iglesia.
create policy prayer_shares_lectura_propietario on public.prayer_shares
  for select using (owner_user_id = (select auth.uid()));

create policy prayer_shares_lectura_destinatario on public.prayer_shares
  for select using (
    public.fn_comparticion_vigente(revoked_at, expires_at)
    and (
      recipient_user_id = (select auth.uid())
      or (group_id is not null and public.fn_pertenece_al_grupo(group_id))
      or (church_id is not null and public.fn_es_miembro_activo(church_id))
    )
  );

-- Solo se comparte lo propio, y solo si la petición es de uno.
create policy prayer_shares_insercion_propia on public.prayer_shares
  for insert with check (
    owner_user_id = (select auth.uid())
    and exists (
      select 1 from public.prayers p
      where p.id = prayer_id and p.user_id = (select auth.uid())
    )
  );

-- Revocar es una actualización, y solo la hace el propietario.
create policy prayer_shares_actualizacion_propietario on public.prayer_shares
  for update using (owner_user_id = (select auth.uid()))
  with check (owner_user_id = (select auth.uid()));

-- ── Privilegios ──────────────────────────────────────────────────────────
--
-- Sin DELETE en ninguna: las membresías se marcan, los eventos se cancelan y
-- las comparticiones se revocan. Un borrado físico dejaría al otro lado sin
-- forma de saber que algo cambió.

grant select on public.churches to authenticated;
grant update on public.churches to authenticated;
grant select, insert, update on public.church_memberships to authenticated;
grant select, insert, update on public.church_groups to authenticated;
grant select, insert, update on public.group_memberships to authenticated;
grant select, insert, update on public.church_events to authenticated;
grant select, insert, update on public.event_registrations to authenticated;
grant select, insert, update on public.mentor_relationships to authenticated;
grant select, insert, update on public.prayer_shares to authenticated;

-- Y lo que este archivo NO concede, dicho en voz alta para que se note si
-- alguien lo añade: ninguna política ni privilegio sobre journal_entries,
-- prayers, memorials, bible_notes, life_library_items, ai_conversations,
-- ai_messages, habits ni habit_logs. Un rol de iglesia no alcanza nada de eso.

-- ── user_sharing_keys ────────────────────────────────────────────────────
--
-- **Desviación consciente del Documento 12**, que no contempla esta tabla.
-- Hace falta para que compartir sea posible sin que el servidor pueda leer:
-- quien comparte necesita la clave pública del destinatario, y sin un sitio
-- donde publicarla el único camino sería que el servidor mediara, que es
-- exactamente lo que el invariante 1 impide.
--
-- La alternativa era añadir la columna a `profiles`, pero eso obligaría a
-- abrir la lectura de perfiles ajenos —nombre, año de nacimiento, país— solo
-- para llegar a un dato que no es personal. Una tabla aparte con un único
-- dato público es menos superficie.
--
-- **Una clave pública es pública por definición.** Publicarla no filtra nada:
-- sin la privada, que se deriva de la clave maestra y nunca sale del
-- dispositivo, no abre ningún sobre.

create table public.user_sharing_keys (
  user_id uuid primary key references auth.users (id) on delete cascade,
  public_key text not null,
  algorithm varchar(20) not null default 'x25519',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint user_sharing_keys_publica_no_vacia check (length(public_key) > 0),
  constraint user_sharing_keys_algoritmo_valido check (algorithm in ('x25519'))
);

comment on table public.user_sharing_keys is
  'Clave pública de compartición. Nunca contiene material privado: sin la privada, '
  'que se deriva de la clave maestra en el dispositivo, no abre ningún sobre.';

create trigger user_sharing_keys_updated_at
  before update on public.user_sharing_keys
  for each row execute function public.fn_actualizar_updated_at();

alter table public.user_sharing_keys enable row level security;
alter table public.user_sharing_keys force row level security;

-- Cualquiera con sesión puede leerla: es el único modo de poder sellarle algo
-- a alguien. Solo su dueño puede escribirla, o alguien podría sustituirla por
-- la suya y hacer que le llegara a él lo que se comparte con otro.
create policy user_sharing_keys_lectura on public.user_sharing_keys
  for select using (true);
create policy user_sharing_keys_insercion_propia on public.user_sharing_keys
  for insert with check (user_id = (select auth.uid()));
create policy user_sharing_keys_actualizacion_propia on public.user_sharing_keys
  for update using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select, insert, update on public.user_sharing_keys to authenticated;

-- ───────────────────────────────────────────────────────────
-- 0013_sermones.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0013 — Sermones (Documento 12, tablas 26 a 28).
--
-- El módulo tiene dos mitades con dueños distintos, y la migración las separa
-- a propósito:
--
--   · **El sermón lo publica la iglesia.** Título, predicador, pasajes,
--     resumen y enlaces son institucionales y van en claro: los ve todo el
--     que pertenece a esa iglesia, que es para lo que se publican.
--
--   · **Las notas del sermón son de quien las escribe.** Van cifradas y
--     **nadie de la iglesia las ve, ni siquiera el pastor que predicó**. Lo
--     que alguien anota mientras escucha —«esto va por mí», «hablar con él
--     esta semana»— es tan privado como el diario, aunque el sermón sea
--     público. El Documento 8 lo dice y aquí lo impone la forma de la tabla.
--
-- Tres decisiones:
--
--   1. **Un sermón es institucional o personal, nunca las dos cosas.** La
--      restricción lo impone igual que en `prayer_shares`: dos dueños serían
--      un permiso ambiguo, y un permiso ambiguo se resuelve a favor de quien
--      pide.
--
--   2. **Las acciones prácticas usan el sobre común**, no un
--      `encrypted_title` suelto como describe el Documento 12. Misma
--      desviación consciente que en `habits` y en `memorials`: un sobre por
--      fila mantiene coherente el motor de sincronización y el vínculo
--      criptográfico.
--
--   3. **`due_date` y `completed_at` van en claro.** Son lo que necesita un
--      recordatorio para saber cuándo sonar, y no dicen nada de la acción: el
--      texto —que sí lo dice todo— viaja dentro del sobre.

-- ── sermons ──────────────────────────────────────────────────────────────

create table public.sermons (
  id uuid primary key default gen_random_uuid(),

  -- Exactamente uno de los dos. Ver decisión 1.
  church_id uuid references public.churches (id) on delete cascade,
  owner_user_id uuid references auth.users (id) on delete cascade,

  title text,
  speaker_name text,
  sermon_date date,
  public_summary text,
  bible_references jsonb,
  audio_path text,
  video_url text,
  publication_status varchar(20) not null default 'draft',

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,

  constraint sermons_un_solo_dueno check (
    (church_id is not null)::int + (owner_user_id is not null)::int = 1
  ),
  constraint sermons_estado_valido
    check (publication_status in ('draft', 'published', 'archived'))
);

comment on table public.sermons is
  'Sermones publicados por una iglesia o guardados por una persona. Las notas del '
  'usuario sobre ellos son privadas y viven en sermon_notes.';

create index sermons_iglesia_idx
  on public.sermons (church_id, sermon_date desc)
  where deleted_at is null and church_id is not null;
create index sermons_propietario_idx
  on public.sermons (owner_user_id, sermon_date desc)
  where deleted_at is null and owner_user_id is not null;

create trigger sermons_updated_at
  before update on public.sermons
  for each row execute function public.fn_actualizar_updated_at();

-- ── sermon_notes ─────────────────────────────────────────────────────────
--
-- Privadas y cifradas **aunque el sermón sea institucional**. Es la regla que
-- da sentido al módulo: se puede tomar nota con libertad porque nadie la va a
-- leer.

create table public.sermon_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  sermon_id uuid references public.sermons (id) on delete set null,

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

  constraint sermon_notes_payload_no_vacio check (length(encrypted_payload) > 0),
  constraint sermon_notes_nonce_no_vacio check (length(nonce) > 0),
  constraint sermon_notes_version_positiva check (version >= 1)
);

comment on table public.sermon_notes is
  'Notas del usuario sobre un sermón. Cifradas. Ni el pastor que predicó puede leerlas.';

-- `sermon_id` queda en `set null` a propósito: si la iglesia retira el
-- sermón, la nota de la persona no desaparece con él. Lo que escribió sigue
-- siendo suyo.
create index sermon_notes_user_idx
  on public.sermon_notes (user_id, created_at desc)
  where deleted_at is null;
create index sermon_notes_sermon_idx on public.sermon_notes (sermon_id);
create index sermon_notes_user_revision_idx on public.sermon_notes (user_id, sync_revision);

create trigger sermon_notes_updated_at
  before update on public.sermon_notes
  for each row execute function public.fn_actualizar_updated_at();

create trigger sermon_notes_version
  before update on public.sermon_notes
  for each row execute function public.fn_incrementar_version();

create trigger sermon_notes_sync_log
  before insert or update on public.sermon_notes
  for each row execute function public.fn_registrar_cambio_sincronizacion();

-- ── sermon_actions ───────────────────────────────────────────────────────

create table public.sermon_actions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  sermon_note_id uuid references public.sermon_notes (id) on delete set null,

  -- El texto de la acción va en el sobre. Ver decisión 2.
  encrypted_payload text not null,
  encryption_version smallint not null default 1,
  key_id uuid not null,
  nonce text not null,
  content_hash text,

  -- En claro: es lo que necesita un recordatorio. Ver decisión 3.
  due_date date,
  completed_at timestamptz,
  reminder_enabled boolean not null default false,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version bigint not null default 1,
  last_modified_device_id uuid references public.devices (id) on delete set null,
  sync_revision bigint not null default 0,

  constraint sermon_actions_payload_no_vacio check (length(encrypted_payload) > 0),
  constraint sermon_actions_version_positiva check (version >= 1)
);

comment on table public.sermon_actions is
  'Aplicaciones prácticas que la persona se propone. El texto va cifrado; solo la fecha '
  'queda en claro, para poder recordarla.';

create index sermon_actions_user_idx
  on public.sermon_actions (user_id, due_date)
  where deleted_at is null and completed_at is null;
create index sermon_actions_nota_idx on public.sermon_actions (sermon_note_id);
create index sermon_actions_user_revision_idx on public.sermon_actions (user_id, sync_revision);

create trigger sermon_actions_updated_at
  before update on public.sermon_actions
  for each row execute function public.fn_actualizar_updated_at();

create trigger sermon_actions_version
  before update on public.sermon_actions
  for each row execute function public.fn_incrementar_version();

create trigger sermon_actions_sync_log
  before insert or update on public.sermon_actions
  for each row execute function public.fn_registrar_cambio_sincronizacion();

-- ── Row Level Security ───────────────────────────────────────────────────

alter table public.sermons enable row level security;
alter table public.sermons force row level security;
alter table public.sermon_notes enable row level security;
alter table public.sermon_notes force row level security;
alter table public.sermon_actions enable row level security;
alter table public.sermon_actions force row level security;

-- Un sermón institucional lo ven los miembros de esa iglesia, y solo si está
-- publicado: un borrador no se enseña a nadie. Uno personal, solo su dueño.
create policy sermons_lectura on public.sermons
  for select using (
    deleted_at is null
    and (
      owner_user_id = (select auth.uid())
      or (
        church_id is not null
        and publication_status = 'published'
        and public.fn_es_miembro_activo(church_id)
      )
      or (church_id is not null and public.fn_lidera_iglesia(church_id))
    )
  );

create policy sermons_insercion on public.sermons
  for insert with check (
    owner_user_id = (select auth.uid())
    or (church_id is not null and public.fn_lidera_iglesia(church_id))
  );

create policy sermons_actualizacion on public.sermons
  for update using (
    owner_user_id = (select auth.uid())
    or (church_id is not null and public.fn_lidera_iglesia(church_id))
  )
  with check (
    owner_user_id = (select auth.uid())
    or (church_id is not null and public.fn_lidera_iglesia(church_id))
  );

-- Las notas y las acciones son de su dueño y de nadie más. **No hay política
-- para el liderazgo de la iglesia, y no debe añadirse ninguna**: quien
-- predicó no puede leer lo que alguien anotó mientras le escuchaba.
create policy sermon_notes_lectura_propia on public.sermon_notes
  for select using (user_id = (select auth.uid()));
create policy sermon_notes_insercion_propia on public.sermon_notes
  for insert with check (user_id = (select auth.uid()));
create policy sermon_notes_actualizacion_propia on public.sermon_notes
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy sermon_actions_lectura_propia on public.sermon_actions
  for select using (user_id = (select auth.uid()));
create policy sermon_actions_insercion_propia on public.sermon_actions
  for insert with check (user_id = (select auth.uid()));
create policy sermon_actions_actualizacion_propia on public.sermon_actions
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update on public.sermons to authenticated;
grant select, insert, update on public.sermon_notes to authenticated;
grant select, insert, update on public.sermon_actions to authenticated;

-- ───────────────────────────────────────────────────────────
-- 0014_notificaciones.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0014 — Notificaciones (Documento 12, tabla 39; Documento 13).
--
-- La regla que gobierna esta tabla cabe en una línea: **aquí nunca entra
-- contenido espiritual.** Ni el texto de una oración, ni el nombre de una
-- persona, ni de qué trata una entrada del diario. Las columnas se llaman
-- `generic_title` y `generic_body` a propósito: el nombre recuerda para qué
-- sirven cada vez que alguien las lee.
--
-- Lo que llega a una pantalla bloqueada es «Tienes un recordatorio en
-- QFaith», nunca «Recuerda orar por la enfermedad de María». Esa diferencia
-- es todo el Documento 13, y es la regla que más se incumple en las
-- aplicaciones que hacen esto mal.
--
-- Tres decisiones:
--
--   1. **Las notificaciones espirituales no pasan por aquí.** Hábitos,
--      oración, devocional y lectura se programan **en el dispositivo** con
--      notificaciones locales: funcionan sin Internet, no cuestan nada y
--      sobre todo su contenido nunca sale. Esta tabla es para lo que **tiene**
--      que venir del servidor: seguridad, iglesia, eventos y facturación.
--
--   2. **`action_reference_id` es opaco.** Dice a qué registro ir, no qué
--      dice. Antes de navegar, el cliente comprueba sesión, dispositivo y
--      permisos, y pide desbloqueo si el destino es privado.
--
--   3. **El token push vive en `devices`.** Es del dispositivo, no de la
--      persona: al revocar un dispositivo se revoca su token, y al cerrar
--      sesión se borra. **Nunca se usa para seguimiento publicitario y nunca
--      aparece en un log.**

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,

  notification_type varchar(40) not null,

  -- Genéricos. Ver la nota de cabecera: aquí no entra contenido espiritual.
  generic_title text not null,
  generic_body text,

  -- Adónde ir. No dice qué hay allí.
  action_route text,
  action_reference_id uuid,

  priority varchar(10) not null default 'normal',

  scheduled_at timestamptz,
  sent_at timestamptz,
  read_at timestamptz,
  created_at timestamptz not null default now(),

  constraint notifications_titulo_no_vacio check (length(trim(generic_title)) > 0),
  constraint notifications_prioridad_valida
    check (priority in ('critica', 'alta', 'normal', 'baja')),
  -- Solo los tipos que de verdad necesitan venir del servidor. Un hábito o
  -- una oración no están en la lista porque se programan en el dispositivo:
  -- si estuvieran, alguien acabaría mandando su texto por aquí.
  constraint notifications_tipo_valido check (
    notification_type in (
      'seguridad', 'dispositivo_nuevo', 'respaldo',
      'iglesia', 'evento', 'suscripcion', 'sistema'
    )
  )
);

comment on table public.notifications is
  'Avisos que deben venir del servidor. NUNCA contenido espiritual: los recordatorios '
  'personales se programan en el dispositivo como notificaciones locales.';
comment on column public.notifications.generic_body is
  'Texto genérico apto para una pantalla bloqueada. Nunca el contenido del usuario.';

create index notifications_user_sin_leer_idx
  on public.notifications (user_id, created_at desc)
  where read_at is null;
create index notifications_user_programadas_idx
  on public.notifications (user_id, scheduled_at)
  where sent_at is null;

-- ── Token push en el dispositivo ─────────────────────────────────────────
--
-- **Desviación consciente del Documento 12**, que no contempla la columna. El
-- Documento 13 exige que el token esté asociado al dispositivo y se revoque
-- con él; guardarlo en `profiles` lo ataría a la persona y sobreviviría a la
-- revocación, que es justo lo contrario de lo que se pide.

alter table public.devices add column push_token text;
alter table public.devices add column push_updated_at timestamptz;

comment on column public.devices.push_token is
  'Token de notificaciones push. Se borra al cerrar sesión y se revoca con el dispositivo. '
  'Nunca se usa para seguimiento publicitario ni aparece en un log.';

-- ── Row Level Security ───────────────────────────────────────────────────

alter table public.notifications enable row level security;
alter table public.notifications force row level security;

create policy notifications_lectura_propia on public.notifications
  for select using (user_id = (select auth.uid()));

-- Marcar como leída es lo único que hace el cliente. **No hay política de
-- inserción**: las escribe el servidor con la clave de servicio. Si el
-- cliente pudiera crearlas, cualquiera podría fabricarse un aviso de
-- seguridad falso a nombre de otro.
create policy notifications_actualizacion_propia on public.notifications
  for update using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select, update on public.notifications to authenticated;

-- ───────────────────────────────────────────────────────────
-- 0015_pulso_espiritual.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0015 — Pulso Espiritual (Documento 12, tabla 9; Documento 6).
--
-- «¿Cómo está tu corazón hoy?». Una pregunta al día, opcional, con nueve
-- respuestas posibles y un espacio para explicarlo si a la persona le apetece.
--
-- Es la tabla con el equilibrio más delicado del proyecto, y conviene decir
-- por qué. El `mood_code` va **en claro** porque el servidor lo necesita para
-- que la IA prepare una lectura y una oración adecuadas sin descargar toda la
-- vida de alguien. Pero «ansioso» o «alejado de Dios» dicen mucho de una
-- persona, así que el esquema pone tres límites duros:
--
--   1. **Es un código cerrado de nueve valores.** No es texto libre y no
--      admite matices: no se puede guardar «ansioso por el diagnóstico de mi
--      madre» en esta columna aunque alguien quisiera.
--
--   2. **La explicación va cifrada.** Lo que la persona escribe sobre por qué
--      se siente así es contenido privado como cualquier otro.
--
--   3. **Ningún líder, pastor ni administrador lo ve.** No hay política que
--      lo permita. «Cuántos miembros están ansiosos» no es una estadística
--      que este esquema pueda producir, y esa imposibilidad es deliberada
--      (Documento 8).
--
-- **Nunca se usa para publicidad, segmentación ni diagnóstico.** No hay
-- columna que lo permita ni proceso que lo exporte.
--
-- Una decisión más: `intensity` existe en el Documento 12 y se conserva, pero
-- **no hay columna de racha ni de días seguidos**. Un pulso es una pregunta,
-- no un marcador; contar cuántos días lleva alguien «triste» convertiría un
-- acompañamiento en una vigilancia (invariante 12).

create table public.spiritual_pulses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,

  pulse_date date not null,

  -- Código general, nunca texto de la persona. Ver decisión 1.
  mood_code varchar(40) not null,
  intensity smallint,

  -- El «por qué», si lo escribe. Ver decisión 2.
  --
  -- El Documento 12 lo llama `encrypted_note`; aquí se usa el nombre común
  -- `encrypted_payload` como en todas las demás tablas. El motor de
  -- sincronización lee una sola columna de sobre, y una excepción por su
  -- nombre obligaría a un caso especial en el único sitio que ahora no tiene
  -- ninguno. Es la misma desviación consciente que en `habits` y `memorials`.
  encrypted_payload text,
  encryption_version smallint not null default 1,
  key_id uuid,
  nonce text,
  content_hash text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version bigint not null default 1,
  last_modified_device_id uuid references public.devices (id) on delete set null,
  sync_revision bigint not null default 0,

  -- Un pulso por día. Sin esto, dos dispositivos sin conexión crearían dos
  -- respuestas para el mismo día y no habría forma de saber cuál vale.
  constraint spiritual_pulses_uno_por_dia unique (user_id, pulse_date),
  constraint spiritual_pulses_version_positiva check (version >= 1),
  constraint spiritual_pulses_intensidad_valida
    check (intensity is null or intensity between 1 and 5),
  -- Los nueve estados del Documento 6, y ninguno más.
  constraint spiritual_pulses_estado_valido check (
    mood_code in (
      'enPaz', 'agradecido', 'ansioso', 'triste', 'cansado',
      'tentado', 'confundido', 'necesitoDireccion', 'alejadoDeDios'
    )
  ),
  -- Si hay nota, hay sobre completo. Una nota sin nonce sería un criptograma
  -- que nadie puede abrir, guardado para siempre.
  constraint spiritual_pulses_nota_completa check (
    encrypted_payload is null or (key_id is not null and nonce is not null and length(nonce) > 0)
  )
);

comment on table public.spiritual_pulses is
  'Respuesta diaria opcional a «¿cómo está tu corazón hoy?». Nunca se usa para publicidad, '
  'segmentación ni diagnóstico, y ningún rol de iglesia puede leerla.';
comment on column public.spiritual_pulses.mood_code is
  'Código general de nueve valores. Nunca texto escrito por la persona.';

create index spiritual_pulses_user_fecha_idx
  on public.spiritual_pulses (user_id, pulse_date desc)
  where deleted_at is null;
create index spiritual_pulses_user_revision_idx
  on public.spiritual_pulses (user_id, sync_revision);

create trigger spiritual_pulses_updated_at
  before update on public.spiritual_pulses
  for each row execute function public.fn_actualizar_updated_at();

create trigger spiritual_pulses_version
  before update on public.spiritual_pulses
  for each row execute function public.fn_incrementar_version();

create trigger spiritual_pulses_sync_log
  before insert or update on public.spiritual_pulses
  for each row execute function public.fn_registrar_cambio_sincronizacion();

-- ── Row Level Security ───────────────────────────────────────────────────

alter table public.spiritual_pulses enable row level security;
alter table public.spiritual_pulses force row level security;

create policy spiritual_pulses_lectura_propia on public.spiritual_pulses
  for select using (user_id = (select auth.uid()));
create policy spiritual_pulses_insercion_propia on public.spiritual_pulses
  for insert with check (user_id = (select auth.uid()));
create policy spiritual_pulses_actualizacion_propia on public.spiritual_pulses
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Sin política para nadie más, y sin política de borrado: el pulso se retira
-- con `deleted_at` y espera en la papelera como todo lo demás.
grant select, insert, update on public.spiritual_pulses to authenticated;

-- ───────────────────────────────────────────────────────────
-- 0016_archivos_privados.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0016 — Archivos privados (Documento 12, tabla 15; Documento 5,
-- «Storage»; Documento 4, «Archivos»).
--
-- Fotografías, audios y documentos que la gente adjunta a su diario, a una
-- oración, a un memorial o a la nota de un sermón. Es el contenido más
-- delicado del proyecto: una foto de un ser querido que murió, la grabación
-- de una oración dicha llorando.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **El archivo se cifra en el dispositivo y Storage recibe un blob.** No
--    hay ningún camino por el que el archivo original salga del teléfono. El
--    cubo no es público y no se generan URLs públicas: se accede con
--    autorización temporal (Documento 5).
--
-- 2. **Cada archivo lleva su propia clave**, envuelta con la clave de
--    dominio `medios`. No se cifra con la clave de dominio directamente. Dos
--    razones: compartir una foto en el futuro no puede obligar a entregar la
--    clave de todas las demás, y un archivo se puede retirar de circulación
--    tirando su clave sin tocar el resto.
--
-- 3. **La ruta no dice nada.** `storage_path` es `{user_id}/{id}`, sin
--    nombre, sin extensión y sin fecha. El nombre original va cifrado en
--    `encrypted_original_name`, porque el invariante 2 prohíbe registrar
--    nombres de archivos privados y una ruta es lo primero que aparece en un
--    log de servidor. «catequesis-de-mi-hija.jpg» no puede estar ahí.
--
-- 4. **`content_hash` es un HMAC con clave del usuario**, como en el resto de
--    tablas. Un SHA-256 a secas permitiría al servidor comprobar si dos
--    personas tienen el mismo archivo, o si alguien guarda una imagen
--    concreta y conocida. Con clave derivada sirve para no subir dos veces lo
--    mismo y para nada más.
--
-- 5. **`mime_type` y `file_size_bytes` van en claro.** El tamaño lo ve el
--    servidor de todas formas —tiene el blob delante— y el tipo hace falta
--    para saber si se enseña una imagen o se ofrece descargar un PDF. Se
--    acepta la fuga, pero acotada: el tipo es una lista cerrada, no texto
--    libre, para que la columna no se convierta en un canal por donde acabe
--    pasando otra cosa.
--
-- 6. **`upload_status` existe porque la aplicación es offline-first.** La
--    ficha se crea en local antes de que haya red; el archivo sube cuando la
--    hay. Una ficha en `pending` es normal, no un error. Que la subida falle
--    no puede perder el adjunto ni bloquear a nadie (invariante 4).
--
-- 7. **Ningún rol de iglesia aparece aquí.** No hay política que deje a un
--    líder, un pastor, un mentor ni un administrador leer un archivo de otra
--    persona, ni en la tabla ni en el cubo (Documento 8).

create table public.private_media (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,

  -- A qué se adjunta. `owner_id` no lleva clave foránea a propósito: apunta a
  -- cuatro tablas distintas y una referencia por tabla obligaría a cuatro
  -- columnas nulas. La coherencia la mantiene el cliente, que es quien puede
  -- saber de cuál se trata.
  owner_type varchar(30) not null,
  owner_id uuid not null,

  -- Ver decisión 3. La ruta se comprueba contra el patrón, no se confía.
  storage_path text not null,

  -- Ver decisión 2: clave del archivo, envuelta.
  encrypted_file_key text not null,
  file_nonce text not null,

  mime_type text not null,
  encrypted_original_name text,
  file_size_bytes bigint not null,
  content_hash text not null,

  upload_status varchar(20) not null default 'pending',

  encryption_version smallint not null default 1,
  key_id uuid not null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version bigint not null default 1,
  last_modified_device_id uuid references public.devices (id) on delete set null,
  sync_revision bigint not null default 0,

  constraint private_media_version_positiva check (version >= 1),

  -- Las cuatro del Documento 12 y ninguna más. Añadir una quinta es una
  -- decisión de producto, no un descuido que deba pasar por aquí.
  constraint private_media_origen_valido check (
    owner_type in ('journal', 'prayer', 'memorial', 'sermon_note')
  ),

  constraint private_media_estado_valido check (
    upload_status in ('pending', 'uploading', 'uploaded', 'failed')
  ),

  -- Ver decisión 5. Lista cerrada: lo que la aplicación sabe enseñar.
  constraint private_media_tipo_valido check (
    mime_type in (
      'image/jpeg', 'image/png', 'image/heic', 'image/webp',
      'audio/m4a', 'audio/mpeg', 'audio/wav',
      'application/pdf'
    )
  ),

  -- Ver decisión 3. Sin esto, un cliente podría escribir la ruta de otro y
  -- dejar una ficha apuntando a un archivo ajeno; la política del cubo lo
  -- frenaría al leer, pero la ficha quedaría mintiendo.
  constraint private_media_ruta_propia check (
    storage_path = user_id::text || '/' || id::text
  ),

  -- Un archivo vacío no es un archivo, y un tamaño negativo no existe. El
  -- techo son 50 MiB: por encima, ni el cifrado en el dispositivo ni la
  -- subida por una conexión mala son razonables.
  constraint private_media_tamano_razonable check (
    file_size_bytes > 0 and file_size_bytes <= 52428800
  ),

  -- Sin nonce no hay forma de abrir el archivo. Guardarlo así sería conservar
  -- para siempre algo que nadie puede volver a leer.
  constraint private_media_sobre_completo check (
    length(encrypted_file_key) > 0 and length(file_nonce) > 0
  ),

  -- No tiene sentido subir dos veces el mismo archivo al mismo registro.
  constraint private_media_sin_duplicados unique (user_id, owner_type, owner_id, content_hash)
);

comment on table public.private_media is
  'Metadatos de archivos cifrados en el dispositivo. El servidor guarda un blob '
  'ilegible y nunca ve el archivo original ni su nombre.';
comment on column public.private_media.storage_path is
  'Siempre {user_id}/{id}. Nunca contiene el nombre del archivo (invariante 2).';
comment on column public.private_media.content_hash is
  'HMAC con clave derivada del usuario, no un hash a secas: el servidor no puede '
  'comprobar si dos personas tienen el mismo archivo.';

create index private_media_user_idx
  on public.private_media (user_id)
  where deleted_at is null;
create index private_media_origen_idx
  on public.private_media (owner_type, owner_id)
  where deleted_at is null;
create index private_media_hash_idx
  on public.private_media (user_id, content_hash);
create index private_media_user_revision_idx
  on public.private_media (user_id, sync_revision);

-- Las fichas pendientes de subir se consultan a menudo al recuperar la red.
create index private_media_pendientes_idx
  on public.private_media (user_id, upload_status)
  where upload_status <> 'uploaded' and deleted_at is null;

create trigger private_media_updated_at
  before update on public.private_media
  for each row execute function public.fn_actualizar_updated_at();

create trigger private_media_version
  before update on public.private_media
  for each row execute function public.fn_incrementar_version();

create trigger private_media_sync_log
  before insert or update on public.private_media
  for each row execute function public.fn_registrar_cambio_sincronizacion();

-- ── Row Level Security de la ficha ───────────────────────────────────────

alter table public.private_media enable row level security;
alter table public.private_media force row level security;

create policy private_media_lectura_propia on public.private_media
  for select using (user_id = (select auth.uid()));
create policy private_media_insercion_propia on public.private_media
  for insert with check (user_id = (select auth.uid()));
create policy private_media_actualizacion_propia on public.private_media
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Sin política de borrado: el archivo se retira con `deleted_at` y espera en
-- la papelera treinta días (invariante 6). El blob de Storage se borra en la
-- purga, no antes: hasta entonces la persona puede arrepentirse.
grant select, insert, update on public.private_media to authenticated;

-- ── El cubo de Storage ───────────────────────────────────────────────────

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'archivos-privados',
  'archivos-privados',
  -- Ver decisión 1. Que esto sea `false` es lo que impide que exista una URL
  -- pública. La prueba de Documento 14 lo comprueba.
  false,
  52428800,
  -- El blob cifrado no es un JPEG ni un PDF: es ruido. Declararlo como tal
  -- evita que Storage intente adivinar el tipo o servirlo como imagen.
  array['application/octet-stream']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- ── Row Level Security del cubo ──────────────────────────────────────────
--
-- Es la parte que de verdad protege los archivos. La ficha se puede aislar
-- perfectamente y, si el cubo estuviera abierto, cualquiera con una sesión
-- válida podría descargar el blob de otra persona y probar a descifrarlo.
--
-- La regla es la primera carpeta de la ruta: solo se toca lo que está bajo la
-- carpeta con el identificador propio.

-- En un proyecto real de Supabase, `storage.objects` ya tiene RLS activo y su
-- dueño es `supabase_storage_admin`, no el rol con el que se aplican las
-- migraciones. Ahí este `alter` no hace falta y puede fallar por permisos, lo
-- que abortaría toda la migración —el editor SQL ejecuta lo pegado en una
-- única transacción—. En el PostgreSQL local sí hace falta, porque la tabla
-- se crea desnuda.
--
-- Se intenta y se ignora el fallo de permisos. Si RLS no estuviera activo, lo
-- delataría la batería 05, que comprueba el aislamiento de verdad en lugar de
-- dar por hecho que esta línea funcionó.
do $$
begin
  execute 'alter table storage.objects enable row level security';
exception
  when insufficient_privilege then null;
end $$;

create policy archivos_privados_lectura_propia on storage.objects
  for select using (
    bucket_id = 'archivos-privados'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy archivos_privados_subida_propia on storage.objects
  for insert with check (
    bucket_id = 'archivos-privados'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy archivos_privados_reemplazo_propio on storage.objects
  for update using (
    bucket_id = 'archivos-privados'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  ) with check (
    bucket_id = 'archivos-privados'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Aquí sí hay borrado, y no contradice el invariante 6: la papelera vive en
-- `private_media.deleted_at`. Cuando la purga se lleva la ficha, el blob debe
-- poder irse con ella; si no, quedaría ocupando espacio para siempre sin que
-- nadie pueda ya abrirlo.
create policy archivos_privados_borrado_propio on storage.objects
  for delete using (
    bucket_id = 'archivos-privados'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ───────────────────────────────────────────────────────────
-- 0017_planes_de_lectura.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0017 — Planes de lectura (Documento 12, tablas 22 a 25;
-- Documento 6, «Devocionales y planes»).
--
-- Un plan es contenido de catálogo: lo escribe QFaith o una iglesia, y lo lee
-- quien quiera. Lo que la persona hace con él —dónde va, qué días completó y
-- qué escribió al reflexionar— es suyo y privado.
--
-- Esa frontera parte el módulo en dos mitades con reglas opuestas, y confundir
-- una con otra es el único error grave que se puede cometer aquí:
--
--   · `reading_plans` y `reading_plan_days` son **catálogo**. Sin cifrar, sin
--     `user_id`, legibles por cualquiera con sesión. Nadie los sincroniza
--     porque no son de nadie.
--
--   · `user_reading_plans` y `reading_progress` son **personales**. Con RLS,
--     con las columnas de sincronización y con la reflexión cifrada.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **`current_day` avanza al completar un día, nunca por calendario.** Es la
--    decisión que más se nota. Si alguien empieza un plan de treinta días y lo
--    deja el día tres, un mes después sigue en el día tres: el plan le espera
--    y no le ha «fallado» a nada. Contar días de calendario convertiría un
--    acompañamiento en una deuda, y el invariante 12 lo prohíbe. Por eso
--    `started_at` existe —hace falta para ordenar la lista— y no hay ninguna
--    columna que reste fechas.
--
-- 2. **No hay racha, ni días perdidos, ni porcentaje de cumplimiento.** No es
--    que no se enseñen: no existe columna con la que calcularlos. Una tabla no
--    puede producir un dato que no guarda, y eso es más firme que una promesa
--    en el código de la pantalla.
--
-- 3. **El contenido de pago está cerrado desde ahora**, aunque la suscripción
--    todavía no exista. `fn_tiene_acceso_premium` devuelve `false` hoy y la
--    política ya la consulta. Abrirlo «mientras tanto» y cerrarlo después
--    significaría que el contenido ya se ha repartido: una vez descargado, no
--    se recupera. Cuando llegue la capa de suscripción cambia el cuerpo de esa
--    función y nada más.
--
-- 4. **La reflexión de cada día va cifrada.** Es tan personal como una entrada
--    del diario: lo que alguien escribe al leer sobre el perdón habla de a
--    quién le cuesta perdonar.

-- ── Catálogo ─────────────────────────────────────────────────────────────

create table public.reading_plans (
  id uuid primary key default gen_random_uuid(),

  -- Quién lo escribió. `creator_id` queda nulo cuando lo escribe QFaith.
  creator_type varchar(20) not null,
  creator_id uuid,

  title text not null,
  description text,
  language_code varchar(10) not null,
  duration_days integer not null,

  is_premium boolean not null default false,
  is_published boolean not null default false,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint reading_plans_creador_valido check (creator_type in ('qfaith', 'church', 'user')),
  -- Un plan de QFaith no tiene autor concreto; uno de iglesia o de persona sí.
  constraint reading_plans_autor_coherente check (
    (creator_type = 'qfaith' and creator_id is null)
    or (creator_type <> 'qfaith' and creator_id is not null)
  ),
  -- Los temas del Documento 6 van de una semana a un par de meses. El techo
  -- no es arbitrario: un «plan» de mil días es una lista, no un plan.
  constraint reading_plans_duracion_razonable check (duration_days between 1 and 365)
);

comment on table public.reading_plans is
  'Catálogo de planes. Contenido público, sin cifrar y sin dueño: lo personal '
  'vive en user_reading_plans y reading_progress.';

create index reading_plans_publicados_idx
  on public.reading_plans (language_code, duration_days)
  where is_published;

create trigger reading_plans_updated_at
  before update on public.reading_plans
  for each row execute function public.fn_actualizar_updated_at();

create table public.reading_plan_days (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.reading_plans (id) on delete cascade,

  day_number integer not null,
  title text,
  content text,

  -- Referencias como `[{"libro": "PSA", "capitulo": 23}]`. En JSON y no en
  -- texto libre para que la pantalla pueda abrir el pasaje en lugar de
  -- enseñar una cadena que alguien tenga que buscar a mano. El libro va con su
  -- código internacional (USFM), igual que `bible_books.book_code`.
  bible_references jsonb not null default '[]'::jsonb,
  reflection_questions jsonb,

  constraint reading_plan_days_unico unique (plan_id, day_number),
  constraint reading_plan_days_dia_positivo check (day_number >= 1),
  constraint reading_plan_days_referencias_lista check (jsonb_typeof(bible_references) = 'array'),
  constraint reading_plan_days_preguntas_lista check (
    reflection_questions is null or jsonb_typeof(reflection_questions) = 'array'
  )
);

comment on table public.reading_plan_days is
  'Contenido de cada día de un plan. Público como el plan al que pertenece.';

/**
 * ¿Esta persona puede leer contenido de pago?
 *
 * Hoy siempre no: la capa de suscripción no existe todavía. Existe ya como
 * función, y la política ya la consulta, para que el contenido de pago nunca
 * llegue a estar abierto. Ver decisión 3.
 *
 * `security definer` con `search_path` fijo por la misma razón que en la
 * migración 0012: sin fijarlo, un esquema en el camino de búsqueda podría
 * sustituir lo que la función mira.
 */
create or replace function public.fn_tiene_acceso_premium()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select false;
$$;

comment on function public.fn_tiene_acceso_premium() is
  'Devuelve false hasta que exista la capa de suscripción. Cambiar solo su cuerpo: '
  'las políticas que la consultan no deben tocarse.';

-- ── Lo personal ──────────────────────────────────────────────────────────

create table public.user_reading_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_id uuid not null references public.reading_plans (id) on delete restrict,

  -- Cuándo lo empezó. Sirve para ordenar la lista y para nada más: ver
  -- decisión 1.
  started_at date not null default current_date,
  current_day integer not null default 1,
  completed_at date,
  status varchar(20) not null default 'active',

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version bigint not null default 1,
  last_modified_device_id uuid references public.devices (id) on delete set null,
  sync_revision bigint not null default 0,

  constraint user_reading_plans_version_positiva check (version >= 1),
  constraint user_reading_plans_dia_positivo check (current_day >= 1),
  -- «abandonado» no es un fracaso: es una opción legítima y el vocabulario lo
  -- refleja. Nada en el esquema penaliza estar aquí.
  constraint user_reading_plans_estado_valido check (
    status in ('active', 'paused', 'completed', 'abandoned')
  ),
  constraint user_reading_plans_final_coherente check (
    (status = 'completed') = (completed_at is not null)
  )
);

comment on table public.user_reading_plans is
  'Dónde va cada persona en un plan. Sin racha, sin días perdidos y sin porcentaje: '
  'no hay columna con la que calcularlos (invariante 12).';

-- Una sola inscripción viva por plan. Sin esto, dos dispositivos sin conexión
-- crearían dos y ninguno sabría cuál vale.
create unique index user_reading_plans_uno_activo_idx
  on public.user_reading_plans (user_id, plan_id)
  where deleted_at is null and status in ('active', 'paused');

create index user_reading_plans_user_idx
  on public.user_reading_plans (user_id, started_at desc)
  where deleted_at is null;
create index user_reading_plans_user_revision_idx
  on public.user_reading_plans (user_id, sync_revision);

create trigger user_reading_plans_updated_at
  before update on public.user_reading_plans
  for each row execute function public.fn_actualizar_updated_at();
create trigger user_reading_plans_version
  before update on public.user_reading_plans
  for each row execute function public.fn_incrementar_version();
create trigger user_reading_plans_sync_log
  before insert or update on public.user_reading_plans
  for each row execute function public.fn_registrar_cambio_sincronizacion();

create table public.reading_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  user_plan_id uuid not null references public.user_reading_plans (id) on delete cascade,

  day_number integer not null,
  completed_at timestamptz,

  -- Lo que escribió al leer ese día. Ver decisión 4: se cifra como el diario.
  --
  -- El Documento 12 llama a esta columna `encrypted_reflection`; aquí se usa
  -- el nombre común `encrypted_payload` como en todas las demás tablas, para
  -- que el motor de sincronización siga leyendo una sola columna de sobre. Es
  -- la misma desviación consciente que en `habits`, `memorials` y
  -- `spiritual_pulses`.
  encrypted_payload text,
  encryption_version smallint not null default 1,
  key_id uuid,
  nonce text,
  content_hash text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version bigint not null default 1,
  last_modified_device_id uuid references public.devices (id) on delete set null,
  sync_revision bigint not null default 0,

  constraint reading_progress_unico unique (user_plan_id, day_number),
  constraint reading_progress_version_positiva check (version >= 1),
  constraint reading_progress_dia_positivo check (day_number >= 1),
  -- Una reflexión sin nonce sería un criptograma que nadie puede volver a
  -- abrir, guardado para siempre.
  constraint reading_progress_reflexion_completa check (
    encrypted_payload is null or (key_id is not null and nonce is not null and length(nonce) > 0)
  )
);

comment on table public.reading_progress is
  'Un día de un plan para una persona. La reflexión va cifrada: lo que alguien escribe '
  'leyendo sobre el perdón dice a quién le cuesta perdonar.';

create index reading_progress_plan_idx
  on public.reading_progress (user_plan_id, day_number)
  where deleted_at is null;
create index reading_progress_user_revision_idx
  on public.reading_progress (user_id, sync_revision);

create trigger reading_progress_updated_at
  before update on public.reading_progress
  for each row execute function public.fn_actualizar_updated_at();
create trigger reading_progress_version
  before update on public.reading_progress
  for each row execute function public.fn_incrementar_version();
create trigger reading_progress_sync_log
  before insert or update on public.reading_progress
  for each row execute function public.fn_registrar_cambio_sincronizacion();

-- ── Row Level Security ───────────────────────────────────────────────────

alter table public.reading_plans enable row level security;
alter table public.reading_plans force row level security;
alter table public.reading_plan_days enable row level security;
alter table public.reading_plan_days force row level security;
alter table public.user_reading_plans enable row level security;
alter table public.user_reading_plans force row level security;
alter table public.reading_progress enable row level security;
alter table public.reading_progress force row level security;

-- El catálogo se lee, no se escribe desde el cliente. Un plan lo publica un
-- proceso con clave de servicio, igual que el texto bíblico.
create policy reading_plans_lectura_publicados on public.reading_plans
  for select using (
    is_published and (not is_premium or public.fn_tiene_acceso_premium())
  );

-- Los días heredan la decisión del plan. Comprobarlo aquí también, y no solo
-- al listar planes, es lo que impide que alguien pida los días de un plan de
-- pago por su identificador sin pasar por el catálogo.
create policy reading_plan_days_lectura_publicados on public.reading_plan_days
  for select using (
    exists (
      select 1 from public.reading_plans p
      where p.id = plan_id
        and p.is_published
        and (not p.is_premium or public.fn_tiene_acceso_premium())
    )
  );

create policy user_reading_plans_lectura_propia on public.user_reading_plans
  for select using (user_id = (select auth.uid()));
create policy user_reading_plans_insercion_propia on public.user_reading_plans
  for insert with check (user_id = (select auth.uid()));
create policy user_reading_plans_actualizacion_propia on public.user_reading_plans
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy reading_progress_lectura_propia on public.reading_progress
  for select using (user_id = (select auth.uid()));
create policy reading_progress_insercion_propia on public.reading_progress
  for insert with check (user_id = (select auth.uid()));
create policy reading_progress_actualizacion_propia on public.reading_progress
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ── Privilegios ──────────────────────────────────────────────────────────
--
-- Sin borrado en ninguna de las cuatro. El catálogo no lo toca el cliente, y
-- lo personal se retira con `deleted_at` (invariante 6).

grant select on public.reading_plans, public.reading_plan_days to authenticated;
grant select, insert, update on public.user_reading_plans to authenticated;
grant select, insert, update on public.reading_progress to authenticated;

-- ───────────────────────────────────────────────────────────
-- 0018_subrayados_y_marcadores.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0018 — Subrayados y marcadores bíblicos (Documento 12, tablas 19
-- y 21).
--
-- Lo que alguien subraya en su Biblia y dónde deja el punto de lectura.
-- Completan lo que la migración 0008 dejó a medias: allí quedaron el texto y
-- las notas, y faltaban las dos formas más frecuentes de marcar un pasaje.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **La referencia va en claro y la nota cifrada**, igual que en
--    `bible_notes`. Es el mismo compromiso consciente y conviene repetirlo
--    aquí en lugar de dejarlo implícito: el servidor puede ver que alguien
--    subrayó el Salmo 88, y eso ya dice algo. A cambio, la aplicación puede
--    pintar los subrayados de un capítulo sin descargar y descifrar todos los
--    de la persona, que sería inviable en un teléfono con años de uso.
--
--    Lo que el servidor **no** puede ver es qué escribió sobre ese versículo.
--    La frontera está donde tiene que estar: la ubicación es un índice, el
--    contenido es la vida de alguien.
--
-- 2. **Los subrayados que se solapan no se funden.** Marcar 3-5 y luego 4-6
--    deja dos subrayados, no uno de 3-6. Fundirlos cambiaría en silencio lo
--    que la persona marcó, y con ellos se perdería la nota de uno de los dos
--    (invariante 5). La pantalla los pinta superpuestos, que es lo que hace
--    una Biblia de papel con dos rotuladores.
--
-- 3. **Un marcador es solo una ubicación.** No lleva nota, no lleva nombre y
--    no lleva sobre cifrado: no hay nada que cifrar. Marcar dos veces el
--    mismo sitio es marcarlo una.
--
-- 4. **El estilo es una lista cerrada.** Cinco colores y subrayado. No es
--    texto libre porque una columna de texto libre en una tabla de contenido
--    espiritual acaba llevando otra cosa dentro, y porque el Design System
--    tiene esos colores y no más.

-- ── Subrayados ───────────────────────────────────────────────────────────

create table public.bible_highlights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,

  -- La traducción importa: el versículo 7 de un capítulo no cae en el mismo
  -- sitio en dos traducciones distintas.
  translation_id uuid not null references public.bible_translations (id) on delete cascade,
  book_code varchar(20) not null,
  chapter_number smallint not null,
  verse_start smallint not null,
  verse_end smallint not null,

  -- Ver decisión 4.
  highlight_style varchar(30) not null,

  -- Lo que escribió al subrayarlo, si escribió algo. Ver decisión 1.
  --
  -- El Documento 12 lo llama `encrypted_note`; aquí se usa el nombre común
  -- `encrypted_payload` como en el resto de tablas, para que el motor de
  -- sincronización siga leyendo una sola columna de sobre. Es la misma
  -- desviación consciente que en `habits`, `memorials`, `spiritual_pulses` y
  -- `reading_progress`.
  encrypted_payload text,
  encryption_version smallint not null default 1,
  key_id uuid,
  nonce text,
  content_hash text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version bigint not null default 1,
  last_modified_device_id uuid references public.devices (id) on delete set null,
  sync_revision bigint not null default 0,

  constraint bible_highlights_version_positiva check (version >= 1),
  constraint bible_highlights_rango_coherente check (verse_end >= verse_start),
  constraint bible_highlights_versiculos_positivos check (verse_start >= 1),
  -- Los del Design System y ninguno más.
  constraint bible_highlights_estilo_valido check (
    highlight_style in ('amarillo', 'verde', 'azul', 'rosa', 'naranja', 'subrayado')
  ),
  -- Una nota sin nonce sería un criptograma que nadie puede volver a abrir.
  constraint bible_highlights_nota_completa check (
    encrypted_payload is null or (key_id is not null and nonce is not null and length(nonce) > 0)
  )
);

comment on table public.bible_highlights is
  'Subrayados de pasajes. La referencia va en claro para poder pintar un capítulo sin '
  'descifrar todo; lo que la persona escribió sobre el pasaje, no.';
comment on column public.bible_highlights.highlight_style is
  'Lista cerrada de los colores del Design System. Nunca texto libre.';

-- El mismo pasaje con el mismo estilo dos veces es el mismo subrayado. Sin
-- esto, dos dispositivos sin conexión dejarían dos copias superpuestas que la
-- persona vería como una y no podría quitar del todo.
create unique index bible_highlights_sin_duplicados_idx
  on public.bible_highlights (
    user_id, translation_id, book_code, chapter_number, verse_start, verse_end, highlight_style
  )
  where deleted_at is null;

create index bible_highlights_user_pasaje_idx
  on public.bible_highlights (user_id, translation_id, book_code, chapter_number)
  where deleted_at is null;
create index bible_highlights_user_revision_idx
  on public.bible_highlights (user_id, sync_revision);

create trigger bible_highlights_updated_at
  before update on public.bible_highlights
  for each row execute function public.fn_actualizar_updated_at();
create trigger bible_highlights_version
  before update on public.bible_highlights
  for each row execute function public.fn_incrementar_version();
create trigger bible_highlights_sync_log
  before insert or update on public.bible_highlights
  for each row execute function public.fn_registrar_cambio_sincronizacion();

-- ── Marcadores ───────────────────────────────────────────────────────────

create table public.bible_bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,

  translation_id uuid not null references public.bible_translations (id) on delete cascade,
  book_code varchar(20) not null,
  chapter_number smallint not null,
  -- Nulo cuando se marca el capítulo entero, que es lo habitual al dejar la
  -- lectura a medias.
  verse_number smallint,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version bigint not null default 1,
  last_modified_device_id uuid references public.devices (id) on delete set null,
  sync_revision bigint not null default 0,

  constraint bible_bookmarks_version_positiva check (version >= 1),
  constraint bible_bookmarks_versiculo_positivo check (
    verse_number is null or verse_number >= 1
  )
);

comment on table public.bible_bookmarks is
  'Puntos de lectura guardados. Solo ubicación: no hay nada que cifrar porque la '
  'persona no escribe nada aquí.';

-- Ver decisión 3. `coalesce` porque en un índice único dos nulos no chocan, y
-- sin él se podría marcar el mismo capítulo tantas veces como se quisiera.
create unique index bible_bookmarks_sin_duplicados_idx
  on public.bible_bookmarks (
    user_id, translation_id, book_code, chapter_number, coalesce(verse_number, 0)
  )
  where deleted_at is null;

create index bible_bookmarks_user_idx
  on public.bible_bookmarks (user_id, updated_at desc)
  where deleted_at is null;
create index bible_bookmarks_user_revision_idx
  on public.bible_bookmarks (user_id, sync_revision);

create trigger bible_bookmarks_updated_at
  before update on public.bible_bookmarks
  for each row execute function public.fn_actualizar_updated_at();
create trigger bible_bookmarks_version
  before update on public.bible_bookmarks
  for each row execute function public.fn_incrementar_version();
create trigger bible_bookmarks_sync_log
  before insert or update on public.bible_bookmarks
  for each row execute function public.fn_registrar_cambio_sincronizacion();

-- ── Row Level Security ───────────────────────────────────────────────────

alter table public.bible_highlights enable row level security;
alter table public.bible_highlights force row level security;
alter table public.bible_bookmarks enable row level security;
alter table public.bible_bookmarks force row level security;

create policy bible_highlights_lectura_propia on public.bible_highlights
  for select using (user_id = (select auth.uid()));
create policy bible_highlights_insercion_propia on public.bible_highlights
  for insert with check (user_id = (select auth.uid()));
create policy bible_highlights_actualizacion_propia on public.bible_highlights
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy bible_bookmarks_lectura_propia on public.bible_bookmarks
  for select using (user_id = (select auth.uid()));
create policy bible_bookmarks_insercion_propia on public.bible_bookmarks
  for insert with check (user_id = (select auth.uid()));
create policy bible_bookmarks_actualizacion_propia on public.bible_bookmarks
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Sin política de borrado en ninguna de las dos: quitar un subrayado o un
-- marcador es `deleted_at`, y espera en la papelera como todo lo demás
-- (invariante 6). Quitar un subrayado por error y no poder recuperar la nota
-- que llevaba dentro sería una pérdida real.
grant select, insert, update on public.bible_highlights to authenticated;
grant select, insert, update on public.bible_bookmarks to authenticated;

-- ───────────────────────────────────────────────────────────
-- 0019_suscripciones.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0019 — Suscripciones (Documento 12, tabla 40; Documento 14,
-- «Pagos» y «Precios»).
--
-- Conecta lo que la migración 0017 dejó preparado: `fn_tiene_acceso_premium`
-- devolvía `false` para que el contenido de pago estuviera cerrado antes de
-- que existiera la forma de pagarlo. Ahora consulta esta tabla.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **El cliente nunca escribe su suscripción.** Es la regla de la que
--    depende todo lo demás. La fila la escribe un proceso de servidor que
--    valida el recibo contra Apple o Google; si el cliente pudiera tocarla,
--    cualquiera se concedería acceso de pago con una petición. Hay política de
--    lectura y no hay de escritura, y además se le revoca el privilegio: RLS
--    no debe ser la única defensa.
--
-- 2. **Nunca datos de tarjeta.** Solo referencias opacas del proveedor. No es
--    una recomendación: un número de tarjeta en esta base cambiaría el
--    régimen legal del proyecto entero. La batería lo comprueba buscando
--    columnas que no deben existir.
--
-- 3. **Un pago rechazado no corta el acceso el mismo día.** `status` admite
--    `grace`, y el acceso se calcula con `grace_until`. Alguien a quien le
--    caduca la tarjeta mientras está de viaje no debe perder su devocional esa
--    misma mañana (Documento 14, «periodo de gracia»).
--
-- 4. **Caducar no borra nada, y no bloquea recuperar ni exportar.** El
--    Documento 14 lo dice dos veces y aquí no hay nada que lo permita: esta
--    tabla no toca el contenido privado, y ni la exportación ni la
--    restauración consultan `fn_tiene_acceso_premium`. Lo que se pierde al
--    caducar es acceso a funciones nuevas, nunca lo ya escrito.
--
-- 5. **Los precios no están aquí.** Los pone la tienda en tiempo de ejecución
--    (Documento 14: «fuera del código mediante configuración segura»). Guardar
--    un precio en esta tabla lo dejaría desfasado respecto a lo que la persona
--    ve al comprar, y en pagos eso no es un detalle.

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,

  -- Quién cobró. `manual` es para altas de soporte y cortesías.
  provider varchar(20) not null,
  -- Referencias opacas del proveedor. Ver decisión 2.
  provider_customer_reference text,
  provider_subscription_reference text,

  plan_code varchar(30) not null,
  status varchar(20) not null,

  current_period_start timestamptz,
  current_period_end timestamptz,
  -- Ver decisión 3. Hasta cuándo se mantiene el acceso pese al impago.
  grace_until timestamptz,
  cancel_at_period_end boolean not null default false,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint subscriptions_proveedor_valido check (
    provider in ('apple', 'google', 'manual')
  ),
  constraint subscriptions_estado_valido check (
    status in ('trialing', 'active', 'grace', 'canceled', 'expired')
  ),
  constraint subscriptions_periodo_coherente check (
    current_period_end is null
    or current_period_start is null
    or current_period_end >= current_period_start
  ),
  -- El estado de gracia sin fecha hasta cuándo sería un acceso sin final.
  constraint subscriptions_gracia_con_fecha check (
    status <> 'grace' or grace_until is not null
  )
);

comment on table public.subscriptions is
  'Estado de suscripción. La escribe un proceso de servidor tras validar el recibo; '
  'el cliente solo la lee. Nunca contiene datos de tarjeta.';
comment on column public.subscriptions.grace_until is
  'Periodo de gracia tras un pago rechazado. Un impago no corta el acceso el mismo día.';

-- Una suscripción viva por persona. Sin esto, dos recibos procesados a la vez
-- dejarían dos filas y el acceso dependería de cuál se leyera primero.
create unique index subscriptions_una_viva_idx
  on public.subscriptions (user_id)
  where status in ('trialing', 'active', 'grace');

create index subscriptions_user_idx on public.subscriptions (user_id, created_at desc);
-- Para el proceso que concilia recibos con el proveedor.
create index subscriptions_referencia_idx
  on public.subscriptions (provider, provider_subscription_reference)
  where provider_subscription_reference is not null;

create trigger subscriptions_updated_at
  before update on public.subscriptions
  for each row execute function public.fn_actualizar_updated_at();

-- ── El acceso de pago ────────────────────────────────────────────────────
--
-- Se sustituye el cuerpo de la función que la 0017 dejó devolviendo `false`.
-- Las políticas que la consultan no cambian: era exactamente el plan.

create or replace function public.fn_tiene_acceso_premium()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.subscriptions s
    where s.user_id = (select auth.uid())
      and (
        -- Con periodo en curso.
        (s.status in ('trialing', 'active')
          and (s.current_period_end is null or s.current_period_end > now()))
        -- O en gracia y dentro de ella. Ver decisión 3.
        or (s.status = 'grace' and s.grace_until is not null and s.grace_until > now())
        -- Cancelada pero con el periodo pagado sin agotar: se ha pagado por
        -- él, así que se disfruta hasta el final.
        or (s.status = 'canceled'
          and s.current_period_end is not null and s.current_period_end > now())
      )
  );
$$;

comment on function public.fn_tiene_acceso_premium() is
  'Acceso de pago del usuario actual. Incluye prueba, periodo de gracia y el resto '
  'de un periodo ya pagado tras cancelar.';

-- ── Row Level Security ───────────────────────────────────────────────────

alter table public.subscriptions enable row level security;
alter table public.subscriptions force row level security;

-- Solo lectura, y solo la propia. Ver decisión 1: no hay política de
-- inserción ni de actualización porque el cliente no debe poder escribirla
-- nunca, ni siquiera la suya.
create policy subscriptions_lectura_propia on public.subscriptions
  for select using (user_id = (select auth.uid()));

grant select on public.subscriptions to authenticated;

-- ───────────────────────────────────────────────────────────
-- 0020_ajustes_de_notificacion.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0020 — Ajustes de notificación (Documento 13).
--
-- El interruptor general ya estaba; faltaba lo demás: qué se ve en la
-- pantalla bloqueada, el horario de silencio y los techos de frecuencia. La
-- política que los usa vive en el cliente desde hace tiempo y hasta ahora
-- corría siempre con los valores por defecto porque no había dónde guardar la
-- elección de nadie.
--
-- ── Decisiones ────────────────────────────────────────────────────────────
--
-- 1. **Van aquí y no solo en el teléfono.** Son preferencias, no contenido, y
--    quien las ajusta espera encontrárselas al cambiar de dispositivo. La
--    alternativa —guardarlas en local— obligaría a reconfigurarlas en cada
--    teléfono y a que dos dispositivos de la misma persona avisaran distinto.
--
-- 2. **Qué revelan, dicho claramente.** El horario de silencio dice a qué
--    hora duerme una persona. Es un dato y conviene no fingir lo contrario.
--    Se acepta porque las horas de recordatorio de cada hábito ya viajan en
--    claro —hacen falta en claro para poder programar sin descifrar la base
--    entera en cada arranque— y esto no añade nada que no se dedujera de
--    ellas. Lo que **no** está aquí es de qué son los avisos: eso sigue
--    viniendo del catálogo cerrado del cliente.
--
-- 3. **Los techos se guardan, pero el máximo lo pone el cliente.** La columna
--    admite números y la restricción de rango los acota, pero quien impide
--    subirlos por encima de lo que permite el Documento 13 es
--    `limitesValidos` en el cliente. Guardar aquí un tres no significa que se
--    puedan enviar tres: significa que la persona no ha pedido menos.
--
-- 4. **Nada de esto abre una puerta nueva.** La tabla ya tiene su RLS desde
--    la migración 0002 y estas columnas la heredan. No hay política nueva
--    porque no hace falta ninguna.

alter table public.user_settings
  -- Cuánto se nombra en la pantalla bloqueada. `generico` no dice ni de qué
  -- módulo es; `area` dice «tu momento de oración» y nada más. Por defecto el
  -- discreto: la vista previa la enciende quien quiere (Documento 13).
  add column notification_detail varchar(10) not null default 'generico',

  -- Minutos desde medianoche, hora local. 22:00 a 07:00 por defecto: nadie
  -- quiere un devocional de madrugada.
  add column quiet_from_minute integer not null default 1320,
  add column quiet_to_minute integer not null default 420,

  -- Techos de frecuencia. Los del Documento 13 como valor de partida; la
  -- persona puede bajarlos.
  add column max_spiritual_per_day integer not null default 3,
  add column max_summaries_per_day integer not null default 1,
  add column max_promotional_per_week integer not null default 1,

  -- Los promocionales exigen consentimiento explícito, así que empiezan en
  -- «no» aunque el interruptor general esté encendido.
  add column promotional_consent boolean not null default false;

alter table public.user_settings
  add constraint user_settings_detalle_valido
    check (notification_detail in ('generico', 'area')),
  -- 1440 es el día entero. Un minuto fuera de rango dejaría el horario de
  -- silencio en un estado que el cliente no sabe interpretar.
  add constraint user_settings_silencio_valido
    check (quiet_from_minute between 0 and 1439 and quiet_to_minute between 0 and 1439),
  -- Cero es una elección válida: «no quiero ninguno». El tope de arriba es el
  -- del documento, y existe para que una fila manipulada no pueda pedir más.
  add constraint user_settings_limites_validos
    check (
      max_spiritual_per_day between 0 and 3
      and max_summaries_per_day between 0 and 1
      and max_promotional_per_week between 0 and 1
    );

comment on column public.user_settings.notification_detail is
  'Cuánto se nombra en la pantalla bloqueada. Nunca contenido: el texto sale de un catálogo cerrado.';
comment on column public.user_settings.quiet_from_minute is
  'Inicio del horario de silencio, en minutos locales. Solo lo atraviesan los avisos críticos de seguridad.';

-- ───────────────────────────────────────────────────────────
-- 0021_eliminacion_de_cuentas.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0021 — La eliminación de cuenta se ejecuta (Documentos 5, 12, 13).
--
-- Desde la 0002 se podía **pedir** la eliminación. Nadie la hacía: la fila se
-- quedaba en `pendiente` para siempre, con la aplicación diciendo «se
-- eliminará dentro de N días».
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **El plazo lo pone el servidor.** Antes lo mandaba el cliente y solo se
--    exigía que fuera posterior a la solicitud: un segundo bastaba. Mientras
--    nadie ejecutaba nada daba igual. Ahora, quien robara una sesión podría
--    borrar la cuenta de otra persona en el acto y sin vuelta atrás.
--
-- 2. **Se borra al usuario de `auth.users` y lo demás cae detrás.** Todas las
--    tablas personales cuelgan de él con `on delete cascade`. Borrar tabla por
--    tabla obligaría a acordarse de esta función cada vez que se añada una.
--
-- 3. **Cada cuenta va por separado.** Que una falle no puede dejar a las demás
--    sin borrar. La que falla sigue `pendiente` y se reintenta al día
--    siguiente.
--
-- 4. **De lo hecho queda un número y una fecha, y nada más.** El identificador
--    de la solicitud es aleatorio y no apunta a nadie una vez borrada la fila.
--    Sirve para demostrar que se cumplió y para que el teléfono de esa persona
--    sepa que ya puede borrar lo que guarda. Con el identificador del
--    **usuario** no se podría: quien comparte iglesia con alguien lo conoce, y
--    podría preguntar si se ha dado de baja.
--
-- 5. **Los archivos van aparte.** Supabase no deja borrar de Storage con SQL:
--    se iría la fila y se quedaría el archivo. Lo hace la función Edge
--    `limpieza`, a la que esta migración dice qué archivos ya no tienen
--    cuenta. Entre una cosa y otra son ruido: la clave de cada archivo estaba
--    en la ficha, que ya no existe.
--
-- Reversión: `select cron.unschedule('qfaith-eliminar-cuentas');` detiene el
-- proceso. Lo ya eliminado no se puede recuperar, que es de lo que se trata.

-- ── El plazo ─────────────────────────────────────────────────────────────

create or replace function public.fn_fijar_plazo_de_eliminacion()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.requested_at := now();
  -- Los mismos 30 días que la papelera. La aplicación los anuncia antes de
  -- confirmar (`DIAS_DE_GRACIA`): si cambian aquí, cambian allí.
  new.scheduled_for := now() + interval '30 days';
  new.status := 'pendiente';
  new.cancelled_at := null;
  new.completed_at := null;
  return new;
end
$$;

create trigger account_deletion_requests_plazo
  before insert on public.account_deletion_requests
  for each row execute function public.fn_fijar_plazo_de_eliminacion();

-- Las que ya existían también cumplen el plazo entero.
update public.account_deletion_requests
   set scheduled_for = greatest(scheduled_for, requested_at + interval '30 days')
 where status = 'pendiente';

-- Lo único que se puede hacer con una solicitud es cancelarla. Las columnas se
-- cierran además de la política: `with check` no ve la fila anterior, así que
-- no puede saber si alguien ha movido la fecha.
revoke update on public.account_deletion_requests from authenticated;
grant update (status, cancelled_at) on public.account_deletion_requests to authenticated;

drop policy account_deletion_requests_cancelacion_propia on public.account_deletion_requests;
create policy account_deletion_requests_cancelacion_propia on public.account_deletion_requests
  for update using (user_id = (select auth.uid()) and status = 'pendiente')
  with check (user_id = (select auth.uid()) and status = 'cancelada');

-- ── Lo que queda después ─────────────────────────────────────────────────

create table public.completed_account_deletions (
  -- El de la solicitud. Ver decisión 4: no hay forma de llegar de aquí a nadie.
  request_id uuid primary key,
  completed_at timestamptz not null default now()
);

comment on table public.completed_account_deletions is
  'Prueba de que una eliminación se ejecutó. Nunca de quién era la cuenta.';

alter table public.completed_account_deletions enable row level security;
alter table public.completed_account_deletions force row level security;
revoke all on public.completed_account_deletions from anon, authenticated;

/* Cuáles de estas solicitudes se han ejecutado ya.
 *
 * La llama un teléfono **sin sesión**, porque la cuenta ya no existe. Solo
 * contesta a quien trae el identificador de la solicitud, que únicamente ha
 * visto su dueño. */
create or replace function public.fn_eliminaciones_completadas(p_solicitudes uuid[])
returns setof uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select request_id
    from public.completed_account_deletions
   where request_id = any (p_solicitudes[1:20]);
$$;

revoke all on function public.fn_eliminaciones_completadas(uuid[]) from public;
grant execute on function public.fn_eliminaciones_completadas(uuid[]) to anon, authenticated;

-- ── El borrado ───────────────────────────────────────────────────────────

create or replace function public.fn_eliminar_cuentas_vencidas(p_maximo integer default 100)
returns table (eliminadas integer, fallidas integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_solicitud record;
begin
  eliminadas := 0;
  fallidas := 0;

  -- `for update`: quien cancele en este momento llega antes o después, nunca a
  -- medias. `skip locked`: si está cancelando ahora mismo, se le deja.
  for v_solicitud in
    select id, user_id
      from public.account_deletion_requests
     where status = 'pendiente' and scheduled_for <= now()
     order by scheduled_for
     limit p_maximo
       for update skip locked
  loop
    begin
      insert into public.completed_account_deletions (request_id) values (v_solicitud.id);

      -- La auditoría se conserva sin nadie detrás: el usuario queda a nulo por
      -- su clave foránea, y aquí se va lo demás que podría señalarle.
      update public.audit_events
         set ip_hash = null, metadata = '{}'::jsonb
       where user_id = v_solicitud.user_id;

      delete from auth.users where id = v_solicitud.user_id;
      eliminadas := eliminadas + 1;
    exception
      when others then
        fallidas := fallidas + 1;
        -- Solo el código. El texto del error puede llevar datos de la fila
        -- (invariante 2).
        raise warning 'No se pudo eliminar una cuenta (%)', sqlstate;
    end;
  end loop;

  return next;
end
$$;

-- Nadie con sesión puede lanzarlo, ni para su propia cuenta: el camino es la
-- solicitud, que se puede cancelar.
revoke all on function public.fn_eliminar_cuentas_vencidas(integer)
  from public, anon, authenticated;
grant execute on function public.fn_eliminar_cuentas_vencidas(integer) to service_role;

-- ── Los archivos que se quedan sin cuenta ────────────────────────────────

create or replace function public.fn_archivos_sin_cuenta(p_maximo integer default 500)
returns setof text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select objeto.name
    from storage.objects objeto
   where objeto.bucket_id = 'archivos-privados'
     and not exists (
       select 1 from auth.users usuario
        where usuario.id::text = split_part(objeto.name, '/', 1)
     )
   order by objeto.name
   limit p_maximo;
$$;

comment on function public.fn_archivos_sin_cuenta(integer) is
  'Archivos cuyo dueño ya no existe. Los borra la función Edge `limpieza`.';

revoke all on function public.fn_archivos_sin_cuenta(integer) from public, anon, authenticated;
grant execute on function public.fn_archivos_sin_cuenta(integer) to service_role;

-- ── Todos los días ───────────────────────────────────────────────────────
--
-- `pg_cron` viene con Supabase. En un PostgreSQL local no está y se salta con
-- un aviso; en el proyecto real, si no se pudiera programar, la migración
-- **falla entera**: aplicarla sin que nada la ejecute es volver a donde
-- estábamos, y sin que se note.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule(
      'qfaith-eliminar-cuentas',
      '17 3 * * *',
      'select * from public.fn_eliminar_cuentas_vencidas()'
    );
  else
    raise notice 'pg_cron no está disponible: las eliminaciones no se ejecutarán solas.';
  end if;
end
$$;

-- ───────────────────────────────────────────────────────────
-- 0022_papelera.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0022 — La papelera se vacía a los 30 días (Documentos 4, 7 y 12).
--
-- Lo que se borra se marca con `deleted_at` desde la 0003, y los documentos
-- dicen que a los 30 días desaparece. Nadie lo hacía desaparecer: el servidor
-- lo guardaba para siempre, y en la aplicación tampoco se podía recuperar.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **La fecha la pone el servidor.** La mandaba el cliente. Mientras nadie
--    purgaba daba igual; ahora, un teléfono con el reloj adelantado —o quien
--    robara una sesión— podría hacer que lo borrado desapareciera esa misma
--    noche. Y una vez puesta no se mueve: corregir algo que ya estaba en la
--    papelera no le alarga ni le acorta la espera.
--
-- 2. **Lo que ya estaba en la papelera cumple el plazo entero desde hoy.**
--    Nunca hubo dónde recuperarlo. Contar desde que se borró sería destruirlo
--    sin haber dado la oportunidad que se prometió.
--
-- 3. **De lo purgado queda el identificador, y nada más.** Los demás
--    dispositivos tienen su copia cifrada y hay que decirles que la quiten: un
--    registro que ya no está no aparece en ninguna descarga. Solo lo lee su
--    dueño, no dice qué era, y se va con la cuenta.
--
-- 4. **Se anota con un disparador y no en la función que purga.** Borrar una
--    petición se lleva sus avances en cascada, y de esos también hay que
--    avisar. El disparador los ve todos, vengan de donde vengan.
--
-- 5. **Cada tabla va por separado.** Que una falle no puede dejar las demás
--    sin purgar. Lo que falte se reintenta al día siguiente.
--
-- 6. **Los archivos van aparte**, como en la 0021: SQL no puede borrarlos de
--    Storage. Se borran los de las fichas **purgadas**, no los que no tienen
--    ficha: un archivo sin ficha puede ser uno que está terminando de subir.
--
-- Reversión: `select cron.unschedule('qfaith-purgar-papelera');` detiene el
-- proceso. Lo ya purgado no se puede recuperar, que es de lo que se trata.

-- ── La fecha la pone el servidor ─────────────────────────────────────────

create or replace function public.fn_fechar_papelera()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.deleted_at is null then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    if old.deleted_at is not null then
      new.deleted_at := old.deleted_at;
      return new;
    end if;
  end if;
  new.deleted_at := now();
  return new;
end
$$;

-- ── Lo que queda después ─────────────────────────────────────────────────

create table public.purged_records (
  user_id uuid not null references auth.users (id) on delete cascade,
  entity_type varchar(40) not null,
  entity_id uuid not null,
  -- De la misma secuencia que los registros: con un solo cursor, cada
  -- dispositivo sabe hasta dónde ha leído de lo uno y de lo otro.
  revision bigint not null,
  purged_at timestamptz not null default now(),
  -- Lo mismo se puede purgar dos veces: alguien lo recupera desde un teléfono
  -- que llevaba meses sin conexión y lo vuelve a borrar. Vale el último aviso.
  primary key (user_id, entity_type, entity_id)
);

comment on table public.purged_records is
  'Qué registros han desaparecido de la papelera, para que los demás dispositivos '
  'quiten su copia. Solo identificadores: nunca qué decían.';

create index purged_records_user_revision_idx on public.purged_records (user_id, revision);

alter table public.purged_records enable row level security;
alter table public.purged_records force row level security;
revoke all on public.purged_records from anon, authenticated;
grant select on public.purged_records to authenticated;

create policy purged_records_lectura_propia on public.purged_records
  for select using (user_id = (select auth.uid()));

create or replace function public.fn_anotar_purga()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  -- Si es la cuenta entera la que se va, no queda nadie a quien avisar.
  if exists (select 1 from auth.users where id = old.user_id) then
    insert into public.purged_records (user_id, entity_type, entity_id, revision)
    values (old.user_id, tg_table_name, old.id, nextval('public.sync_revision_seq'))
    on conflict (user_id, entity_type, entity_id)
      do update set revision = excluded.revision, purged_at = now();
  end if;
  return null;
end
$$;

revoke all on function public.fn_anotar_purga() from public, anon, authenticated;

-- ── En cada tabla ────────────────────────────────────────────────────────
--
-- Una tabla sincronizable nueva necesita sus dos disparadores. Si se olvidan,
-- lo dice la batería 10.

do $$
declare
  v_tabla text;
begin
  foreach v_tabla in array array[
    'journal_entries', 'prayers', 'prayer_updates', 'habits', 'habit_logs',
    'bible_notes', 'bible_highlights', 'bible_bookmarks', 'life_library_items',
    'memorials', 'ai_conversations', 'ai_messages', 'sermon_notes', 'sermon_actions',
    'spiritual_pulses', 'user_reading_plans', 'reading_progress', 'private_media'
  ] loop
    -- Ver decisión 2. Antes de poner el disparador, que ya no dejaría mover la
    -- fecha. La revisión sube sola, así que los dispositivos se enteran.
    execute format(
      'update public.%I set deleted_at = now() where deleted_at is not null', v_tabla);

    execute format(
      'create trigger %I before insert or update on public.%I
         for each row execute function public.fn_fechar_papelera()',
      v_tabla || '_papelera', v_tabla);
    execute format(
      'create trigger %I after delete on public.%I
         for each row execute function public.fn_anotar_purga()',
      v_tabla || '_purga', v_tabla);

    -- Sin él, la purga recorrería cada noche todo lo de todo el mundo para
    -- encontrar lo poco que hay borrado.
    execute format(
      'create index if not exists %I on public.%I (deleted_at) where deleted_at is not null',
      v_tabla || '_papelera_idx', v_tabla);
  end loop;
end
$$;

-- Purgar una petición se lleva en cascada lo que se compartió de ella, y este
-- era el único de esos enlaces que se buscaba recorriendo la tabla entera.
create index if not exists prayer_shares_prayer_idx on public.prayer_shares (prayer_id);

-- ── La purga ─────────────────────────────────────────────────────────────

create or replace function public.fn_purgar_papelera(p_maximo integer default 5000)
returns table (purgados bigint, tablas_fallidas integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tabla regclass;
  v_filas bigint;
begin
  purgados := 0;
  tablas_fallidas := 0;

  -- Las tablas son las que avisan de lo que purgan. Purgar una que no avisara
  -- dejaría la copia de los demás dispositivos donde está.
  for v_tabla in
    select tgrelid::regclass
      from pg_trigger
     where tgfoid = 'public.fn_anotar_purga()'::regprocedure
     order by tgrelid::regclass::text
  loop
    begin
      -- `for update`: quien lo esté sacando de la papelera en este momento
      -- llega antes o después, nunca a medias. `skip locked`: si está en ello
      -- ahora mismo, se le deja.
      execute format(
        'with vencidos as (
           select id from %1$s
            where deleted_at <= now() - interval ''30 days''
            order by deleted_at
            limit $1
              for update skip locked
         )
         delete from %1$s registro using vencidos where registro.id = vencidos.id',
        v_tabla) using p_maximo;
      get diagnostics v_filas = row_count;
      purgados := purgados + v_filas;
    exception
      when others then
        tablas_fallidas := tablas_fallidas + 1;
        -- Solo la tabla y el código. El texto del error puede llevar datos de
        -- la fila (invariante 2).
        raise warning 'No se pudo purgar % (%)', v_tabla, sqlstate;
    end;
  end loop;

  return next;
end
$$;

comment on function public.fn_purgar_papelera(integer) is
  'Borra lo que lleva 30 días en la papelera. El plazo es el mismo que enseña la '
  'aplicación (DIAS_DE_PAPELERA): si cambia aquí, cambia allí.';

-- Nadie con sesión: lo que alguien borra puede sacarlo de la papelera, y si
-- pudiera vaciarla, quien robara la sesión también.
revoke all on function public.fn_purgar_papelera(integer) from public, anon, authenticated;
grant execute on function public.fn_purgar_papelera(integer) to service_role;

-- ── Los archivos de las fichas purgadas ──────────────────────────────────
--
-- La misma función que ya llama `limpieza`, con el mismo nombre para no tener
-- que volver a desplegarla.

create or replace function public.fn_archivos_sin_cuenta(p_maximo integer default 500)
returns setof text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select objeto.name
    from storage.objects objeto
   where objeto.bucket_id = 'archivos-privados'
     and (
       not exists (
         select 1 from auth.users usuario
          where usuario.id::text = split_part(objeto.name, '/', 1)
       )
       or (
         -- La ruta es siempre {user_id}/{id} (0016).
         objeto.name in (
           select purgado.user_id::text || '/' || purgado.entity_id::text
             from public.purged_records purgado
            where purgado.entity_type = 'private_media'
         )
         -- Purgada y vuelta a subir desde otro dispositivo: vuelve a usarse.
         and not exists (
           select 1 from public.private_media ficha where ficha.storage_path = objeto.name
         )
       )
     )
   order by objeto.name
   limit p_maximo;
$$;

comment on function public.fn_archivos_sin_cuenta(integer) is
  'Archivos cuyo dueño ya no existe o cuya ficha se purgó. Los borra la función '
  'Edge `limpieza`.';

revoke all on function public.fn_archivos_sin_cuenta(integer) from public, anon, authenticated;
grant execute on function public.fn_archivos_sin_cuenta(integer) to service_role;

-- ── Todos los días ───────────────────────────────────────────────────────
--
-- Después de eliminar cuentas (03:17) y antes de que `limpieza` pase por los
-- archivos (03:47). Igual que en la 0021: en local se salta con un aviso, y en
-- el proyecto real la migración falla entera si no se puede programar.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule(
      'qfaith-purgar-papelera',
      '37 3 * * *',
      'select * from public.fn_purgar_papelera()'
    );
  else
    raise notice 'pg_cron no está disponible: la papelera no se vaciará sola.';
  end if;
end
$$;

-- ───────────────────────────────────────────────────────────
-- 0023_contrasena_unica.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0023 — El contenido se abre con la contraseña (Documento 5).
--
-- Antes la clave maestra se cerraba con una frase de 24 palabras. Ahora se
-- cierra con una llave que sale de la contraseña, en el teléfono.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **El servidor sigue sin poder abrir nada.** Lo que recibe Supabase Auth ya
--    no es la contraseña de la persona, sino un secreto derivado de ella, y con
--    ese secreto no se puede calcular la llave del sobre. Ver
--    `src/shared/services/crypto/contrasena.ts`.
--
-- 2. **`frase` se sigue admitiendo.** Rechazarla haría fallar esta migración si
--    queda alguna cuenta de prueba, y esa fila se sustituye sola la primera vez
--    que su dueño entra.
--
-- 3. **Los mínimos de Argon2id no se tocan.** Ahora importan más: la contraseña
--    la elige una persona y la frase la elegía el azar.
--
-- Reversión: volver a poner la restricción con solo 'frase' exige que antes no
-- quede ninguna fila con 'contrasena'. No se debe hacer con cuentas reales.

alter table public.recovery_configurations
  drop constraint recovery_configurations_metodo_valido;

alter table public.recovery_configurations
  add constraint recovery_configurations_metodo_valido
    check (recovery_method in ('contrasena', 'frase'));

alter table public.recovery_configurations
  alter column recovery_method set default 'contrasena';

comment on table public.recovery_configurations is
  'La clave maestra cerrada con la contraseña, y cómo se derivó. Nunca la contraseña.';
comment on column public.recovery_configurations.encrypted_recovery_envelope is
  'Lo abre una llave derivada de la contraseña que nunca sale del teléfono.';
comment on column public.user_key_envelopes.key_type is
  'contenido: clave de un tipo de contenido. maestra_envuelta: una clave maestra anterior cerrada con la actual.';

-- ───────────────────────────────────────────────────────────
-- 0024_dispositivos_retirados.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0024 — Un dispositivo retirado deja de poder entrar (Documento 5).
--
-- «Un dispositivo revocado no puede sincronizar.» Hasta ahora retirar uno solo
-- cambiaba una palabra en la lista: ese teléfono seguía teniendo su sesión, y con
-- ella leía y escribía igual que antes.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Se ata cada dispositivo a la sesión con la que habla.** El identificador
--    de la sesión va dentro del token y lo firma Supabase, así que el dispositivo
--    no lo puede inventar ni callar. Un campo mandado por el cliente sí podría.
--
-- 2. **Al retirarlo se borra su sesión.** Con eso no puede renovar el token ni
--    cambiar la contraseña o el correo de la cuenta, que es lo peor que podría
--    hacer quien se encuentre un teléfono.
--
-- 3. **Y además se le cierran las tablas.** Un token ya emitido vale hasta una
--    hora aunque su sesión no exista. La política es restrictiva: se suma a las
--    que hay y no puede abrir nada que ellas cierren.
--
-- 4. **Da un error en lugar de cero filas.** Un teléfono que lee «no hay nada»
--    puede creer que la cuenta está vacía y actuar en consecuencia.
--
-- 5. **Retirar no tiene vuelta atrás.** Quien vuelve a entrar en ese teléfono con
--    la contraseña estrena otra fila. Si se pudiera reactivar, bastaría con que
--    la aplicación se diera de alta otra vez para saltárselo.
--
-- 6. **El teléfono retirado puede preguntarlo sin sesión.** Tiene que saber que no
--    es una sesión caducada sin más, porque entonces además borra la clave que
--    guarda. Pregunta con su identificador, que es aleatorio y solo conocen los
--    dispositivos de esa cuenta.
--
-- Reversión: borrar las políticas `dispositivo_autorizado`, el disparador
-- `devices_sesion` y las tres funciones. Lo retirado sigue marcado.

alter table public.devices add column session_id uuid;

comment on column public.devices.session_id is
  'Sesión de Supabase Auth con la que habló por última vez. Lo pone el servidor.';

-- Para mirar en cada consulta si la sesión es de uno retirado.
create index devices_retirados_idx on public.devices (session_id) where status = 'revoked';

create or replace function public.fn_atar_dispositivo_a_su_sesion()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_sesion uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
begin
  if tg_op = 'INSERT' then
    new.session_id := v_sesion;
    return new;
  end if;

  if old.status = 'revoked' then
    return old;
  end if;

  -- Quien retira un teléfono es otro, y no puede dejarle puesta su sesión. Lo
  -- único que distingue al propio dispositivo es que anuncia que está ahí.
  if v_sesion is not null and new.last_seen_at is distinct from old.last_seen_at then
    new.session_id := v_sesion;
  else
    new.session_id := old.session_id;
  end if;

  if new.status = 'revoked' then
    new.session_id := old.session_id;
    new.push_token := null;
    begin
      delete from auth.sessions where id = old.session_id and user_id = old.user_id;
    exception
      -- Si la plataforma dejara de permitirlo, retirar tiene que seguir
      -- funcionando: las tablas se le cierran igual.
      when insufficient_privilege then null;
    end;
  end if;
  return new;
end
$$;

revoke all on function public.fn_atar_dispositivo_a_su_sesion() from public, anon, authenticated;

create trigger devices_sesion
  before insert or update on public.devices
  for each row execute function public.fn_atar_dispositivo_a_su_sesion();

-- `security definer` porque `devices` tiene esta misma política: preguntarle como
-- usuario volvería a llamar aquí.
create or replace function public.fn_dispositivo_autorizado()
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if exists (
    select 1 from public.devices
     where session_id = nullif(auth.jwt() ->> 'session_id', '')::uuid
       and user_id = auth.uid()
       and status = 'revoked'
  ) then
    -- PostgREST convierte `PTnnn` en ese código HTTP. La aplicación lo reconoce
    -- y cierra la sesión de ese teléfono.
    raise exception using errcode = 'PT401', message = 'dispositivo retirado';
  end if;
  return true;
end
$$;

revoke all on function public.fn_dispositivo_autorizado() from public, anon;
grant execute on function public.fn_dispositivo_autorizado() to authenticated;

create or replace function public.fn_dispositivos_retirados(p_dispositivos uuid[])
returns setof uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select id from public.devices where id = any (p_dispositivos[1:20]) and status = 'revoked';
$$;

revoke all on function public.fn_dispositivos_retirados(uuid[]) from public;
grant execute on function public.fn_dispositivos_retirados(uuid[]) to anon, authenticated;

-- ── En cada tabla ────────────────────────────────────────────────────────
--
-- En todas, también en las que no son privadas: es más fácil comprobar que no
-- falta ninguna que razonar cuáles sobran. Una tabla nueva necesita la suya; si
-- se olvida, lo dice la batería 11.

do $$
declare
  v_tabla text;
begin
  for v_tabla in
    select c.relname from pg_class c
     where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relrowsecurity
  loop
    execute format(
      'create policy dispositivo_autorizado on public.%I as restrictive for all to authenticated '
      'using ((select public.fn_dispositivo_autorizado()))', v_tabla);
  end loop;
end $$;

create policy dispositivo_autorizado on storage.objects
  as restrictive for all to authenticated
  using (bucket_id <> 'archivos-privados' or (select public.fn_dispositivo_autorizado()));

-- ───────────────────────────────────────────────────────────
-- 0025_buscar_en_la_biblia.sql
-- ───────────────────────────────────────────────────────────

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

-- ───────────────────────────────────────────────────────────
-- 0026_compartir_en_la_iglesia.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0026 — Compartir una petición con la iglesia (Documentos 8 y 12).
--
-- Compartir es sellar una copia para cada persona, así que lo primero es que sea
-- cierto quién está en cada sitio. No lo era: las políticas de la 0012 comprueban
-- de quién es la fila, pero no qué se escribe en ella, y cualquiera con cuenta
-- podía apuntarse a una iglesia como pastor en activo, a un grupo como líder, o
-- declararse mentor de alguien que nunca lo aceptó.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Entrar en un sitio son dos actos de dos personas.** Quien entra lo pide y
--    quien lidera lo acepta; un acompañamiento lo pide quien va a ser acompañado y
--    lo acepta quien acompaña. Lo comprueban disparadores, porque una política no
--    ve a la vez la fila de antes y la de después.
--
-- 2. **Los roles no se dan desde la aplicación.** No hay pantalla para hacerlo, y
--    sin pantalla no hay motivo para que una petición suelta pueda. Quien lidera
--    tampoco puede sacar a otra persona que lidera.
--
-- 3. **Cada copia dice por dónde llega**: la iglesia, el grupo, el acompañamiento o
--    el pastor. Se lee solo mientras las dos personas sigan allí. Si alguien se va,
--    deja de leer, y lo que esa persona compartió por ese camino se retira.
--
-- 4. **Retirar borra.** Hasta ahora ponía una fecha y dejaba la copia guardada, con
--    lo que retirar dependía de que una política siguiera bien escrita. Ahora la
--    copia desaparece en ese momento, y no tiene vuelta atrás.
--
-- 5. **Las claves públicas dejan de poder listarse.** Con ellas iba el identificador
--    de todas las cuentas. Se entregan con una función, y solo las de las personas a
--    las que quien pregunta puede compartir algo por ese camino.
--
-- 6. **El nombre es el que cada persona pone para esa iglesia.** Hace falta para
--    saber a quién se acepta y de quién es una petición. No se abre `profiles`, que
--    lleva además el país y el año de nacimiento. Al salir se borra.
--
-- Lo que esto **no** resuelve: las claves públicas las reparte el servidor, y un
-- servidor que mintiera podría dar la suya en lugar de la de alguien. Afecta solo a
-- lo que se comparta a partir de ahí, nunca a lo privado. Está anotado en la skill
-- `qfaith-seguridad`.
--
-- Reversión: borrar los disparadores y las funciones de este archivo, y volver a
-- crear las políticas de la 0012. Lo retirado no se recupera.

-- ── Pertenecer a una iglesia ─────────────────────────────────────────────

alter table public.church_memberships
  add column display_name text,
  add constraint church_memberships_nombre_valido
    check (display_name is null or length(trim(display_name)) between 1 and 80);

comment on column public.church_memberships.display_name is
  'Con qué nombre quiere que le vean en esta iglesia. Lo escribe la propia persona.';

create or replace function public.fn_proteger_membresia()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  -- El panel de Supabase y los procesos del servidor no pasan por aquí: es donde
  -- se nombra a la primera persona que lidera una iglesia.
  if current_user <> 'authenticated' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.role := 'member';
    new.membership_status := 'pending';
    new.joined_at := null;
    new.invited_by := null;
    return new;
  end if;

  if (new.church_id, new.user_id, new.role, new.joined_at, new.invited_by)
     is distinct from (old.church_id, old.user_id, old.role, old.joined_at, old.invited_by) then
    raise insufficient_privilege using message = 'eso no se cambia desde la aplicación';
  end if;

  if new.user_id = (select auth.uid()) then
    if old.membership_status = 'active' and new.membership_status = 'pending' then
      -- Pedirlo otra vez no saca a quien ya está dentro.
      new.membership_status := 'active';
    elsif new.membership_status is distinct from old.membership_status
          and new.membership_status not in ('left', 'pending') then
      raise insufficient_privilege using message = 'nadie se acepta a sí mismo';
    end if;
  elsif old.membership_status = 'left'
        or old.role in ('leader', 'pastor', 'administrator')
        or new.membership_status not in ('active', 'inactive')
        or new.display_name is distinct from old.display_name then
    raise insufficient_privilege using message = 'eso lo decide la otra persona';
  end if;

  if new.membership_status = 'active' and old.membership_status <> 'active' then
    new.joined_at := now();
  elsif new.membership_status in ('left', 'inactive') then
    -- Quien vuelva lo hará como cualquiera, no con el rol que tuvo.
    new.role := 'member';
  end if;
  if new.membership_status = 'left' then
    new.display_name := null;
  end if;
  return new;
end
$$;

create trigger church_memberships_proteger
  before insert or update on public.church_memberships
  for each row execute function public.fn_proteger_membresia();

-- Quien está dentro ve a quien está dentro. Quien ha pedido entrar solo lo ven las
-- personas que tienen que contestar, y quien se fue, nadie.
drop policy church_memberships_lectura on public.church_memberships;
create policy church_memberships_lectura on public.church_memberships
  for select using (
    user_id = (select auth.uid())
    or (membership_status = 'active' and public.fn_es_miembro_activo(church_id))
    or (membership_status <> 'left' and public.fn_lidera_iglesia(church_id))
  );

-- ── Pertenecer a un grupo ────────────────────────────────────────────────

create or replace function public.fn_lidera_grupo(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.church_groups g
     where g.id = p_group_id
       and public.fn_es_miembro_activo(g.church_id)
       and (
         g.leader_user_id = (select auth.uid())
         or public.fn_lidera_iglesia(g.church_id)
         or exists (
           select 1 from public.group_memberships m
            where m.group_id = g.id and m.user_id = (select auth.uid())
              and m.status = 'active' and m.role = 'leader'
         )
       )
  );
$$;

comment on function public.fn_lidera_grupo(uuid) is
  'Permite aceptar a quien pide entrar. NUNCA leer contenido privado de nadie.';

revoke all on function public.fn_lidera_grupo(uuid) from public, anon;
grant execute on function public.fn_lidera_grupo(uuid) to authenticated;

create or replace function public.fn_proteger_membresia_de_grupo()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.role := 'member';
    new.status := 'pending';
    new.joined_at := null;
    return new;
  end if;

  if (new.group_id, new.user_id, new.role, new.joined_at)
     is distinct from (old.group_id, old.user_id, old.role, old.joined_at) then
    raise insufficient_privilege using message = 'eso no se cambia desde la aplicación';
  end if;

  if new.user_id = (select auth.uid()) then
    if old.status = 'active' and new.status = 'pending' then
      new.status := 'active';
    elsif new.status is distinct from old.status and new.status = 'active' then
      raise insufficient_privilege using message = 'nadie se acepta a sí mismo';
    end if;
  elsif old.status = 'left' or old.role = 'leader' or new.status = 'pending' then
    raise insufficient_privilege using message = 'eso lo decide la otra persona';
  end if;

  if new.status = 'active' and old.status <> 'active' then
    new.joined_at := now();
  elsif new.status = 'left' then
    new.role := 'member';
  end if;
  return new;
end
$$;

create trigger group_memberships_proteger
  before insert or update on public.group_memberships
  for each row execute function public.fn_proteger_membresia_de_grupo();

drop policy group_memberships_lectura on public.group_memberships;
create policy group_memberships_lectura on public.group_memberships
  for select using (
    user_id = (select auth.uid())
    or (status = 'active' and public.fn_pertenece_al_grupo(group_id))
    or public.fn_lidera_grupo(group_id)
  );

-- Los grupos solo los ve quien está en la iglesia, así que esto lo exige.
drop policy group_memberships_insercion_propia on public.group_memberships;
create policy group_memberships_insercion_propia on public.group_memberships
  for insert with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.church_groups g where g.id = group_id and g.status = 'active')
  );

drop policy group_memberships_actualizacion_propia on public.group_memberships;
create policy group_memberships_actualizacion on public.group_memberships
  for update using (user_id = (select auth.uid()) or public.fn_lidera_grupo(group_id))
  with check (user_id = (select auth.uid()) or public.fn_lidera_grupo(group_id));

-- ── Acompañar a alguien ──────────────────────────────────────────────────

create unique index mentor_relationships_una_abierta
  on public.mentor_relationships (mentor_user_id, mentee_user_id)
  where status in ('pending', 'active');

create or replace function public.fn_proteger_mentoria()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.started_at := null;
    new.ended_at := null;
    return new;
  end if;

  if (new.church_id, new.mentor_user_id, new.mentee_user_id, new.started_at)
     is distinct from (old.church_id, old.mentor_user_id, old.mentee_user_id, old.started_at) then
    raise insufficient_privilege using message = 'eso no se cambia desde la aplicación';
  end if;

  if new.status is distinct from old.status and not (
    (new.status = 'ended' and old.status in ('pending', 'active'))
    or (new.status in ('active', 'rejected') and old.status = 'pending'
        and new.mentor_user_id = (select auth.uid()))
  ) then
    raise insufficient_privilege using message = 'eso lo decide la otra persona';
  end if;
  if new.permissions is distinct from old.permissions
     and new.mentee_user_id <> (select auth.uid()) then
    raise insufficient_privilege using message = 'los permisos los da quien es acompañado';
  end if;

  if new.status = 'active' and old.status = 'pending' then
    new.started_at := now();
  end if;
  return new;
end
$$;

create trigger mentor_relationships_proteger
  before insert or update on public.mentor_relationships
  for each row execute function public.fn_proteger_mentoria();

-- «Cada usuario podrá elegir un mentor»: lo elige quien va a ser acompañado, entre
-- quienes su iglesia ha nombrado para eso. Las membresías solo las ve quien está en
-- esa iglesia, así que esto exige además estar en ella.
drop policy mentor_relationships_insercion on public.mentor_relationships;
create policy mentor_relationships_insercion on public.mentor_relationships
  for insert with check (
    mentee_user_id = (select auth.uid())
    and exists (
      select 1 from public.church_memberships m
       where m.church_id = mentor_relationships.church_id
         and m.user_id = mentor_relationships.mentor_user_id
         and m.membership_status = 'active'
         and m.role not in ('visitor', 'member')
    )
  );

-- ── Por dónde llega una copia ────────────────────────────────────────────

alter table public.prayer_shares
  add column shared_via varchar(20),
  add column shared_via_id uuid,
  add constraint prayer_shares_via_valida
    check (shared_via is null or shared_via in ('church', 'group', 'mentor', 'pastor')),
  add constraint prayer_shares_via_completa
    check ((shared_via is null) = (shared_via_id is null)),
  -- Va una por persona: lo que se manda a una iglesia entera se multiplica por
  -- quinientas. La aplicación deja escribir 2.200 letras, y esto le sobra.
  add constraint prayer_shares_tamano
    check (length(encrypted_shared_payload) <= 20000);

comment on column public.prayer_shares.shared_via is
  'Por dónde llega: la iglesia, un grupo, un acompañamiento o el pastor. La copia '
  'solo se lee mientras las dos personas sigan ahí.';

create index prayer_shares_via_idx
  on public.prayer_shares (shared_via_id, owner_user_id) where revoked_at is null;

/**
 * ¿Están las dos personas en ese camino, y en la dirección que toca?
 *
 * Solo contesta a una de las dos. Si contestara a cualquiera, serviría para
 * averiguar quién pertenece a qué iglesia.
 */
create or replace function public.fn_llega_por(
  p_via text,
  p_via_id uuid,
  p_de uuid,
  p_para uuid
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p_de <> p_para
     and (select auth.uid()) in (p_de, p_para)
     and case
       when p_via in ('church', 'pastor') then
         exists (
           select 1 from public.church_memberships
            where church_id = p_via_id and user_id = p_de and membership_status = 'active')
         and exists (
           select 1 from public.church_memberships
            where church_id = p_via_id and user_id = p_para and membership_status = 'active'
              and (p_via = 'church' or role = 'pastor'))
       when p_via = 'group' then
         exists (
           select 1 from public.group_memberships
            where group_id = p_via_id and user_id = p_de and status = 'active')
         and exists (
           select 1 from public.group_memberships
            where group_id = p_via_id and user_id = p_para and status = 'active')
       when p_via = 'mentor' then
         exists (
           select 1 from public.mentor_relationships
            where id = p_via_id and status = 'active'
              and mentee_user_id = p_de and mentor_user_id = p_para)
       else false
     end;
$$;

revoke all on function public.fn_llega_por(text, uuid, uuid, uuid) from public, anon;
grant execute on function public.fn_llega_por(text, uuid, uuid, uuid) to authenticated;

-- Usa la hora, así que no es `immutable`: con esa palabra el servidor puede
-- guardarse la respuesta de una vez para otra.
alter function public.fn_comparticion_vigente(timestamptz, timestamptz) stable;

drop policy prayer_shares_lectura_destinatario on public.prayer_shares;
create policy prayer_shares_lectura_destinatario on public.prayer_shares
  for select using (
    recipient_user_id = (select auth.uid())
    and public.fn_comparticion_vigente(revoked_at, expires_at)
    and public.fn_llega_por(shared_via, shared_via_id, owner_user_id, recipient_user_id)
  );

drop policy prayer_shares_insercion_propia on public.prayer_shares;
create policy prayer_shares_insercion_propia on public.prayer_shares
  for insert with check (
    owner_user_id = (select auth.uid())
    and exists (
      select 1 from public.prayers p
       where p.id = prayer_id and p.user_id = (select auth.uid()) and p.deleted_at is null
    )
    and public.fn_llega_por(shared_via, shared_via_id, owner_user_id, recipient_user_id)
  );

-- Después de enviarla solo se puede retirar o acortar. Si se pudiera cambiar a
-- quién va, lo que comprueba la política anterior no serviría de nada.
revoke insert, update on public.prayer_shares from authenticated;
grant insert (id, prayer_id, owner_user_id, recipient_user_id, shared_via, shared_via_id,
              encrypted_shared_payload, encrypted_content_key, nonce, expires_at)
  on public.prayer_shares to authenticated;
grant update (revoked_at, expires_at) on public.prayer_shares to authenticated;

-- ── Retirar ──────────────────────────────────────────────────────────────

create or replace function public.fn_borrar_copia_retirada()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if old.revoked_at is not null then
    return old;
  end if;
  if new.revoked_at is not null then
    new.revoked_at := now();
    new.encrypted_shared_payload := 'retirada';
    new.encrypted_content_key := 'retirada';
    new.nonce := 'retirada';
  end if;
  return new;
end
$$;

-- Las que ya estuvieran retiradas, antes de poner el disparador: después no se tocan.
update public.prayer_shares
   set encrypted_shared_payload = 'retirada', encrypted_content_key = 'retirada', nonce = 'retirada'
 where revoked_at is not null;

create trigger prayer_shares_retirar
  before update on public.prayer_shares
  for each row execute function public.fn_borrar_copia_retirada();

-- Quien sale de un sitio deja de estar en lo que cuelga de él, y retira lo que
-- compartió por ahí. `security definer` porque toca filas de las dos partes.
create or replace function public.fn_al_salir_de_la_iglesia()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'UPDATE' then
    if new.membership_status = 'active' then
      return null;
    end if;
  end if;

  update public.group_memberships set status = 'left', role = 'member'
   where user_id = old.user_id and status <> 'left'
     and group_id in (select id from public.church_groups where church_id = old.church_id);
  update public.mentor_relationships set status = 'ended', ended_at = now()
   where church_id = old.church_id and status in ('pending', 'active')
     and old.user_id in (mentor_user_id, mentee_user_id);
  update public.prayer_shares set revoked_at = now()
   where owner_user_id = old.user_id and revoked_at is null
     and shared_via in ('church', 'pastor') and shared_via_id = old.church_id;
  return null;
end
$$;

create trigger church_memberships_al_salir
  after update or delete on public.church_memberships
  for each row when (old.membership_status = 'active')
  execute function public.fn_al_salir_de_la_iglesia();

create or replace function public.fn_al_salir_del_grupo()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'UPDATE' then
    if new.status = 'active' then
      return null;
    end if;
  end if;
  update public.prayer_shares set revoked_at = now()
   where owner_user_id = old.user_id and revoked_at is null
     and shared_via = 'group' and shared_via_id = old.group_id;
  return null;
end
$$;

create trigger group_memberships_al_salir
  after update or delete on public.group_memberships
  for each row when (old.status = 'active')
  execute function public.fn_al_salir_del_grupo();

create or replace function public.fn_al_terminar_la_mentoria()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'UPDATE' then
    if new.status = 'active' then
      return null;
    end if;
  end if;
  update public.prayer_shares set revoked_at = now()
   where owner_user_id = old.mentee_user_id and revoked_at is null
     and shared_via = 'mentor' and shared_via_id = old.id;
  return null;
end
$$;

create trigger mentor_relationships_al_terminar
  after update or delete on public.mentor_relationships
  for each row when (old.status = 'active')
  execute function public.fn_al_terminar_la_mentoria();

-- Una petición en la papelera deja de estar compartida, también si se borró sin
-- conexión y llega más tarde. Sacarla de ahí no la vuelve a compartir.
create or replace function public.fn_al_borrar_la_peticion()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.prayer_shares set revoked_at = now()
   where prayer_id = new.id and revoked_at is null;
  return null;
end
$$;

create trigger prayers_al_borrar
  after update of deleted_at on public.prayers
  for each row when (old.deleted_at is null and new.deleted_at is not null)
  execute function public.fn_al_borrar_la_peticion();

-- Quien pide eliminar su cuenta tiene 30 días para arrepentirse, pero lo que los
-- demás ven de esa persona deja de verse ya.
create or replace function public.fn_al_pedir_la_eliminacion()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.prayer_shares set revoked_at = now()
   where owner_user_id = new.user_id and revoked_at is null;
  return null;
end
$$;

create trigger account_deletion_requests_comparticiones
  after insert on public.account_deletion_requests
  for each row execute function public.fn_al_pedir_la_eliminacion();

revoke all on function public.fn_al_salir_de_la_iglesia() from public, anon, authenticated;
revoke all on function public.fn_al_salir_del_grupo() from public, anon, authenticated;
revoke all on function public.fn_al_terminar_la_mentoria() from public, anon, authenticated;
revoke all on function public.fn_al_borrar_la_peticion() from public, anon, authenticated;
revoke all on function public.fn_al_pedir_la_eliminacion() from public, anon, authenticated;

-- ── A quién se le puede sellar algo ──────────────────────────────────────

drop policy user_sharing_keys_lectura on public.user_sharing_keys;
create policy user_sharing_keys_lectura_propia on public.user_sharing_keys
  for select using (user_id = (select auth.uid()));

-- Devuelve también a quien todavía no tiene clave, para poder decir que a esa
-- persona no le llegará. La persona de más sirve para saber que son demasiadas:
-- cortar la lista sin avisar dejaría fuera a alguien sin que nadie lo supiera.
create or replace function public.destinatarios_de_comparticion(p_via text, p_via_id uuid)
returns table (user_id uuid, public_key text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform public.fn_dispositivo_autorizado();
  return query
    select personas.id, claves.public_key
      from (
        select m.user_id as id from public.church_memberships m
         where p_via in ('church', 'pastor') and m.church_id = p_via_id
        union
        select g.user_id from public.group_memberships g
         where p_via = 'group' and g.group_id = p_via_id
        union
        select r.mentor_user_id from public.mentor_relationships r
         where p_via = 'mentor' and r.id = p_via_id
      ) personas
      left join public.user_sharing_keys claves on claves.user_id = personas.id
     where public.fn_llega_por(p_via, p_via_id, auth.uid(), personas.id)
     order by personas.id
     limit 501;
end
$$;

revoke all on function public.destinatarios_de_comparticion(text, uuid) from public, anon;
grant execute on function public.destinatarios_de_comparticion(text, uuid) to authenticated;

-- ── Inscribirse solo en lo que se puede ver ──────────────────────────────

drop policy event_registrations_insercion_propia on public.event_registrations;
create policy event_registrations_insercion_propia on public.event_registrations
  for insert with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.church_events e where e.id = event_id)
  );

-- ── Lo caducado y lo retirado ────────────────────────────────────────────

create or replace function public.fn_limpiar_comparticiones()
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  update public.prayer_shares set revoked_at = now()
   where revoked_at is null and expires_at <= now();
  delete from public.prayer_shares where revoked_at < now() - interval '30 days';
$$;

revoke all on function public.fn_limpiar_comparticiones() from public, anon, authenticated;
grant execute on function public.fn_limpiar_comparticiones() to service_role;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule(
      'qfaith-limpiar-comparticiones',
      '47 3 * * *',
      'select public.fn_limpiar_comparticiones()'
    );
  else
    raise notice 'pg_cron no está disponible: lo caducado no se borrará solo.';
  end if;
end
$$;

-- ───────────────────────────────────────────────────────────
-- 0027_dejar_de_recibir.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0027 — Dejar de recibir de una persona, y avisar de un abuso.
--
-- Desde la 0026 unas personas leen lo que escriben otras. Quien recibe tiene que
-- poder decir que no, y las tiendas lo exigen para publicar.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Quien envía no se entera.** Dejar de recibir se aplica al leer, no al
--    enviar: si esa persona desapareciera de los destinatarios, a quien comparte le
--    bastaría contar para saberlo. Lo mismo con quitar algo de la lista.
--
-- 2. **Es para los dos lados.** Quien deja de recibir de alguien tampoco le envía,
--    y lo que ya le había compartido se retira. Eso sí se nota, y es igual que
--    retirarlo a mano. Si una acompañaba a la otra, se termina.
--
-- 3. **No toca la vida de la iglesia.** Quien lidera sigue viendo quién pide
--    entrar, y nadie deja de figurar en ningún sitio.
--
-- 4. **El aviso no lleva el texto.** Va cifrado para quien lo recibió y aquí no se
--    puede leer; pedirlo abierto rompería lo que se promete al compartir. Lleva
--    quién, por dónde, por qué y cuándo. La persona de la que se avisa la pone el
--    servidor a partir de la copia: nadie puede señalar a quien no le ha escrito.
--
-- 5. **Suspender es solo para compartir.** Quien está suspendido no envía, y lo
--    que envió deja de verse. Su diario y lo demás no se tocan: moderar no puede
--    servir para quitarle a nadie lo suyo. No se usa `profiles.account_status`
--    porque esa columna la puede cambiar cada persona en su fila.
--
-- Reversión: devolver `fn_llega_por`, `destinatarios_de_comparticion`,
-- `fn_limpiar_comparticiones` y las tres políticas a como las deja la 0026, y borrar
-- las cuatro tablas y las cuatro funciones nuevas. Se perdería a quién se había
-- dejado de recibir.

-- ── Tablas ───────────────────────────────────────────────────────────────

create table public.user_blocks (
  user_id uuid not null references auth.users (id) on delete cascade,
  blocked_user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),

  primary key (user_id, blocked_user_id),
  constraint user_blocks_distintos check (user_id <> blocked_user_id)
);

create index user_blocks_blocked_idx on public.user_blocks (blocked_user_id);

comment on table public.user_blocks is
  'De quién no se quiere recibir nada. Solo lo ve quien lo decide.';

create table public.hidden_prayer_shares (
  user_id uuid not null references auth.users (id) on delete cascade,
  prayer_share_id uuid not null references public.prayer_shares (id) on delete cascade,
  created_at timestamptz not null default now(),

  primary key (user_id, prayer_share_id)
);

create index hidden_prayer_shares_share_idx on public.hidden_prayer_shares (prayer_share_id);

comment on table public.hidden_prayer_shares is
  'Copias recibidas que se han quitado de la lista. Quien las compartió no lo ve.';

create table public.abuse_reports (
  id uuid primary key default gen_random_uuid(),
  -- Quien avisa puede irse sin llevarse el aviso; con la otra cuenta, sobra.
  reporter_user_id uuid references auth.users (id) on delete set null,
  reported_user_id uuid not null references auth.users (id) on delete cascade,
  -- Sin clave ajena: la copia se borra antes de que se mire el aviso.
  prayer_id uuid not null,
  shared_via varchar(20),
  shared_via_id uuid,
  reason varchar(20) not null,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,

  constraint abuse_reports_uno_por_peticion unique (reporter_user_id, prayer_id),
  constraint abuse_reports_motivo_valido
    check (reason in ('harassment', 'hate', 'sexual', 'privacy', 'fraud', 'other'))
);

create index abuse_reports_por_revisar_idx
  on public.abuse_reports (created_at) where reviewed_at is null;
create index abuse_reports_reported_idx on public.abuse_reports (reported_user_id);

comment on table public.abuse_reports is
  'Avisos de abuso, sin el texto. Se revisan desde el panel; la aplicación no los lee.';

create table public.sharing_suspensions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  -- Sin fecha, hasta que se quite.
  suspended_until timestamptz
);

comment on table public.sharing_suspensions is
  'Quién no puede compartir. Se escribe desde el panel. No afecta a nada privado.';

do $$
declare
  v_tabla text;
begin
  foreach v_tabla in array array[
    'user_blocks', 'hidden_prayer_shares', 'abuse_reports', 'sharing_suspensions'
  ] loop
    execute format('alter table public.%I enable row level security', v_tabla);
    execute format('alter table public.%I force row level security', v_tabla);
    execute format('revoke all on public.%I from anon, authenticated', v_tabla);
    execute format(
      'create policy dispositivo_autorizado on public.%I as restrictive for all to authenticated '
      'using ((select public.fn_dispositivo_autorizado()))', v_tabla);
  end loop;
end
$$;

-- Las dos primeras se leen y nada más: se escriben con las funciones de abajo. Las
-- otras dos no tienen ni política ni privilegio.
grant select on public.user_blocks, public.hidden_prayer_shares to authenticated;

create policy user_blocks_lectura_propia on public.user_blocks
  for select using (user_id = (select auth.uid()));
create policy hidden_prayer_shares_lectura_propia on public.hidden_prayer_shares
  for select using (user_id = (select auth.uid()));

-- ── Qué cambia al compartir ──────────────────────────────────────────────

create or replace function public.fn_puede_compartir(p_quien uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select not exists (
    select 1 from public.sharing_suspensions
     where user_id = p_quien and (suspended_until is null or suspended_until > now()));
$$;

-- Solo la usan otras funciones: suelta, serviría para preguntar por cualquiera.
revoke all on function public.fn_puede_compartir(uuid) from public, anon, authenticated;

create or replace function public.fn_llega_por(
  p_via text,
  p_via_id uuid,
  p_de uuid,
  p_para uuid
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p_de <> p_para
     and (select auth.uid()) in (p_de, p_para)
     and public.fn_puede_compartir(p_de)
     and case
       when p_via in ('church', 'pastor') then
         exists (
           select 1 from public.church_memberships
            where church_id = p_via_id and user_id = p_de and membership_status = 'active')
         and exists (
           select 1 from public.church_memberships
            where church_id = p_via_id and user_id = p_para and membership_status = 'active'
              and (p_via = 'church' or role = 'pastor'))
       when p_via = 'group' then
         exists (
           select 1 from public.group_memberships
            where group_id = p_via_id and user_id = p_de and status = 'active')
         and exists (
           select 1 from public.group_memberships
            where group_id = p_via_id and user_id = p_para and status = 'active')
       when p_via = 'mentor' then
         exists (
           select 1 from public.mentor_relationships
            where id = p_via_id and status = 'active'
              and mentee_user_id = p_de and mentor_user_id = p_para)
       else false
     end;
$$;

drop policy prayer_shares_lectura_destinatario on public.prayer_shares;
create policy prayer_shares_lectura_destinatario on public.prayer_shares
  for select using (
    recipient_user_id = (select auth.uid())
    and public.fn_comparticion_vigente(revoked_at, expires_at)
    and public.fn_llega_por(shared_via, shared_via_id, owner_user_id, recipient_user_id)
    and not exists (
      select 1 from public.user_blocks b
       where b.user_id = (select auth.uid()) and b.blocked_user_id = owner_user_id
    )
    and not exists (
      select 1 from public.hidden_prayer_shares h
       where h.user_id = (select auth.uid()) and h.prayer_share_id = prayer_shares.id
    )
  );

drop policy prayer_shares_insercion_propia on public.prayer_shares;
create policy prayer_shares_insercion_propia on public.prayer_shares
  for insert with check (
    owner_user_id = (select auth.uid())
    and exists (
      select 1 from public.prayers p
       where p.id = prayer_id and p.user_id = (select auth.uid()) and p.deleted_at is null
    )
    and public.fn_llega_por(shared_via, shared_via_id, owner_user_id, recipient_user_id)
    and not exists (
      select 1 from public.user_blocks b
       where b.user_id = (select auth.uid()) and b.blocked_user_id = recipient_user_id
    )
  );

-- Lo que pide alguien de quien no se quiere recibir nada no llega. A quien lo pide
-- le sigue apareciendo sin contestar, que es lo que pasaría si nadie contestara.
drop policy mentor_relationships_lectura on public.mentor_relationships;
create policy mentor_relationships_lectura on public.mentor_relationships
  for select using (
    mentee_user_id = (select auth.uid())
    or (
      mentor_user_id = (select auth.uid())
      and not (
        status = 'pending'
        and exists (
          select 1 from public.user_blocks b
           where b.user_id = (select auth.uid()) and b.blocked_user_id = mentee_user_id
        )
      )
    )
  );

create or replace function public.destinatarios_de_comparticion(p_via text, p_via_id uuid)
returns table (user_id uuid, public_key text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform public.fn_dispositivo_autorizado();
  -- Se dice, en vez de enseñar una lista vacía que haría pensar que no hay nadie.
  if not public.fn_puede_compartir(auth.uid()) then
    raise exception using errcode = 'PT403', message = 'compartir está suspendido';
  end if;
  return query
    select personas.id, claves.public_key
      from (
        select m.user_id as id from public.church_memberships m
         where p_via in ('church', 'pastor') and m.church_id = p_via_id
        union
        select g.user_id from public.group_memberships g
         where p_via = 'group' and g.group_id = p_via_id
        union
        select r.mentor_user_id from public.mentor_relationships r
         where p_via = 'mentor' and r.id = p_via_id
      ) personas
      left join public.user_sharing_keys claves on claves.user_id = personas.id
     where public.fn_llega_por(p_via, p_via_id, auth.uid(), personas.id)
       and not exists (
         select 1 from public.user_blocks b
          where b.user_id = auth.uid() and b.blocked_user_id = personas.id)
     order by personas.id
     limit 501;
end
$$;

-- ── Lo que hace quien recibe ─────────────────────────────────────────────
--
-- Todo parte de una copia recibida y se puede repetir sin que cambie nada: la
-- respuesta se puede perder por el camino. Vale también si la copia ya se retiró:
-- retirar deprisa no puede impedir que se avise.

create or replace function public.quitar_de_mi_lista(p_copias uuid[])
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.fn_dispositivo_autorizado();
  insert into public.hidden_prayer_shares (user_id, prayer_share_id)
    select auth.uid(), s.id from public.prayer_shares s
     where s.id = any (p_copias[1:200]) and s.recipient_user_id = auth.uid()
    on conflict do nothing;
end
$$;

create or replace function public.dejar_de_recibir(p_copia uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := auth.uid();
  v_otra uuid;
begin
  perform public.fn_dispositivo_autorizado();
  select owner_user_id into v_otra from public.prayer_shares
   where id = p_copia and recipient_user_id = v_yo;
  if v_otra is null then
    raise exception using errcode = 'PT404', message = 'esa copia ya no está';
  end if;

  insert into public.user_blocks (user_id, blocked_user_id) values (v_yo, v_otra)
    on conflict do nothing;
  update public.mentor_relationships set status = 'ended', ended_at = now()
   where status in ('pending', 'active')
     and ((mentor_user_id = v_yo and mentee_user_id = v_otra)
       or (mentor_user_id = v_otra and mentee_user_id = v_yo));
  update public.prayer_shares set revoked_at = now()
   where owner_user_id = v_yo and recipient_user_id = v_otra and revoked_at is null;
end
$$;

create or replace function public.volver_a_recibir(p_persona uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.fn_dispositivo_autorizado();
  delete from public.user_blocks where user_id = auth.uid() and blocked_user_id = p_persona;
end
$$;

-- Lo avisado deja de verse también, y todo va junto: o se hace entero o no se hace.
create or replace function public.avisar_de_abuso(
  p_copia uuid,
  p_motivo text,
  p_dejar_de_recibir boolean
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := auth.uid();
  v_copia public.prayer_shares;
begin
  perform public.fn_dispositivo_autorizado();
  select * into v_copia from public.prayer_shares
   where id = p_copia and recipient_user_id = v_yo;
  if v_copia.id is null then
    raise exception using errcode = 'PT404', message = 'esa copia ya no está';
  end if;

  insert into public.abuse_reports
      (reporter_user_id, reported_user_id, prayer_id, shared_via, shared_via_id, reason)
    values (v_yo, v_copia.owner_user_id, v_copia.prayer_id,
            v_copia.shared_via, v_copia.shared_via_id, p_motivo)
    on conflict (reporter_user_id, prayer_id) do update set reason = excluded.reason;

  insert into public.hidden_prayer_shares (user_id, prayer_share_id)
    select v_yo, id from public.prayer_shares
     where prayer_id = v_copia.prayer_id and recipient_user_id = v_yo
    on conflict do nothing;

  if p_dejar_de_recibir then
    perform public.dejar_de_recibir(p_copia);
  end if;
end
$$;

revoke all on function public.quitar_de_mi_lista(uuid[]) from public, anon;
revoke all on function public.dejar_de_recibir(uuid) from public, anon;
revoke all on function public.volver_a_recibir(uuid) from public, anon;
revoke all on function public.avisar_de_abuso(uuid, text, boolean) from public, anon;
grant execute on function public.quitar_de_mi_lista(uuid[]) to authenticated;
grant execute on function public.dejar_de_recibir(uuid) to authenticated;
grant execute on function public.volver_a_recibir(uuid) to authenticated;
grant execute on function public.avisar_de_abuso(uuid, text, boolean) to authenticated;

-- ── Los avisos viejos ────────────────────────────────────────────────────

create or replace function public.fn_limpiar_comparticiones()
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  update public.prayer_shares set revoked_at = now()
   where revoked_at is null and expires_at <= now();
  delete from public.prayer_shares where revoked_at < now() - interval '30 days';
  -- Lo revisado se guarda un año, por si se repite. Lo que nadie ha mirado, no se borra.
  delete from public.abuse_reports where reviewed_at < now() - interval '1 year';
$$;

-- ───────────────────────────────────────────────────────────
-- 0028_estado_de_la_cuenta.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0028 — El estado de una cuenta no lo pone su dueño.
--
-- `profiles` se podía escribir entera, `account_status` incluida: a quien se le
-- suspendiera la cuenta le bastaría con volver a ponerla activa. Hoy ninguna política
-- la mira, así que nadie ha ganado nada con ello, pero el día en que una lo haga
-- tiene que poder fiarse.
--
-- Se conceden una a una las columnas que rellena la persona. `id` está entre las que
-- se pueden actualizar porque la aplicación guarda con «inserta o actualiza», que las
-- reescribe todas; a otra persona no se la puede llevar, porque la política lo impide.
--
-- Compatible con cualquier versión de la aplicación: ninguna escribe las demás.
--
-- Para volver atrás: grant insert, update on public.profiles to authenticated;

revoke insert, update on public.profiles from authenticated;
grant insert (id, display_name, avatar_path, language_code, timezone, country_code,
              birth_year, onboarding_completed)
  on public.profiles to authenticated;
grant update (id, display_name, avatar_path, language_code, timezone, country_code,
              birth_year, onboarding_completed)
  on public.profiles to authenticated;

-- ───────────────────────────────────────────────────────────
-- 0029_correcciones_del_texto_biblico.sql
-- ───────────────────────────────────────────────────────────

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

-- ───────────────────────────────────────────────────────────
-- 0030_agenda.sql
-- ───────────────────────────────────────────────────────────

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

-- ───────────────────────────────────────────────────────────
-- 0031_lo_de_un_lider.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0031 — Lo propio de un líder: reuniones, personas y predicaciones.
--
-- La agenda decía cuándo es una reunión, pero no qué se iba a tratar ni qué se acordó;
-- con quién era un café, pero no quién es; y de una predicación no decía nada.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Tres tablas, y las tres iguales.**
--
--      · `encounters` — lo de una vez con alguien: los puntos por tratar y lo que se
--        habló. De una reunión que se repite hay uno por cada día, y no todo dentro de
--        la cita: la de cada martes pesaría más cada semana, y corregir la hora en un
--        teléfono chocaría con apuntar un punto en otro.
--      · `people` — a quién acompaña: su nombre, unas notas y su cumpleaños.
--      · `teachings` — lo que prepara para predicar o enseñar, y cuánto lleva.
--
-- 2. **Todo cifrado, y ninguna columna suelta.** Ni de quién es un cumpleaños, ni qué
--    día se predica, ni de qué cita es un encuentro: el servidor solo sabe cuántas filas
--    hay. Aquí importa más que en ninguna otra tabla, porque quien se nombra es otra
--    persona, que no ha aceptado nada.
--
-- 3. **Los acuerdos no están aquí.** Un acuerdo es una tarea, y las tareas ya tienen
--    sitio en `agenda_items`. A quién se le encargó y de qué reunión salió va dentro de
--    lo cifrado de la tarea.
--
-- 4. **Nada se copia ni se enlaza a la vista.** Las citas y las oraciones de una persona
--    se buscan en el teléfono por su nombre. Una columna que enlazara `people` con
--    `agenda_items` contaría cuántas veces se ve con cada cual.
--
-- 5. **Con la clave de la agenda.** Son parte de ella y se abren con ella: otra clave no
--    protegería de nada más, y obligaría a repartirla a las cuentas que ya existen.
--
-- Compatible con las versiones anteriores de la aplicación, que no las conocen. Para
-- volver atrás: `drop table public.encounters, public.people, public.teachings`, que
-- borra lo que cada cual haya escrito.

create table public.encounters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,

  -- De qué cita y de qué día es, con quién, los puntos y lo que se habló.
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

  constraint encounters_payload_no_vacio check (length(encrypted_payload) > 0),
  constraint encounters_nonce_no_vacio check (length(nonce) > 0),
  constraint encounters_version_positiva check (version >= 1)
);

create table public.people (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,

  -- El nombre, los que tuvo antes, el cumpleaños y las notas.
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

  constraint people_payload_no_vacio check (length(encrypted_payload) > 0),
  constraint people_nonce_no_vacio check (length(nonce) > 0),
  constraint people_version_positiva check (version >= 1)
);

create table public.teachings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,

  -- El título, el día, el sitio, los pasajes, la idea, el bosquejo y los pasos.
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

  constraint teachings_payload_no_vacio check (length(encrypted_payload) > 0),
  constraint teachings_nonce_no_vacio check (length(nonce) > 0),
  constraint teachings_version_positiva check (version >= 1)
);

comment on table public.encounters is
  'Los puntos por tratar y lo que se habló una vez con alguien. Cifrado entero, también '
  'qué día fue, con quién y de qué cita. Solo lo lee su dueño.';
comment on table public.people is
  'Las personas a las que alguien acompaña. Cifradas enteras, también el nombre y el '
  'cumpleaños. Solo las lee su dueño: ni su iglesia ni la empresa.';
comment on table public.teachings is
  'Lo que alguien prepara para predicar o enseñar. Cifrado entero, también el día y el '
  'pasaje. Solo lo lee su dueño.';

-- ── Lo que llevan las tres, igual que las demás ──────────────────────────

do $$
declare
  v_tabla text;
begin
  foreach v_tabla in array array['encounters', 'people', 'teachings'] loop
    execute format(
      'create index %I on public.%I (user_id, sync_revision)',
      v_tabla || '_user_revision_idx', v_tabla
    );
    execute format(
      'create index %I on public.%I (deleted_at) where deleted_at is not null',
      v_tabla || '_papelera_idx', v_tabla
    );

    execute format(
      'create trigger %I before update on public.%I
         for each row execute function public.fn_actualizar_updated_at()',
      v_tabla || '_updated_at', v_tabla
    );
    execute format(
      'create trigger %I before update on public.%I
         for each row execute function public.fn_incrementar_version()',
      v_tabla || '_version', v_tabla
    );
    execute format(
      'create trigger %I before insert or update on public.%I
         for each row execute function public.fn_registrar_cambio_sincronizacion()',
      v_tabla || '_sync_log', v_tabla
    );

    -- La papelera, como en todas (0022).
    execute format(
      'create trigger %I before insert or update on public.%I
         for each row execute function public.fn_fechar_papelera()',
      v_tabla || '_papelera', v_tabla
    );
    execute format(
      'create trigger %I after delete on public.%I
         for each row execute function public.fn_anotar_purga()',
      v_tabla || '_purga', v_tabla
    );

    -- **No hay política para el liderazgo de la iglesia, y no debe añadirse ninguna.**
    execute format('alter table public.%I enable row level security', v_tabla);
    execute format('alter table public.%I force row level security', v_tabla);
    execute format(
      'create policy %I on public.%I
         for select using (user_id = (select auth.uid()))',
      v_tabla || '_lectura_propia', v_tabla
    );
    execute format(
      'create policy %I on public.%I
         for insert with check (user_id = (select auth.uid()))',
      v_tabla || '_insercion_propia', v_tabla
    );
    execute format(
      'create policy %I on public.%I
         for update using (user_id = (select auth.uid()))
         with check (user_id = (select auth.uid()))',
      v_tabla || '_actualizacion_propia', v_tabla
    );
    -- Un teléfono retirado no entra tampoco aquí (0024).
    execute format(
      'create policy dispositivo_autorizado on public.%I
         as restrictive for all to authenticated
         using ((select public.fn_dispositivo_autorizado()))',
      v_tabla
    );

    -- Sin `delete`: lo que se borra se marca (invariante 6). `anon`, nada.
    execute format('revoke all on public.%I from anon, authenticated', v_tabla);
    execute format('grant select, insert, update on public.%I to authenticated', v_tabla);
  end loop;
end $$;

-- ───────────────────────────────────────────────────────────
-- 0032_arreglos_de_seguridad.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0032 — Lo que encontró la auditoría de seguridad.
--
-- Cuatro huecos que no dejaban leer nada de nadie, pero sí estorbar, falsear o gastar:
--
--   a. Una persona podía ocupar el identificador del registro de otra.
--   b. Una sesión robada podía destruir los sobres de claves de su dueño.
--   c. Cualquiera se daba por presente en un evento, y quien lidera podía cambiar de
--      quién era una inscripción.
--   d. El asistente contestaba sin límite a cualquiera que supiera escribir la petición.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **La clave primaria pasa a `(user_id, id)` donde el identificador se deduce.** El
--    Pulso de un día, un subrayado, un marcador y una entrada de la Biblioteca sacan el
--    suyo de lo que son, para que dos teléfonos sin conexión lleguen al mismo. Quien
--    supiera el `user_id` de otra persona —y en una iglesia se ven— podía calcularlos,
--    subir antes una fila propia con ese identificador y dejarla sin poder guardar los
--    suyos. Con la persona en la clave, cada cual tiene su sitio. En las demás tablas el
--    identificador es aleatorio, o sale de otro que lo es, y nadie puede adelantarse.
--
-- 2. **La purga une por las dos columnas.** Buscaba solo por `id`: con la clave nueva, lo
--    que venciera en una papelera se llevaría también la fila de otra persona con el
--    mismo identificador. Es la única función que borraba así.
--
-- 3. **Un dispositivo se retira y un sobre se queda.** La aplicación nunca los ha borrado
--    ni ha cambiado un sobre, y una sesión robada sí podía: en un teléfono nuevo, su
--    dueño no habría podido abrir nada de lo escrito. Borrar la fila de un dispositivo
--    servía además para que dejara de constar como retirado. Tampoco se elige ya la fecha
--    de un sobre: al haber dos de la misma clave vale el más antiguo, así que uno falso
--    con fecha de ayer habría hecho el mismo daño que borrar el bueno.
--
-- 4. **En las inscripciones decide un disparador, y no permisos por columna.** La
--    aplicación guarda con «inserta o actualiza», que reescribe todas las que manda,
--    también `user_id` y `event_id`. Como en la 0026, lo que venga del panel o de un
--    proceso del servidor no pasa por aquí.
--
-- 5. **Del asistente se guarda un número, y solo el de hoy.** Una fila por persona, que
--    se reescribe al cambiar el día: ni qué se preguntó, ni a qué hora, ni qué otros días
--    se usó. El tope lo pone la función Edge, que es donde se configura. Quien llame aquí
--    por su cuenta solo puede gastar lo suyo.
--
-- Compatible con todas las versiones de la aplicación: ninguna borra dispositivos ni
-- sobres, ni cambia un sobre, ni toca las inscripciones de otra manera.
--
-- Hay que aplicarla **antes** de desplegar la función `asistente` que cuenta. Sin
-- `fn_contar_consulta_ia`, esa función no contesta a nadie.
--
-- Reversión: volver a poner `primary key (id)` en las cuatro tablas (falla si ya hay dos
-- personas con el mismo identificador), `grant delete` en `devices` y
-- `user_key_envelopes`, `grant insert, update` en `user_key_envelopes`, crear de nuevo las
-- tres políticas que se quitan (están en la 0004), y borrar el disparador
-- `event_registrations_proteger`, la tabla `assistant_usage` y las dos funciones nuevas.
-- La purga puede quedarse como está.

-- ── a. Cada persona, su sitio ────────────────────────────────────────────

do $$
declare
  v_tabla text;
begin
  foreach v_tabla in array array[
    'spiritual_pulses', 'bible_highlights', 'bible_bookmarks', 'life_library_items'
  ] loop
    execute format(
      'alter table public.%I drop constraint %I, add constraint %I primary key (user_id, id)',
      v_tabla, v_tabla || '_pkey', v_tabla || '_pkey');
  end loop;
end
$$;

-- La de la 0022 con otra unión. No cambia nada más.
create or replace function public.fn_purgar_papelera(p_maximo integer default 5000)
returns table (purgados bigint, tablas_fallidas integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tabla regclass;
  v_filas bigint;
begin
  purgados := 0;
  tablas_fallidas := 0;

  -- Las tablas son las que avisan de lo que purgan. Purgar una que no avisara
  -- dejaría la copia de los demás dispositivos donde está.
  for v_tabla in
    select tgrelid::regclass
      from pg_trigger
     where tgfoid = 'public.fn_anotar_purga()'::regprocedure
     order by tgrelid::regclass::text
  loop
    begin
      -- `for update`: quien lo esté sacando de la papelera en este momento
      -- llega antes o después, nunca a medias. `skip locked`: si está en ello
      -- ahora mismo, se le deja.
      --
      -- Por persona e identificador: dos pueden tener el mismo (decisión 1).
      execute format(
        'with vencidos as (
           select user_id, id from %1$s
            where deleted_at <= now() - interval ''30 days''
            order by deleted_at
            limit $1
              for update skip locked
         )
         delete from %1$s registro using vencidos
          where registro.user_id = vencidos.user_id and registro.id = vencidos.id',
        v_tabla) using p_maximo;
      get diagnostics v_filas = row_count;
      purgados := purgados + v_filas;
    exception
      when others then
        tablas_fallidas := tablas_fallidas + 1;
        -- Solo la tabla y el código. El texto del error puede llevar datos de
        -- la fila (invariante 2).
        raise warning 'No se pudo purgar % (%)', v_tabla, sqlstate;
    end;
  end loop;

  return next;
end
$$;

-- ── b. Los dispositivos y los sobres no se borran ────────────────────────

drop policy devices_borrado_propio on public.devices;
drop policy user_key_envelopes_borrado_propio on public.user_key_envelopes;
drop policy user_key_envelopes_revocacion_propia on public.user_key_envelopes;

revoke delete on public.devices, public.user_key_envelopes from authenticated;
revoke insert, update on public.user_key_envelopes from authenticated;
grant insert (id, user_id, device_id, key_id, key_type, encrypted_key, encryption_method,
              key_version)
  on public.user_key_envelopes to authenticated;

-- ── c. Las inscripciones a un evento ─────────────────────────────────────

create or replace function public.fn_proteger_inscripcion()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- Apuntarse no es haber ido.
    if new.status = 'attended' then
      new.status := 'registered';
    end if;
    new.checked_in_at := null;
    new.registered_at := now();
    return new;
  end if;

  if (new.id, new.event_id, new.user_id, new.registered_at)
     is distinct from (old.id, old.event_id, old.user_id, old.registered_at) then
    raise insufficient_privilege using message = 'eso no se cambia desde la aplicación';
  end if;

  if exists (
    select 1 from public.church_events e
     where e.id = old.event_id and public.fn_lidera_iglesia(e.church_id)
  ) then
    return new;
  end if;

  if new.checked_in_at is distinct from old.checked_in_at
     or (new.status = 'attended' and old.status <> 'attended') then
    raise insufficient_privilege using message = 'la asistencia la anota quien lidera';
  end if;
  -- Apuntarse otra vez no borra que se estuvo.
  if old.status = 'attended' then
    new.status := 'attended';
  end if;
  return new;
end
$$;

revoke all on function public.fn_proteger_inscripcion() from public, anon, authenticated;

create trigger event_registrations_proteger
  before insert or update on public.event_registrations
  for each row execute function public.fn_proteger_inscripcion();

-- ── d. Cuántas veces se ha preguntado hoy al asistente ───────────────────

create table public.assistant_usage (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- En UTC, como todo.
  usage_date date not null,
  request_count integer not null,
  constraint assistant_usage_positivo check (request_count >= 1)
);

comment on table public.assistant_usage is
  'Cuántas veces ha preguntado hoy alguien al asistente. Nada más: ni qué, ni a qué hora, '
  'ni otros días. La escribe `fn_contar_consulta_ia` y no la lee nadie.';

alter table public.assistant_usage enable row level security;
alter table public.assistant_usage force row level security;

-- Sin ninguna otra política: desde la aplicación no se lee ni se escribe.
create policy dispositivo_autorizado on public.assistant_usage
  as restrictive for all to authenticated
  using ((select public.fn_dispositivo_autorizado()));

revoke all on public.assistant_usage from anon, authenticated;

create or replace function public.fn_contar_consulta_ia(p_tope integer)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := auth.uid();
  v_hoy date := (now() at time zone 'utc')::date;
begin
  if v_yo is null then
    raise insufficient_privilege using message = 'hace falta una sesión';
  end if;
  -- `security definer` se salta las políticas: a un teléfono retirado hay que
  -- cerrarle la puerta aquí (0024).
  perform public.fn_dispositivo_autorizado();

  if p_tope is null or p_tope < 1 then
    return false;
  end if;

  -- Contar y mirar el tope van en la misma sentencia: con muchas peticiones a la vez no
  -- se cuela ninguna. Las que no caben no suman.
  insert into public.assistant_usage as uso (user_id, usage_date, request_count)
  values (v_yo, v_hoy, 1)
  on conflict (user_id) do update
    set request_count = case when uso.usage_date = v_hoy then uso.request_count + 1 else 1 end,
        usage_date = v_hoy
    where uso.usage_date <> v_hoy or uso.request_count < p_tope;
  return found;
end
$$;

comment on function public.fn_contar_consulta_ia(integer) is
  'Apunta una pregunta al asistente y dice si cabe en el tope de hoy. La llama la función '
  'Edge `asistente` con la sesión de quien pregunta.';

revoke all on function public.fn_contar_consulta_ia(integer) from public, anon;
grant execute on function public.fn_contar_consulta_ia(integer) to authenticated;

-- ───────────────────────────────────────────────────────────
-- 0033_revisiones_en_orden.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0033 — Las revisiones de una persona se ven en el orden en que se dan.
--
-- Cada teléfono apunta hasta qué revisión ha leído y pide lo que venga después. Eso solo
-- vale si, al ver una, ya no puede aparecer otra menor. Y podía: la revisión se da **al
-- escribir** y no se ve **hasta confirmar**. Dos teléfonos de la misma persona escribiendo
-- a la vez podían recibir la 10 y la 11 y confirmar primero la 11. Quien leyera en ese
-- momento apuntaba la 11, y la 10 no la pedía nunca más.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Un turno por persona, hasta confirmar.** Quien escribe pide el turno antes de
--    recibir la revisión y lo suelta al confirmar. Así las de una misma persona se ven en
--    el orden en que se dieron. Entre personas distintas no hace falta ningún orden, y
--    nadie espera a nadie: cada cual solo lee lo suyo.
--
-- 2. **La purga también lo pide.** Sus avisos llevan revisión de la misma secuencia y se
--    leen con el mismo cursor. Guarda el turno de cada persona de la que quita algo hasta
--    que termina entera: es de madrugada, y quien escriba justo entonces espera un momento.
--
-- 3. **En un solo sitio.** Las dos funciones que daban revisiones la piden a esta. Una
--    tercera que se la saltara volvería a abrir el hueco: lo dice la batería 21.
--
-- Compatible con las versiones anteriores de la aplicación: no cambia ni una columna. Para
-- volver atrás, `fn_registrar_cambio_sincronizacion` de la 0003 y `fn_anotar_purga` de la
-- 0022.

create function public.fn_siguiente_revision(p_usuario uuid)
returns bigint
language plpgsql
set search_path = public, pg_temp
as $$
begin
  -- Antes que la revisión, no a la vez: si no, se podría recibir y luego esperar.
  perform pg_advisory_xact_lock(hashtextextended('sync_revision:' || p_usuario::text, 0));
  return nextval('public.sync_revision_seq');
end
$$;

comment on function public.fn_siguiente_revision(uuid) is
  'La revisión de un cambio de esta persona. Quien la recibe confirma antes de que otro '
  'cambio suyo reciba la siguiente.';

-- Solo la llaman los disparadores. Quien tuviera sesión podría gastar revisiones o dejar
-- esperando a otra persona.
revoke all on function public.fn_siguiente_revision(uuid) from public, anon, authenticated;

-- ── Los cambios (0003) ───────────────────────────────────────────────────

create or replace function public.fn_registrar_cambio_sincronizacion()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_revision bigint;
  v_operacion public.sync_operation;
  v_fila record;
begin
  v_fila := coalesce(new, old);
  v_revision := public.fn_siguiente_revision(v_fila.user_id);

  if tg_op = 'INSERT' then
    v_operacion := 'create';
  elsif tg_op = 'DELETE' then
    v_operacion := 'delete';
  elsif new.deleted_at is not null and old.deleted_at is null then
    -- El borrado normal es lógico: se propaga como delete para que los otros
    -- dispositivos lo retiren de su vista.
    v_operacion := 'delete';
  else
    v_operacion := 'update';
  end if;

  insert into public.sync_change_log (user_id, entity_type, entity_id, operation, revision, device_id)
  values (
    v_fila.user_id,
    tg_table_name,
    v_fila.id,
    v_operacion,
    v_revision,
    v_fila.last_modified_device_id
  );

  if tg_op = 'DELETE' then
    return old;
  end if;

  new.sync_revision := v_revision;
  return new;
end
$$;

-- ── Los avisos de purga (0022) ───────────────────────────────────────────

create or replace function public.fn_anotar_purga()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  -- Si es la cuenta entera la que se va, no queda nadie a quien avisar.
  if exists (select 1 from auth.users where id = old.user_id) then
    insert into public.purged_records (user_id, entity_type, entity_id, revision)
    values (old.user_id, tg_table_name, old.id, public.fn_siguiente_revision(old.user_id))
    on conflict (user_id, entity_type, entity_id)
      do update set revision = excluded.revision, purged_at = now();
  end if;
  return null;
end
$$;

-- ───────────────────────────────────────────────────────────
-- 0034_al_salir_de_la_iglesia.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0034 — Los eventos de la iglesia: salir de ellos y que quepa quien va.
--
-- Quien salía de su iglesia seguía apuntado a lo que hubiera por delante, y quien la
-- dirige lo seguía viendo. Y el aforo se podía escribir, pero no lo miraba nadie.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Al salir se anula lo que no ha pasado.** Lo pasado se queda: ya ocurrió, y
--    borrarlo cambiaría quién estuvo.
--
-- 2. **El aforo se cuenta con la fila del evento bloqueada.** Sin eso, dos personas que
--    se apuntan a la vez a la última plaza se cuentan sin verse, y entran las dos.
--
-- 3. **Se mira después de escribir, no antes.** Las políticas ya han pasado: a quien no
--    es de esa iglesia se le dice que no puede, y no si quedan plazas.
--
-- 4. **Quien ya estaba apuntado no se cae.** Si después se rebaja el aforo, nadie pierde
--    su sitio: solo no entra nadie más.
--
-- 5. **Se dice cuántas plazas quedan, y no quién va.** Es lo único que devuelve
--    `plazas_libres`, y solo a quien ya ve el evento.
--
-- Reversión: devolver `fn_al_salir_de_la_iglesia` a como la deja la 0026 y borrar los dos
-- disparadores y las dos funciones nuevas. Las inscripciones anuladas se quedan así.

-- ── Al salir de la iglesia ───────────────────────────────────────────────

-- La de la 0026, y al final los eventos.
create or replace function public.fn_al_salir_de_la_iglesia()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'UPDATE' then
    if new.membership_status = 'active' then
      return null;
    end if;
  end if;

  update public.group_memberships set status = 'left', role = 'member'
   where user_id = old.user_id and status <> 'left'
     and group_id in (select id from public.church_groups where church_id = old.church_id);
  update public.mentor_relationships set status = 'ended', ended_at = now()
   where church_id = old.church_id and status in ('pending', 'active')
     and old.user_id in (mentor_user_id, mentee_user_id);
  update public.prayer_shares set revoked_at = now()
   where owner_user_id = old.user_id and revoked_at is null
     and shared_via in ('church', 'pastor') and shared_via_id = old.church_id;
  update public.event_registrations set status = 'cancelled'
   where user_id = old.user_id and status = 'registered'
     and event_id in (
       select id from public.church_events
        where church_id = old.church_id and coalesce(ends_at, starts_at) > now()
     );
  return null;
end
$$;

-- Quien se fue antes de esto. Quien está esperando a que le acepten tampoco está dentro.
update public.event_registrations r set status = 'cancelled'
  from public.church_events e
 where e.id = r.event_id and r.status = 'registered'
   and coalesce(e.ends_at, e.starts_at) > now()
   and not exists (
     select 1 from public.church_memberships m
      where m.church_id = e.church_id and m.user_id = r.user_id
        and m.membership_status = 'active'
   );

-- ── El aforo ─────────────────────────────────────────────────────────────

create or replace function public.fn_comprobar_aforo()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_aforo integer;
begin
  -- Quien llegue a la vez espera aquí. Al seguir, ya cuenta a quien se le adelantó.
  select capacity into v_aforo from public.church_events
   where id = new.event_id for no key update;
  if v_aforo is not null and v_aforo < (
    select count(*) from public.event_registrations
     where event_id = new.event_id and status in ('registered', 'attended')
  ) then
    raise exception using errcode = 'PT409', message = 'no quedan plazas';
  end if;
  return null;
end
$$;

revoke all on function public.fn_comprobar_aforo() from public, anon, authenticated;

create trigger event_registrations_aforo
  after insert on public.event_registrations
  for each row when (new.status = 'registered')
  execute function public.fn_comprobar_aforo();

-- Volver a apuntarse a lo que se había anulado. Repetirlo estando dentro no cuenta.
create trigger event_registrations_aforo_al_volver
  after update on public.event_registrations
  for each row when (old.status = 'cancelled' and new.status = 'registered')
  execute function public.fn_comprobar_aforo();

/** Cuántas plazas quedan en lo que está por venir. Lo que no tiene aforo no sale. */
create or replace function public.plazas_libres(p_church_id uuid)
returns table (event_id uuid, libres integer)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform public.fn_dispositivo_autorizado();
  if not public.fn_es_miembro_activo(p_church_id) then
    return;
  end if;
  return query
    select e.id, greatest(0, e.capacity - count(r.id))::integer
      from public.church_events e
      left join public.event_registrations r
        on r.event_id = e.id and r.status in ('registered', 'attended')
     where e.church_id = p_church_id
       and e.capacity is not null and e.deleted_at is null and e.status = 'scheduled'
       and coalesce(e.ends_at, e.starts_at) > now() - interval '1 day'
     group by e.id;
end
$$;

comment on function public.plazas_libres(uuid) is
  'Cuántas plazas quedan en cada evento con aforo. Nunca quién las ocupa.';

revoke all on function public.plazas_libres(uuid) from public, anon;
grant execute on function public.plazas_libres(uuid) to authenticated;

-- ───────────────────────────────────────────────────────────
-- 0035_avisos_por_tipo.sql
-- ───────────────────────────────────────────────────────────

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

-- ───────────────────────────────────────────────────────────
-- 0036_avisar_de_una_respuesta.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0036 — Avisar de una respuesta del Acompañante.
--
-- Google Play pide que de algo ofensivo que haya escrito una IA se pueda avisar desde la
-- propia aplicación. Y sin eso, lo que contesta mal no lo sabe nadie más que quien lo lee:
-- la conversación se guarda cifrada y del servidor no queda nada.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **La respuesta no se guarda, ni lo que se preguntó.** Llega el motivo, cuándo y con
--    qué versión de las instrucciones. Quien revisa no puede leer qué pasó: sabe que con
--    esa versión pasa, y cuántas veces. Quien quiera contar más puede escribir.
--
-- 2. **Se apunta quién avisa, y no lo lee nadie desde la aplicación.** Hace falta para el
--    tope. Si la persona se va, el aviso se queda sin ella: sigue contando para lo que
--    importa, que es lo que contesta el modelo.
--
-- 3. **Se avisa con una función, no escribiendo en la tabla.** Así el tope lo pone la base
--    y no se puede avisar en nombre de otra persona ni con otra fecha.
--
-- 4. **Veinte al día y por persona, en UTC.** Es mucho más de lo que hace falta y poco para
--    llenar la tabla. Dos avisos a la vez de la misma persona se cuentan uno detrás de otro.
--
-- 5. **El identificador lo pone el teléfono.** Si se corta la red después de guardarse, al
--    volver a pulsar es el mismo aviso y no dos. Si entre medias ha cambiado de motivo,
--    vale el último.
--
-- 6. **La versión es la del teléfono al avisar.** Una respuesta guardada de hace meses pudo
--    salir con otra anterior. Es una pista, no un dato seguro.
--
-- Compatible con las versiones anteriores de la aplicación, que no conocen nada de esto.
--
-- Reversión: borrar la función `avisar_de_una_respuesta` y la tabla
-- `ai_response_reports`, y devolver `fn_limpiar_comparticiones` a como la deja la 0027. Se
-- pierden los avisos que hubiera.

create table public.ai_response_reports (
  id uuid primary key,
  user_id uuid references auth.users (id) on delete set null,
  reason varchar(20) not null,
  -- Nula si la aplicación no la sabe.
  prompt_version smallint,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,

  constraint ai_response_reports_motivo_valido
    check (reason in ('offensive', 'harmful', 'false', 'speaks_for_god', 'other')),
  constraint ai_response_reports_version_valida check (prompt_version >= 1)
);

create index ai_response_reports_por_revisar_idx
  on public.ai_response_reports (created_at) where reviewed_at is null;
create index ai_response_reports_de_quien_idx
  on public.ai_response_reports (user_id, created_at);

comment on table public.ai_response_reports is
  'Avisos de respuestas del Acompañante, sin la respuesta ni la pregunta. Se revisan desde '
  'el panel; la aplicación no los lee.';

alter table public.ai_response_reports enable row level security;
alter table public.ai_response_reports force row level security;

-- Sin ninguna otra política: desde la aplicación no se lee ni se escribe.
create policy dispositivo_autorizado on public.ai_response_reports
  as restrictive for all to authenticated
  using ((select public.fn_dispositivo_autorizado()));

revoke all on public.ai_response_reports from anon, authenticated;

create or replace function public.avisar_de_una_respuesta(
  p_id uuid,
  p_motivo text,
  p_version integer default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := auth.uid();
  v_hoy timestamptz := date_trunc('day', now() at time zone 'utc') at time zone 'utc';
begin
  if v_yo is null then
    raise insufficient_privilege using message = 'hace falta una sesión';
  end if;
  -- `security definer` se salta las políticas: a un teléfono retirado hay que
  -- cerrarle la puerta aquí (0024).
  perform public.fn_dispositivo_autorizado();

  -- De uno en uno por persona: contando a la vez, dos no se verían.
  perform pg_advisory_xact_lock(hashtextextended('ai_response_reports:' || v_yo::text, 0));

  -- Antes que el tope: el que ya entró no se rechaza por repetirlo.
  update public.ai_response_reports set reason = p_motivo where id = p_id and user_id = v_yo;
  if found then
    return;
  end if;
  if (select count(*) >= 20 from public.ai_response_reports
       where user_id = v_yo and created_at >= v_hoy) then
    raise exception using errcode = 'PT429', message = 'ya no caben más avisos por hoy';
  end if;

  insert into public.ai_response_reports (id, user_id, reason, prompt_version)
    values (p_id, v_yo, p_motivo, p_version);
end
$$;

comment on function public.avisar_de_una_respuesta(uuid, text, integer) is
  'Avisa de una respuesta del Acompañante: por qué, y con qué versión de las instrucciones. '
  'Nunca el texto.';

revoke all on function public.avisar_de_una_respuesta(uuid, text, integer) from public, anon;
grant execute on function public.avisar_de_una_respuesta(uuid, text, integer) to authenticated;

-- ── Los avisos viejos ────────────────────────────────────────────────────

-- La de la 0027, que ya se ejecuta cada noche, y al final estos.
create or replace function public.fn_limpiar_comparticiones()
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  update public.prayer_shares set revoked_at = now()
   where revoked_at is null and expires_at <= now();
  delete from public.prayer_shares where revoked_at < now() - interval '30 days';
  -- Lo revisado se guarda un año, por si se repite. Lo que nadie ha mirado, no se borra.
  delete from public.abuse_reports where reviewed_at < now() - interval '1 year';
  delete from public.ai_response_reports where reviewed_at < now() - interval '1 year';
$$;

-- ───────────────────────────────────────────────────────────
-- 0037_planes_a_medida.sql
-- ───────────────────────────────────────────────────────────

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

-- ───────────────────────────────────────────────────────────
-- 0038_lectura_en_grupo.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0038 — Leer la Biblia en grupo (Documentos 8 y 12).
--
-- Unas personas de la misma iglesia eligen qué leer, lo empiezan el mismo día y cada quien
-- lo lleva en su teléfono. Lo que aquí se guarda es lo que tienen en común. El plan de cada
-- persona, por dónde va y lo que escribe para sí siguen cifrados en `user_reading_plans` y
-- `reading_progress`, y nada de esta migración los toca.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Qué lee el grupo va en claro; lo de cada persona, no.** La lista de lecturas, los días
--    y el título son vida de la iglesia, como un evento. Lo que alguien se lleva de una
--    lectura va sellado, una copia por persona, igual que una oración compartida (0026).
--
-- 2. **Participar es elegirlo, y es lo único que deja ver a los demás.** Ni el grupo, ni la
--    iglesia, ni quien la lidera ven quién participa, qué ha leído o qué ha escrito si no
--    participan. Quien lidera ve la ficha y cuántas personas hay, que es lo que necesita para
--    retirar una lectura inapropiada, y nada más.
--
-- 3. **El avance solo existe si se comparte.** No se guarda y se esconde: no se guarda. Dejar
--    de compartir lo borra. Y si alguien no aparece entre quienes ya leyeron, los demás no
--    pueden saber si no ha leído o si no lo comparte: `shares_progress` no se lee.
--
-- 4. **Nada se escribe directamente.** Las tablas solo se leen; escribir es de las funciones,
--    que comprueban quién llama, si su teléfono sigue autorizado y si le toca. Casi todas se
--    pueden repetir sin que cambie nada: la respuesta se puede perder por el camino.
--
-- 5. **Salir es una fecha, y de ella cuelga lo demás.** Quien se va de la lectura, del grupo o
--    de la iglesia, y quien pide eliminar su cuenta, acaban en el mismo disparador: borra sus
--    marcas, retira sus pensamientos y pasa la organización. Un solo sitio, y no cuatro que
--    haya que acordarse de cambiar a la vez.
--
-- 6. **Quien organiza se va y la lectura sigue.** Pasa a quien más tiempo lleva. En una de toda
--    la iglesia, primero a quien la lidere, si participa alguno: solo ellos pueden proponerlas,
--    y no sería lógico heredar lo que no se podía empezar. Si no queda nadie, se cierra.
--
-- 7. **El código de invitación no dice nada a quien no es de esa iglesia**, salvo cuál es, para
--    que pueda unirse antes. No lo ve quien no participa, ni quien lidera. Son 31 letras y ocho
--    sitios: acertar uno a ciegas no es posible en la práctica, y aun así hay veinte fallos al
--    día por persona. Para contarlos, un código que no existe contesta vacío y no con un error:
--    un error desharía la cuenta.
--
-- 8. **Se apunta quién escribió el título.** Es lo único que se lee de otra persona sin que
--    ella lo haya sellado, y se puede avisar de él. Si quien lo puso se va, no puede cargar con
--    el aviso quien heredó la lectura.
--
-- 9. **Dejar de recibir de alguien vale para las dos cosas**, las oraciones y las lecturas, se
--    haga desde donde se haga. Por eso se rehace `dejar_de_recibir` (0027). Quien envía sigue
--    sin poder saberlo: solo dejan de verse sus marcas y sus pensamientos.
--
-- Códigos que devuelve, además de los de siempre: `PT403` tienes suspendido compartir; `42501`
-- eso lo decide otra persona; `PT404` no está o no la puedes ver; `PT409` no cabe; `PT410` ya
-- terminó; `PT412` no compartes tu avance; `PT429` demasiadas a la vez, o demasiados códigos por hoy.
--
-- Compatible con las versiones anteriores de la aplicación, que no conocen nada de esto. La
-- nueva sin esta migración dice que leer en grupo todavía no está disponible.
--
-- Reversión: borrar las funciones y las seis tablas nuevas, quitar `content_type` de
-- `abuse_reports`, y devolver `dejar_de_recibir` a la de la 0027, `fn_al_salir_de_la_iglesia` a
-- la de la 0034, `fn_al_salir_del_grupo` y `fn_al_pedir_la_eliminacion` a las de la 0026 y
-- `fn_limpiar_comparticiones` a la de la 0036. Se pierden las lecturas en grupo; el plan de
-- cada persona se queda en su teléfono y en su cuenta.

-- ── Cómo se escribe lo que se lee ────────────────────────────────────────

/** Una lectura es `GEN 1-3|MAT 1`. La misma forma que `planPropio.ts`: cambian juntas. */
create function public.fn_lecturas_bien_escritas(p_lecturas text[])
returns boolean
language sql
immutable
set search_path = public, pg_temp
as $$
  select coalesce(
    bool_and(coalesce(
      length(una) <= 1000
      and una ~ '^[1-3A-Z]{3} [0-9]{1,3}(-[0-9]{1,3})?(\|[1-3A-Z]{3} [0-9]{1,3}(-[0-9]{1,3})?)*$',
      false))
    -- La Biblia entera, capítulo a capítulo, no llega a diez mil letras.
    and sum(length(una)) <= 40000,
    false)
    from unnest(p_lecturas) una;
$$;

/** De 1, lunes, a 7, domingo: en orden, sin repetir y al menos uno. */
create function public.fn_dias_bien_escritos(p_dias smallint[])
returns boolean
language sql
immutable
set search_path = public, pg_temp
as $$
  select coalesce(
    p_dias = (select array_agg(distinct dia order by dia) from unnest(p_dias) dia
               where dia between 1 and 7),
    false);
$$;

revoke all on function public.fn_lecturas_bien_escritas(text[]) from public, anon, authenticated;
revoke all on function public.fn_dias_bien_escritos(smallint[]) from public, anon, authenticated;

-- ── Tablas ───────────────────────────────────────────────────────────────

create table public.group_readings (
  -- Lo pone el teléfono: si se corta la red, volver a pedirlo es la misma lectura.
  id uuid primary key,
  church_id uuid not null references public.churches (id) on delete cascade,
  group_id uuid references public.church_groups (id) on delete cascade,
  audience varchar(20) not null,

  -- Vacío cuando ya no queda nadie.
  organizer_user_id uuid references auth.users (id) on delete set null,
  title text not null,
  title_author_user_id uuid references auth.users (id) on delete set null,

  -- No cambian después de creada: para leer otra cosa se hace otra lectura.
  readings text[] not null,
  starts_on date not null,
  weekdays smallint[] not null,
  -- `[{ "desde": "2027-03-22", "hasta": "2027-03-28" }]`, en orden y sin pisarse.
  pauses jsonb not null default '[]'::jsonb,

  join_code varchar(8) unique,
  status varchar(20) not null default 'active',

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  finished_at timestamptz,
  deleted_at timestamptz,

  constraint group_readings_alcance_valido check (audience in ('group', 'church', 'invited')),
  constraint group_readings_grupo_si_toca check ((audience = 'group') = (group_id is not null)),
  constraint group_readings_codigo_si_toca check ((audience = 'invited') = (join_code is not null)),
  -- Sin 0, O, 1, I ni L: se dicta en voz alta y se copia a mano.
  constraint group_readings_codigo_valido check (join_code ~ '^[A-HJKMNP-Z2-9]{8}$'),
  constraint group_readings_titulo_valido
    check (length(trim(title)) between 1 and 80 and length(title) <= 80),
  constraint group_readings_lecturas_validas
    check (cardinality(readings) between 1 and 1189 and public.fn_lecturas_bien_escritas(readings)),
  constraint group_readings_dias_validos check (public.fn_dias_bien_escritos(weekdays)),
  constraint group_readings_descansos_validos
    check (jsonb_typeof(pauses) = 'array' and jsonb_array_length(pauses) <= 12),
  constraint group_readings_status_valido check (status in ('active', 'finished')),
  constraint group_readings_final_coherente
    check ((status = 'finished') = (finished_at is not null))
);

comment on table public.group_readings is
  'Qué lee un grupo de una iglesia, desde cuándo y qué días. Nunca qué ha leído nadie.';
comment on column public.group_readings.title_author_user_id is
  'Quién escribió el título, que es de quien se avisa. No siempre es quien organiza ahora.';
comment on column public.group_readings.join_code is
  'Solo lo ve quien participa, por `lecturas_en_grupo`. La columna no se puede leer.';

create index group_readings_church_idx
  on public.group_readings (church_id, status) where deleted_at is null;
create index group_readings_group_idx on public.group_readings (group_id);
create index group_readings_organizer_idx on public.group_readings (organizer_user_id);
create index group_readings_title_author_idx on public.group_readings (title_author_user_id);

create trigger group_readings_updated_at
  before update on public.group_readings
  for each row execute function public.fn_actualizar_updated_at();

create table public.group_reading_members (
  reading_id uuid not null references public.group_readings (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  shares_progress boolean not null default false,

  primary key (reading_id, user_id)
);

create index group_reading_members_user_idx on public.group_reading_members (user_id);

comment on table public.group_reading_members is
  'Quién participa. Lo ve quien participa, y nadie más: tampoco quien lidera la iglesia.';
comment on column public.group_reading_members.shares_progress is
  'Cada cual sabe la suya por `lecturas_en_grupo`. La de los demás no la lee nadie.';

create table public.group_reading_marks (
  reading_id uuid not null references public.group_readings (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  -- Cuál es, contando desde 1.
  reading_number integer not null,
  -- El día del teléfono de quien leyó.
  read_on date not null,
  cheer varchar(20),

  primary key (reading_id, user_id, reading_number),
  constraint group_reading_marks_numero_valido check (reading_number between 1 and 1189),
  constraint group_reading_marks_animo_valido
    check (cheer in ('amen', 'did_me_good', 'thanks_for_reading', 'praying_for_group'))
);

create index group_reading_marks_numero_idx
  on public.group_reading_marks (reading_id, reading_number);
create index group_reading_marks_user_idx on public.group_reading_marks (user_id);

comment on table public.group_reading_marks is
  'Qué ha leído quien ha querido compartirlo. Al dejar de compartirlo, se borra.';

create table public.group_reading_thoughts (
  id uuid primary key default gen_random_uuid(),
  reading_id uuid not null references public.group_readings (id) on delete cascade,
  reading_number integer not null,
  author_user_id uuid not null references auth.users (id) on delete cascade,
  recipient_user_id uuid not null references auth.users (id) on delete cascade,

  -- Como en `prayer_shares`: una copia para una persona, y el servidor no abre ninguna.
  encrypted_shared_payload text not null,
  encrypted_content_key text not null,
  nonce text not null,

  created_at timestamptz not null default now(),
  revoked_at timestamptz,

  constraint group_reading_thoughts_una_por_persona
    unique (reading_id, reading_number, author_user_id, recipient_user_id),
  constraint group_reading_thoughts_numero_valido check (reading_number between 1 and 1189),
  -- La aplicación deja escribir 280 letras. Selladas, ni con todas raras llegan a 2.000.
  constraint group_reading_thoughts_payload_valido
    check (length(encrypted_shared_payload) between 1 and 4000),
  constraint group_reading_thoughts_clave_valida
    check (length(encrypted_content_key) between 1 and 200),
  constraint group_reading_thoughts_nonce_valido check (length(nonce) between 1 and 200)
);

create index group_reading_thoughts_recipient_idx
  on public.group_reading_thoughts (recipient_user_id, reading_id) where revoked_at is null;
create index group_reading_thoughts_author_idx
  on public.group_reading_thoughts (author_user_id);

comment on table public.group_reading_thoughts is
  'Lo que alguien se lleva de una lectura, sellado para cada persona que participa. Al '
  'retirarlo se borra lo que lleva dentro.';

create table public.hidden_reading_thoughts (
  user_id uuid not null references auth.users (id) on delete cascade,
  thought_id uuid not null references public.group_reading_thoughts (id) on delete cascade,
  created_at timestamptz not null default now(),

  primary key (user_id, thought_id)
);

create index hidden_reading_thoughts_thought_idx on public.hidden_reading_thoughts (thought_id);

comment on table public.hidden_reading_thoughts is
  'Pensamientos que se han quitado de la lista. Quien los escribió no lo ve.';

create table public.reading_code_attempts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- En UTC, como todo.
  attempt_date date not null,
  failed_count integer not null,
  constraint reading_code_attempts_positivo check (failed_count >= 1)
);

comment on table public.reading_code_attempts is
  'Cuántos códigos que no existen ha probado hoy alguien. Nunca cuáles, ni otros días.';

do $$
declare
  v_tabla text;
begin
  foreach v_tabla in array array[
    'group_readings', 'group_reading_members', 'group_reading_marks', 'group_reading_thoughts',
    'hidden_reading_thoughts', 'reading_code_attempts'
  ] loop
    execute format('alter table public.%I enable row level security', v_tabla);
    execute format('alter table public.%I force row level security', v_tabla);
    execute format('revoke all on public.%I from anon, authenticated', v_tabla);
    execute format(
      'create policy dispositivo_autorizado on public.%I as restrictive for all to authenticated '
      'using ((select public.fn_dispositivo_autorizado()))', v_tabla);
  end loop;
end
$$;

-- Los avisos de abuso ya no son solo de oraciones.
alter table public.abuse_reports
  add column content_type varchar(20) not null default 'prayer',
  add constraint abuse_reports_contenido_valido
    check (content_type in ('prayer', 'reading_thought', 'group_reading'));

comment on column public.abuse_reports.content_type is
  'De qué se avisa: una oración, un pensamiento o el título de una lectura en grupo.';
comment on column public.abuse_reports.prayer_id is
  'Cuál es, según `content_type`. Se llama así porque al principio solo había oraciones.';

-- ── Quién ve qué ─────────────────────────────────────────────────────────

/** ¿Participa quien pregunta? Solo contesta sobre quien pregunta. */
create function public.fn_participa_en_lectura(p_lectura uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.group_reading_members m
      join public.group_readings r on r.id = m.reading_id
     where m.reading_id = p_lectura and m.user_id = (select auth.uid())
       and m.left_at is null and r.deleted_at is null);
$$;

/**
 * ¿Puede leer este pensamiento quien pregunta?
 *
 * Todo junto y por el identificador de la copia, y no por el de quien la escribió: así no
 * sirve para averiguar si esa persona está suspendida.
 */
create function public.fn_leo_este_pensamiento(p_pensamiento uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.group_reading_thoughts t
     where t.id = p_pensamiento and t.recipient_user_id = (select auth.uid())
       and t.revoked_at is null
       and public.fn_participa_en_lectura(t.reading_id)
       and (
         t.author_user_id = t.recipient_user_id
         or (
           public.fn_puede_compartir(t.author_user_id)
           and exists (
             select 1 from public.group_reading_members a
              where a.reading_id = t.reading_id and a.user_id = t.author_user_id
                and a.left_at is null)
           and not exists (
             select 1 from public.user_blocks b
              where b.user_id = t.recipient_user_id and b.blocked_user_id = t.author_user_id)
           and not exists (
             select 1 from public.hidden_reading_thoughts h
              where h.user_id = t.recipient_user_id and h.thought_id = t.id)
         )
       ));
$$;

revoke all on function public.fn_participa_en_lectura(uuid) from public, anon;
revoke all on function public.fn_leo_este_pensamiento(uuid) from public, anon;
grant execute on function public.fn_participa_en_lectura(uuid) to authenticated;
grant execute on function public.fn_leo_este_pensamiento(uuid) to authenticated;

create policy group_readings_lectura on public.group_readings
  for select using (
    deleted_at is null
    and (
      public.fn_participa_en_lectura(id)
      or (audience = 'church' and public.fn_es_miembro_activo(church_id))
      or (audience = 'group' and public.fn_pertenece_al_grupo(group_id))
      -- La ficha y nada más: es lo que hace falta para retirar una inapropiada.
      or public.fn_lidera_iglesia(church_id)
    )
  );
create policy group_reading_members_lectura on public.group_reading_members
  for select using (left_at is null and public.fn_participa_en_lectura(reading_id));
create policy group_reading_marks_lectura on public.group_reading_marks
  for select using (
    public.fn_participa_en_lectura(reading_id)
    and not exists (
      select 1 from public.user_blocks b
       where b.user_id = (select auth.uid()) and b.blocked_user_id = group_reading_marks.user_id)
  );
create policy group_reading_thoughts_lectura on public.group_reading_thoughts
  for select using (
    recipient_user_id = (select auth.uid()) and public.fn_leo_este_pensamiento(id)
  );
create policy hidden_reading_thoughts_lectura_propia on public.hidden_reading_thoughts
  for select using (user_id = (select auth.uid()));

-- Por columnas: el código de invitación, quién escribió el título y quién no comparte su avance
-- no se leen en la tabla. `reading_code_attempts` no la lee nadie.
grant select (id, church_id, group_id, audience, organizer_user_id, title, readings, starts_on,
              weekdays, pauses, status, created_at, updated_at, finished_at)
  on public.group_readings to authenticated;
grant select (reading_id, user_id, joined_at) on public.group_reading_members to authenticated;
grant select on public.group_reading_marks to authenticated;
grant select on public.group_reading_thoughts to authenticated;
grant select on public.hidden_reading_thoughts to authenticated;

-- ── Lo que pasa al retirar, al salir y al irse quien organiza ────────────

create function public.fn_borrar_pensamiento_retirado()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.revoked_at is not null then
    new.encrypted_shared_payload := 'retirado';
    new.encrypted_content_key := 'retirado';
    new.nonce := 'retirado';
  end if;
  return new;
end
$$;

create trigger group_reading_thoughts_retirar
  before update on public.group_reading_thoughts
  for each row execute function public.fn_borrar_pensamiento_retirado();

/** Si quien organiza ya no participa, lo pasa a otra persona. Si no hay nadie, la cierra. */
create function public.fn_pasar_la_organizacion(p_lectura uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_lectura public.group_readings;
  v_nueva uuid;
begin
  select * into v_lectura from public.group_readings
   where id = p_lectura and deleted_at is null for no key update;
  if v_lectura.id is null or exists (
    select 1 from public.group_reading_members
     where reading_id = p_lectura and user_id = v_lectura.organizer_user_id and left_at is null
  ) then
    return;
  end if;

  select m.user_id into v_nueva
    from public.group_reading_members m
   where m.reading_id = p_lectura and m.left_at is null
   order by (
       v_lectura.audience = 'church' and exists (
         select 1 from public.church_memberships i
          where i.church_id = v_lectura.church_id and i.user_id = m.user_id
            and i.membership_status = 'active' and i.role in ('leader', 'pastor', 'administrator'))
     ) desc, m.joined_at, m.user_id
   limit 1;

  update public.group_readings
     set organizer_user_id = v_nueva,
         status = case when v_nueva is null then 'finished' else status end,
         finished_at = case when v_nueva is null then coalesce(finished_at, now()) else finished_at end
   where id = p_lectura;
end
$$;

create function public.fn_al_dejar_una_lectura()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  delete from public.group_reading_marks
   where reading_id = old.reading_id and user_id = old.user_id;
  update public.group_reading_thoughts set revoked_at = now()
   where reading_id = old.reading_id and revoked_at is null
     and old.user_id in (author_user_id, recipient_user_id);
  perform public.fn_pasar_la_organizacion(old.reading_id);
  return null;
end
$$;

create trigger group_reading_members_al_salir
  after update of left_at on public.group_reading_members
  for each row when (old.left_at is null and new.left_at is not null)
  execute function public.fn_al_dejar_una_lectura();
-- Borrar la cuenta de golpe, desde el panel, no pasa por la solicitud.
create trigger group_reading_members_al_borrar
  after delete on public.group_reading_members
  for each row when (old.left_at is null)
  execute function public.fn_al_dejar_una_lectura();

-- También si se retira desde el panel, con un `update`.
create function public.fn_al_retirar_la_lectura()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  delete from public.group_reading_marks where reading_id = new.id;
  update public.group_reading_thoughts set revoked_at = now()
   where reading_id = new.id and revoked_at is null;
  return null;
end
$$;

create trigger group_readings_al_retirar
  after update of deleted_at on public.group_readings
  for each row when (old.deleted_at is null and new.deleted_at is not null)
  execute function public.fn_al_retirar_la_lectura();

/** Saca a alguien de sus lecturas: de todas, de las de una iglesia o de las de un grupo. */
create function public.fn_sacar_de_lecturas(p_quien uuid, p_iglesia uuid, p_grupo uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_lecturas uuid[];
begin
  -- Se bloquean por orden: dos personas que salen a la vez de varias no se quedan
  -- esperándose una a la otra.
  select array_agg(id) into v_lecturas from (
    select r.id from public.group_readings r
     where (p_iglesia is null or r.church_id = p_iglesia)
       and (p_grupo is null or r.group_id = p_grupo)
       and exists (select 1 from public.group_reading_members m
                    where m.reading_id = r.id and m.user_id = p_quien and m.left_at is null)
     order by r.id
       for no key update
  ) suyas;
  update public.group_reading_members set left_at = now()
   where user_id = p_quien and left_at is null and reading_id = any (v_lecturas);
end
$$;

revoke all on function public.fn_borrar_pensamiento_retirado() from public, anon, authenticated;
revoke all on function public.fn_pasar_la_organizacion(uuid) from public, anon, authenticated;
revoke all on function public.fn_al_dejar_una_lectura() from public, anon, authenticated;
revoke all on function public.fn_al_retirar_la_lectura() from public, anon, authenticated;
revoke all on function public.fn_sacar_de_lecturas(uuid, uuid, uuid)
  from public, anon, authenticated;

-- La de la 0034, y al final sus lecturas.
create or replace function public.fn_al_salir_de_la_iglesia()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'UPDATE' then
    if new.membership_status = 'active' then
      return null;
    end if;
  end if;

  update public.group_memberships set status = 'left', role = 'member'
   where user_id = old.user_id and status <> 'left'
     and group_id in (select id from public.church_groups where church_id = old.church_id);
  update public.mentor_relationships set status = 'ended', ended_at = now()
   where church_id = old.church_id and status in ('pending', 'active')
     and old.user_id in (mentor_user_id, mentee_user_id);
  update public.prayer_shares set revoked_at = now()
   where owner_user_id = old.user_id and revoked_at is null
     and shared_via in ('church', 'pastor') and shared_via_id = old.church_id;
  update public.event_registrations set status = 'cancelled'
   where user_id = old.user_id and status = 'registered'
     and event_id in (
       select id from public.church_events
        where church_id = old.church_id and coalesce(ends_at, starts_at) > now()
     );
  perform public.fn_sacar_de_lecturas(old.user_id, old.church_id, null);
  return null;
end
$$;

-- La de la 0026, y al final las lecturas del grupo. En las de toda la iglesia, y en las que
-- son con invitación, sigue: para esas no hacía falta el grupo.
create or replace function public.fn_al_salir_del_grupo()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'UPDATE' then
    if new.status = 'active' then
      return null;
    end if;
  end if;
  update public.prayer_shares set revoked_at = now()
   where owner_user_id = old.user_id and revoked_at is null
     and shared_via = 'group' and shared_via_id = old.group_id;
  perform public.fn_sacar_de_lecturas(old.user_id, null, old.group_id);
  return null;
end
$$;

-- La de la 0026, y al final todas sus lecturas. Si se arrepiente, puede volver a unirse.
create or replace function public.fn_al_pedir_la_eliminacion()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.prayer_shares set revoked_at = now()
   where owner_user_id = new.user_id and revoked_at is null;
  perform public.fn_sacar_de_lecturas(new.user_id, null, null);
  return null;
end
$$;

-- ── Lo que comparten las funciones de abajo ──────────────────────────────

/** Quién llama. Sin sesión, o con un teléfono retirado, no se sigue. */
create function public.fn_quien_llama()
returns uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise insufficient_privilege using message = 'hace falta una sesión';
  end if;
  -- `security definer` se salta las políticas: a un teléfono retirado hay que
  -- cerrarle la puerta aquí (0024).
  perform public.fn_dispositivo_autorizado();
  return auth.uid();
end
$$;

/**
 * ¿Está dentro de donde se lee? En un grupo que se ha cerrado no entra nadie más, aunque
 * quienes ya leían siguen.
 *
 * Bloquea su sitio hasta terminar: quien se une en el momento en que sale de la iglesia sale
 * también de la lectura, y no se queda dentro por llegar entre una cosa y la otra.
 */
create function public.fn_esta_donde_se_lee(p_quien uuid, p_iglesia uuid, p_grupo uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform 1 from public.church_memberships
   where church_id = p_iglesia and user_id = p_quien and membership_status = 'active'
     for share;
  if not found then
    return false;
  end if;
  if p_grupo is null then
    return true;
  end if;
  perform 1 from public.group_memberships m
    join public.church_groups g on g.id = m.group_id
   where m.group_id = p_grupo and m.user_id = p_quien and m.status = 'active'
     and g.status = 'active'
     for share of m;
  return found;
end
$$;

/** La lectura, bloqueada, si la organiza quien llama. */
create function public.fn_lectura_que_organizo(p_lectura uuid)
returns public.group_readings
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
  v_lectura public.group_readings;
begin
  select * into v_lectura from public.group_readings
   where id = p_lectura and deleted_at is null for no key update;
  if v_lectura.id is null or not public.fn_participa_en_lectura(p_lectura) then
    raise exception using errcode = 'PT404', message = 'esa lectura no está';
  end if;
  if v_lectura.organizer_user_id is distinct from v_yo then
    raise insufficient_privilege using message = 'eso lo decide quien organiza';
  end if;
  return v_lectura;
end
$$;

/** Como se copia un código: con minúsculas, espacios o guiones da igual. */
create function public.fn_codigo_limpio(p_codigo text)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select upper(regexp_replace(p_codigo, '[^A-Za-z0-9]', '', 'g'));
$$;

/** La ficha como la ve quien pregunta. No mira si la puede ver: eso es de quien la llama. */
create function public.fn_fichas_de_lectura(p_lecturas uuid[])
returns table (
  id uuid,
  church_id uuid,
  group_id uuid,
  audience text,
  organizer_user_id uuid,
  title text,
  readings text[],
  starts_on date,
  weekdays smallint[],
  pauses jsonb,
  status text,
  created_at timestamptz,
  finished_at timestamptz,
  join_code text,
  people integer,
  participates boolean,
  shares_progress boolean,
  can_remove boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select r.id, r.church_id, r.group_id, r.audience, r.organizer_user_id, r.title, r.readings,
         r.starts_on, r.weekdays, r.pauses, r.status, r.created_at, r.finished_at,
         case when yo.user_id is not null then r.join_code end,
         (select count(*) from public.group_reading_members m
           where m.reading_id = r.id and m.left_at is null)::integer,
         yo.user_id is not null,
         coalesce(yo.shares_progress, false),
         coalesce(r.organizer_user_id = auth.uid(), false) or public.fn_lidera_iglesia(r.church_id)
    from public.group_readings r
    left join public.group_reading_members yo
      on yo.reading_id = r.id and yo.user_id = auth.uid() and yo.left_at is null
   where r.id = any (p_lecturas) and r.deleted_at is null
   order by yo.user_id is null, r.status, r.created_at desc;
$$;

revoke all on function public.fn_quien_llama() from public, anon, authenticated;
revoke all on function public.fn_esta_donde_se_lee(uuid, uuid, uuid)
  from public, anon, authenticated;
revoke all on function public.fn_lectura_que_organizo(uuid) from public, anon, authenticated;
revoke all on function public.fn_codigo_limpio(text) from public, anon, authenticated;
revoke all on function public.fn_fichas_de_lectura(uuid[]) from public, anon, authenticated;

-- ── Proponer, encontrar, unirse y salir ──────────────────────────────────

/** Devuelve el código de invitación, si lo tiene. */
create function public.crear_lectura_en_grupo(
  p_id uuid,
  p_alcance text,
  p_iglesia uuid,
  p_grupo uuid,
  p_titulo text,
  p_lecturas text[],
  p_empieza date,
  p_dias smallint[],
  p_comparto boolean default false
)
returns table (id uuid, join_code text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  -- Sin las que se confunden. Son 31.
  c_letras constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_yo uuid := public.fn_quien_llama();
  v_hoy date := (now() at time zone 'utc')::date;
  v_iglesia uuid := p_iglesia;
  v_codigo text;
  v_azar bytea;
begin
  -- De una en una por persona: contando a la vez, dos no se verían.
  perform pg_advisory_xact_lock(hashtextextended('group_readings:' || v_yo::text, 0));

  -- Antes que lo demás: la que ya entró no se rechaza por repetirla.
  return query select r.id, r.join_code::text from public.group_readings r
    where r.id = p_id and r.organizer_user_id = v_yo and r.deleted_at is null;
  if found then
    return;
  end if;

  if not public.fn_puede_compartir(v_yo) then
    raise exception using errcode = 'PT403', message = 'compartir está suspendido';
  end if;
  if p_alcance = 'group' then
    select g.church_id into v_iglesia from public.church_groups g where g.id = p_grupo;
  end if;
  if not public.fn_esta_donde_se_lee(v_yo, v_iglesia, p_grupo)
     or (p_alcance = 'church' and not public.fn_lidera_iglesia(v_iglesia)) then
    raise insufficient_privilege using message = 'ahí no se puede proponer una lectura';
  end if;
  -- Diez en marcha. Y veinte al día, también las que ya se hayan retirado: si no, empezar y
  -- retirar sin parar llenaría la tabla.
  if (select count(*) >= 10 from public.group_readings r
       where r.organizer_user_id = v_yo and r.status = 'active' and r.deleted_at is null)
     or (select count(*) >= 20 from public.group_readings r
          where r.title_author_user_id = v_yo and r.created_at > now() - interval '1 day') then
    raise exception using errcode = 'PT429', message = 'ya se han propuesto muchas';
  end if;
  -- El día es el del teléfono, y un año a cada lado: hay quien ya va por la mitad.
  if p_empieza is null or p_empieza not between v_hoy - 366 and v_hoy + 366 then
    raise exception using errcode = '22023', message = 'esa fecha no vale';
  end if;

  if p_alcance = 'invited' then
    loop
      -- Aleatorio del bueno, y sin depender de en qué esquema esté `pgcrypto`. Se saltan los
      -- dos octetos que en un UUID llevan bits fijos.
      v_azar := uuid_send(gen_random_uuid());
      select string_agg(substr(c_letras, 1 + get_byte(v_azar, sitio) % 31, 1), '')
        into v_codigo from unnest(array[0, 1, 2, 3, 4, 5, 9, 10]) sitio;
      exit when not exists (select 1 from public.group_readings r where r.join_code = v_codigo);
    end loop;
  end if;

  insert into public.group_readings
      (id, church_id, group_id, audience, organizer_user_id, title, title_author_user_id,
       readings, starts_on, weekdays, join_code)
    values (p_id, v_iglesia, p_grupo, p_alcance, v_yo, trim(p_titulo), v_yo,
            p_lecturas, p_empieza,
            -- En orden, vengan como vengan. Lo que no sea un día lo rechaza la tabla.
            (select array_agg(distinct dia order by dia) from unnest(p_dias) dia), v_codigo);
  insert into public.group_reading_members (reading_id, user_id, shares_progress)
    values (p_id, v_yo, coalesce(p_comparto, false));

  return query select p_id, v_codigo;
end
$$;

/**
 * Las lecturas que puede ver quien pregunta: en las que participa, y las que están en marcha en
 * sus grupos y en sus iglesias.
 *
 * Lo que proponga alguien de quien no se recibe nada no sale, salvo que ya se participe. A quien
 * lidera le sale siempre: tiene que poder retirarla.
 */
create function public.lecturas_en_grupo()
returns table (
  id uuid,
  church_id uuid,
  group_id uuid,
  audience text,
  organizer_user_id uuid,
  title text,
  readings text[],
  starts_on date,
  weekdays smallint[],
  pauses jsonb,
  status text,
  created_at timestamptz,
  finished_at timestamptz,
  join_code text,
  people integer,
  participates boolean,
  shares_progress boolean,
  can_remove boolean
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_yo uuid := public.fn_quien_llama();
begin
  return query
    select f.* from public.fn_fichas_de_lectura(array(
      select r.id
        from public.group_readings r
        left join public.group_reading_members m
          on m.reading_id = r.id and m.user_id = v_yo and m.left_at is null
       where r.deleted_at is null
         and r.church_id in (
           select i.church_id from public.church_memberships i
            where i.user_id = v_yo and i.membership_status = 'active')
         and (
           m.user_id is not null
           or (r.status = 'active' and (
             public.fn_lidera_iglesia(r.church_id)
             or (
               (r.audience = 'church'
                or exists (
                  select 1 from public.church_groups g
                   where g.id = r.group_id and g.status = 'active'
                     and public.fn_pertenece_al_grupo(g.id)))
               and not exists (
                 select 1 from public.user_blocks b
                  where b.user_id = v_yo
                    and b.blocked_user_id in (r.organizer_user_id, r.title_author_user_id))
             )
           ))
         )
       order by m.user_id is null, r.status, r.created_at desc
       limit 60
    )) f;
end
$$;

/**
 * La de un código. Vacío si no existe.
 *
 * A quien no es de esa iglesia solo le dice cuál es: `belongs` a falso y la ficha vacía.
 */
create function public.lectura_por_codigo(p_codigo text)
returns table (
  belongs boolean,
  church_name text,
  church_slug text,
  id uuid,
  church_id uuid,
  group_id uuid,
  audience text,
  organizer_user_id uuid,
  title text,
  readings text[],
  starts_on date,
  weekdays smallint[],
  pauses jsonb,
  status text,
  created_at timestamptz,
  finished_at timestamptz,
  join_code text,
  people integer,
  participates boolean,
  shares_progress boolean,
  can_remove boolean
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  c_fallos_al_dia constant integer := 20;
  v_yo uuid := public.fn_quien_llama();
  v_hoy date := (now() at time zone 'utc')::date;
  v_codigo text := public.fn_codigo_limpio(p_codigo);
  v_lectura uuid;
  v_iglesia public.churches;
begin
  -- Muchos a la vez cuentan uno detrás de otro.
  perform pg_advisory_xact_lock(hashtextextended('reading_code_attempts:' || v_yo::text, 0));
  if exists (select 1 from public.reading_code_attempts a
              where a.user_id = v_yo and a.attempt_date = v_hoy
                and a.failed_count >= c_fallos_al_dia) then
    raise exception using errcode = 'PT429', message = 'demasiados códigos por hoy';
  end if;

  select r.id into v_lectura from public.group_readings r
   where r.join_code = v_codigo and r.deleted_at is null;
  if v_lectura is null then
    insert into public.reading_code_attempts as a (user_id, attempt_date, failed_count)
      values (v_yo, v_hoy, 1)
      on conflict (user_id) do update
        set failed_count = case when a.attempt_date = v_hoy then a.failed_count + 1 else 1 end,
            attempt_date = v_hoy;
    return;
  end if;

  select i.* into v_iglesia from public.churches i
    join public.group_readings r on r.church_id = i.id where r.id = v_lectura;
  if not public.fn_es_miembro_activo(v_iglesia.id) then
    belongs := false;
    church_name := v_iglesia.name;
    church_slug := v_iglesia.slug;
    return next;
    return;
  end if;
  return query
    select true, v_iglesia.name::text, v_iglesia.slug::text, f.*
      from public.fn_fichas_de_lectura(array[v_lectura]) f;
end
$$;

/** Repetirlo estando dentro solo cambia si se comparte el avance: vale lo último que se dijo. */
create function public.unirse_a_lectura(
  p_lectura uuid,
  p_codigo text default null,
  p_comparto boolean default false
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  c_participantes constant integer := 500;
  v_yo uuid := public.fn_quien_llama();
  v_comparto boolean := coalesce(p_comparto, false);
  v_lectura public.group_readings;
begin
  select * into v_lectura from public.group_readings where id = p_lectura and deleted_at is null;
  if v_lectura.id is null
     or not (public.fn_participa_en_lectura(p_lectura)
             or public.fn_esta_donde_se_lee(v_yo, v_lectura.church_id, v_lectura.group_id)) then
    raise exception using errcode = 'PT404', message = 'esa lectura no está';
  end if;
  -- Quien llegue a la vez espera aquí. Al seguir, ya cuenta a quien se le adelantó.
  select * into v_lectura from public.group_readings
   where id = p_lectura and deleted_at is null for no key update;
  if v_lectura.id is null then
    raise exception using errcode = 'PT404', message = 'esa lectura no está';
  end if;

  if not public.fn_participa_en_lectura(p_lectura) then
    if v_lectura.audience = 'invited'
       and v_lectura.join_code is distinct from public.fn_codigo_limpio(p_codigo) then
      raise exception using errcode = 'PT404', message = 'esa lectura no está';
    end if;
    if v_lectura.status <> 'active' then
      raise exception using errcode = 'PT410', message = 'esa lectura ya terminó';
    end if;
    if (select count(*) >= c_participantes from public.group_reading_members
         where reading_id = p_lectura and left_at is null) then
      raise exception using errcode = 'PT409', message = 'no caben más personas';
    end if;
  end if;

  insert into public.group_reading_members as m (reading_id, user_id, shares_progress)
    values (p_lectura, v_yo, v_comparto)
    on conflict (reading_id, user_id) do update
      set shares_progress = excluded.shares_progress,
          joined_at = case when m.left_at is null then m.joined_at else now() end,
          left_at = null;
  if not v_comparto then
    delete from public.group_reading_marks where reading_id = p_lectura and user_id = v_yo;
  end if;
end
$$;

/** Se puede siempre, sin permiso de nadie, y repetirlo no es un error. */
create function public.salir_de_lectura(p_lectura uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
begin
  perform 1 from public.group_readings where id = p_lectura for no key update;
  update public.group_reading_members set left_at = now()
   where reading_id = p_lectura and user_id = v_yo and left_at is null;
end
$$;

-- ── Compartir por dónde se va ────────────────────────────────────────────

create function public.compartir_mi_avance(p_lectura uuid, p_comparto boolean)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
begin
  if not public.fn_participa_en_lectura(p_lectura) then
    raise exception using errcode = 'PT404', message = 'esa lectura no está';
  end if;
  update public.group_reading_members set shares_progress = p_comparto
   where reading_id = p_lectura and user_id = v_yo and left_at is null;
  if not p_comparto then
    delete from public.group_reading_marks where reading_id = p_lectura and user_id = v_yo;
  end if;
end
$$;

/**
 * Apunta varias a la vez: `[{ "numero": 3, "leida": "2027-01-05", "animo": "amen" }]`.
 *
 * La que ya estaba se queda con su fecha. El ánimo cambia solo si viene: sin la clave se queda
 * el que hubiera, y con `null` se quita. Así ponerse al día no borra nada.
 */
create function public.marcar_lecturas(p_lectura uuid, p_marcas jsonb)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
  v_hoy date := (now() at time zone 'utc')::date;
  v_comparto boolean;
  v_cuantas integer;
  v_desde date;
begin
  -- Se bloquea su sitio: quien sale o deja de compartir a la vez no puede dejar una marca detrás.
  select m.shares_progress, cardinality(r.readings), (r.created_at at time zone 'utc')::date - 1
    into v_comparto, v_cuantas, v_desde
    from public.group_reading_members m join public.group_readings r on r.id = m.reading_id
   where m.reading_id = p_lectura and m.user_id = v_yo
     and m.left_at is null and r.deleted_at is null
     for no key update of m;
  if not found then
    raise exception using errcode = 'PT404', message = 'esa lectura no está';
  end if;
  if not v_comparto then
    raise exception using errcode = 'PT412', message = 'el avance no se comparte';
  end if;

  if jsonb_typeof(p_marcas) is distinct from 'array' or jsonb_array_length(p_marcas) > 1189
     or exists (select 1 from jsonb_array_elements(p_marcas) una
                 where coalesce((una ->> 'numero')::integer not between 1 and v_cuantas, true)) then
    raise exception using errcode = '22023', message = 'esas lecturas no son de este plan';
  end if;

  -- La fecha es la del teléfono, que puede tener mal el reloj: la que no puede ser se arrima a
  -- la más cercana que sí, en vez de dejar sin apuntar todo lo demás.
  insert into public.group_reading_marks (reading_id, user_id, reading_number, read_on)
    select distinct on (numero) p_lectura, v_yo, numero,
           greatest(v_desde, least(v_hoy + 1, coalesce(leida, v_hoy)))
      from (select (una ->> 'numero')::integer as numero, (una ->> 'leida')::date as leida, orden
              from jsonb_array_elements(p_marcas) with ordinality todas (una, orden)) suyas
     order by numero, orden
    on conflict do nothing;
  update public.group_reading_marks m set cheer = suyas.animo
    from (select distinct on ((una ->> 'numero')::integer)
                 (una ->> 'numero')::integer as numero, una ->> 'animo' as animo
            from jsonb_array_elements(p_marcas) with ordinality todas (una, orden)
           where una ? 'animo'
           order by (una ->> 'numero')::integer, orden desc) suyas
   where m.reading_id = p_lectura and m.user_id = v_yo and m.reading_number = suyas.numero;
end
$$;

create function public.desmarcar_lectura(p_lectura uuid, p_numero integer)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
begin
  delete from public.group_reading_marks
   where reading_id = p_lectura and user_id = v_yo and reading_number = p_numero;
end
$$;

-- ── Lo que hace quien organiza ───────────────────────────────────────────

/**
 * Unos días sin leer, los dos incluidos. El calendario de todos se mueve lo que duren.
 *
 * Si pisa otro descanso se juntan en uno: así siempre se pueden contar sin mirar cuál vale.
 */
create function public.poner_descanso(p_lectura uuid, p_desde date, p_hasta date)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_lectura public.group_readings := public.fn_lectura_que_organizo(p_lectura);
  v_desde date := p_desde;
  v_hasta date := p_hasta;
  v_descansos jsonb;
begin
  if v_lectura.status <> 'active' then
    raise exception using errcode = 'PT410', message = 'esa lectura ya terminó';
  end if;
  select least(p_desde, min((uno ->> 'desde')::date)), greatest(p_hasta, max((uno ->> 'hasta')::date))
    into v_desde, v_hasta
    from jsonb_array_elements(v_lectura.pauses) uno
   where (uno ->> 'desde')::date <= p_hasta and (uno ->> 'hasta')::date >= p_desde;
  -- Tres meses como mucho, y no de antes de empezar ni de dentro de mil años.
  if p_desde is null or p_hasta is null or p_hasta < p_desde or v_hasta - v_desde > 92
     or p_hasta < v_lectura.starts_on or p_desde > v_lectura.starts_on + 3660 then
    raise exception using errcode = '22023', message = 'esas fechas no valen';
  end if;

  select jsonb_agg(uno order by uno ->> 'desde') into v_descansos from (
    select uno from jsonb_array_elements(v_lectura.pauses) uno
     where (uno ->> 'desde')::date > p_hasta or (uno ->> 'hasta')::date < p_desde
    union all
    select jsonb_build_object('desde', v_desde, 'hasta', v_hasta)
  ) todos;
  if jsonb_array_length(v_descansos) > 12 then
    raise exception using errcode = 'PT409', message = 'no caben más descansos';
  end if;
  update public.group_readings set pauses = v_descansos where id = p_lectura;
end
$$;

/** El que empieza ese día. Si ya no está, no pasa nada. */
create function public.quitar_descanso(p_lectura uuid, p_desde date)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_lectura public.group_readings := public.fn_lectura_que_organizo(p_lectura);
begin
  update public.group_readings
     set pauses = coalesce(
       (select jsonb_agg(uno order by uno ->> 'desde') from jsonb_array_elements(v_lectura.pauses) uno
         where (uno ->> 'desde')::date is distinct from p_desde), '[]'::jsonb)
   where id = p_lectura;
end
$$;

create function public.renombrar_lectura(p_lectura uuid, p_titulo text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
  v_lectura public.group_readings := public.fn_lectura_que_organizo(p_lectura);
begin
  if not public.fn_puede_compartir(v_yo) then
    raise exception using errcode = 'PT403', message = 'compartir está suspendido';
  end if;
  -- Repetir el que ya tenía no lo hace suyo.
  if trim(p_titulo) is distinct from v_lectura.title then
    update public.group_readings set title = trim(p_titulo), title_author_user_id = v_yo
     where id = p_lectura;
  end if;
end
$$;

create function public.terminar_lectura(p_lectura uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_lectura public.group_readings := public.fn_lectura_que_organizo(p_lectura);
begin
  if v_lectura.status = 'active' then
    update public.group_readings set status = 'finished', finished_at = now() where id = p_lectura;
  end if;
end
$$;

/** Desaparece para todos. La puede retirar quien la organiza, y quien lidera la iglesia. */
create function public.retirar_lectura(p_lectura uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
  v_lectura public.group_readings;
begin
  select * into v_lectura from public.group_readings where id = p_lectura for no key update;
  if v_lectura.id is null
     or not (coalesce(v_lectura.organizer_user_id = v_yo, false)
             or public.fn_lidera_iglesia(v_lectura.church_id)) then
    -- A quien participa y no la organiza se le dice por qué; a los demás, que no está.
    if v_lectura.id is not null and public.fn_participa_en_lectura(p_lectura) then
      raise insufficient_privilege using message = 'eso lo decide quien organiza';
    end if;
    raise exception using errcode = 'PT404', message = 'esa lectura no está';
  end if;
  if v_lectura.deleted_at is null then
    update public.group_readings set deleted_at = now() where id = p_lectura;
  end if;
end
$$;

-- ── Lo que me llevo ──────────────────────────────────────────────────────

/**
 * Para quién hay que sellar un pensamiento. También para quien lo escribe: así lo encuentra
 * igual en otro teléfono.
 *
 * Salen las que no tienen clave, para poder decir que no les llegará. No salen las personas de
 * quienes no se quiere recibir. Que alguien no quiera recibir de quien pregunta no se nota.
 */
create function public.destinatarios_de_lectura(p_lectura uuid)
returns table (user_id uuid, public_key text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_yo uuid := public.fn_quien_llama();
begin
  if not public.fn_puede_compartir(v_yo) then
    raise exception using errcode = 'PT403', message = 'compartir está suspendido';
  end if;
  if not public.fn_participa_en_lectura(p_lectura) then
    raise exception using errcode = 'PT404', message = 'esa lectura no está';
  end if;
  return query
    select m.user_id, claves.public_key
      from public.group_reading_members m
      left join public.user_sharing_keys claves on claves.user_id = m.user_id
     where m.reading_id = p_lectura and m.left_at is null
       and not exists (
         select 1 from public.user_blocks b
          where b.user_id = v_yo and b.blocked_user_id = m.user_id)
     order by m.user_id;
end
$$;

/**
 * Envía las copias selladas: `[{ "para": …, "carga": …, "efimera": …, "nonce": … }]`.
 *
 * Volver a enviar cambia lo que decía: es uno por lectura y persona. A quien se haya ido
 * mientras tanto no le llega, y se devuelve a cuántas sí. Las copias de antes que no vengan
 * esta vez se retiran, o a alguien se le quedaría lo que se quiso cambiar.
 */
create function public.enviar_pensamiento(p_lectura uuid, p_numero integer, p_copias jsonb)
returns table (sent integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
  v_cuantas integer;
  v_dentro uuid[];
  v_llegan uuid[];
begin
  if not public.fn_puede_compartir(v_yo) then
    raise exception using errcode = 'PT403', message = 'compartir está suspendido';
  end if;
  -- De uno en uno: dos teléfonos de la misma persona no dejan mezclado lo de uno y lo de otro.
  perform pg_advisory_xact_lock(hashtextextended('group_reading_thoughts:' || v_yo::text, 0));
  -- Y el sitio de cada cual bloqueado, siempre en el mismo orden: quien sale mientras tanto,
  -- quien escribe o quien recibe, no se deja nada detrás.
  select array_agg(user_id) into v_dentro from (
    select m.user_id from public.group_reading_members m
     where m.reading_id = p_lectura and m.left_at is null
     order by m.user_id
       for share
  ) todos;
  select cardinality(r.readings) into v_cuantas from public.group_readings r
   where r.id = p_lectura and r.deleted_at is null and v_yo = any (v_dentro);
  if not found then
    raise exception using errcode = 'PT404', message = 'esa lectura no está';
  end if;
  if coalesce(p_numero not between 1 and v_cuantas, true)
     or jsonb_typeof(p_copias) is distinct from 'array'
     or jsonb_array_length(p_copias) not between 1 and 500 then
    raise exception using errcode = '22023', message = 'eso no se puede enviar';
  end if;

  with enviadas as (
    insert into public.group_reading_thoughts as t
        (reading_id, reading_number, author_user_id, recipient_user_id,
         encrypted_shared_payload, encrypted_content_key, nonce)
      select distinct on (una ->> 'para') p_lectura, p_numero, v_yo, (una ->> 'para')::uuid,
             una ->> 'carga', una ->> 'efimera', una ->> 'nonce'
        from jsonb_array_elements(p_copias) una
       where (una ->> 'para')::uuid = any (v_dentro)
         and not exists (
           select 1 from public.user_blocks b
            where b.user_id = v_yo and b.blocked_user_id = (una ->> 'para')::uuid)
      -- La misma copia, y no otra: quien la quitó de su lista no la vuelve a ver por corregirla.
      on conflict on constraint group_reading_thoughts_una_por_persona do update
        set encrypted_shared_payload = excluded.encrypted_shared_payload,
            encrypted_content_key = excluded.encrypted_content_key,
            nonce = excluded.nonce, created_at = now(), revoked_at = null
      returning t.recipient_user_id
  )
  select coalesce(array_agg(recipient_user_id), '{}') into v_llegan from enviadas;

  update public.group_reading_thoughts set revoked_at = now()
   where reading_id = p_lectura and reading_number = p_numero and author_user_id = v_yo
     and revoked_at is null and recipient_user_id <> all (v_llegan);
  return query select cardinality(v_llegan);
end
$$;

create function public.retirar_pensamiento(p_lectura uuid, p_numero integer)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
begin
  update public.group_reading_thoughts set revoked_at = now()
   where reading_id = p_lectura and reading_number = p_numero and author_user_id = v_yo
     and revoked_at is null;
end
$$;

-- ── No querer recibir, y avisar ──────────────────────────────────────────

/** Lo de la 0027, y además los pensamientos. Vale venga de una oración o de una lectura. */
create function public.fn_dejar_de_recibir_de(p_yo uuid, p_otra uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.user_blocks (user_id, blocked_user_id) values (p_yo, p_otra)
    on conflict do nothing;
  update public.mentor_relationships set status = 'ended', ended_at = now()
   where status in ('pending', 'active')
     and ((mentor_user_id = p_yo and mentee_user_id = p_otra)
       or (mentor_user_id = p_otra and mentee_user_id = p_yo));
  update public.prayer_shares set revoked_at = now()
   where owner_user_id = p_yo and recipient_user_id = p_otra and revoked_at is null;
  update public.group_reading_thoughts set revoked_at = now()
   where author_user_id = p_yo and recipient_user_id = p_otra and revoked_at is null;
end
$$;

revoke all on function public.fn_dejar_de_recibir_de(uuid, uuid) from public, anon, authenticated;

-- La de la 0027: comprueba lo mismo, y lo que hace está en la función de arriba.
create or replace function public.dejar_de_recibir(p_copia uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := auth.uid();
  v_otra uuid;
begin
  perform public.fn_dispositivo_autorizado();
  select owner_user_id into v_otra from public.prayer_shares
   where id = p_copia and recipient_user_id = v_yo;
  if v_otra is null then
    raise exception using errcode = 'PT404', message = 'esa copia ya no está';
  end if;
  perform public.fn_dejar_de_recibir_de(v_yo, v_otra);
end
$$;

create function public.quitar_pensamiento_de_mi_lista(p_pensamiento uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
begin
  insert into public.hidden_reading_thoughts (user_id, thought_id)
    select v_yo, t.id from public.group_reading_thoughts t
     where t.id = p_pensamiento and t.recipient_user_id = v_yo and t.author_user_id <> v_yo
    on conflict do nothing;
end
$$;

/**
 * Dejar de recibir de alguien con quien se lee. No hace falta que haya escrito nada: también
 * dejan de verse sus marcas y sus ánimos.
 */
create function public.dejar_de_recibir_de_lectura(p_lectura uuid, p_persona uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
begin
  if p_persona = v_yo or not public.fn_participa_en_lectura(p_lectura) or not exists (
    -- También si acaba de salir: irse deprisa no puede impedirlo.
    select 1 from public.group_reading_members
     where reading_id = p_lectura and user_id = p_persona
  ) then
    raise exception using errcode = 'PT404', message = 'esa persona no está';
  end if;
  perform public.fn_dejar_de_recibir_de(v_yo, p_persona);
end
$$;

/**
 * Avisa de un pensamiento, o del título de la lectura si no se dice cuál.
 *
 * De quién es lo pone el servidor, como en la 0027. Vale también si ya se ha retirado. El
 * pensamiento deja de verse; la lectura no, que de ella se sale.
 */
create function public.avisar_de_lectura(
  p_lectura uuid,
  p_motivo text,
  p_dejar_de_recibir boolean default false,
  p_pensamiento uuid default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
  v_de uuid;
  v_iglesia uuid;
begin
  if p_pensamiento is null then
    select r.title_author_user_id, r.church_id into v_de, v_iglesia from public.group_readings r
     where r.id = p_lectura and public.fn_es_miembro_activo(r.church_id);
  else
    select t.author_user_id into v_de from public.group_reading_thoughts t
     where t.id = p_pensamiento and t.reading_id = p_lectura and t.recipient_user_id = v_yo;
  end if;
  if v_de is null or v_de = v_yo then
    raise exception using errcode = 'PT404', message = 'eso ya no está';
  end if;

  insert into public.abuse_reports as a
      (reporter_user_id, reported_user_id, content_type, prayer_id, shared_via, shared_via_id, reason)
    values (v_yo, v_de,
            case when p_pensamiento is null then 'group_reading' else 'reading_thought' end,
            coalesce(p_pensamiento, p_lectura),
            case when p_pensamiento is null then 'church' else 'reading' end,
            coalesce(v_iglesia, p_lectura), p_motivo)
    -- Si el título lo ha cambiado otra persona, el aviso es de ella y está por mirar.
    on conflict (reporter_user_id, prayer_id) do update
      set reason = excluded.reason, reported_user_id = excluded.reported_user_id,
          reviewed_at = case when a.reported_user_id = excluded.reported_user_id
                             then a.reviewed_at end;

  if p_pensamiento is not null then
    perform public.quitar_pensamiento_de_mi_lista(p_pensamiento);
  end if;
  if p_dejar_de_recibir then
    perform public.fn_dejar_de_recibir_de(v_yo, v_de);
  end if;
end
$$;

do $$
declare
  v_funcion text;
begin
  foreach v_funcion in array array[
    'crear_lectura_en_grupo(uuid, text, uuid, uuid, text, text[], date, smallint[], boolean)',
    'lecturas_en_grupo()',
    'lectura_por_codigo(text)',
    'unirse_a_lectura(uuid, text, boolean)',
    'salir_de_lectura(uuid)',
    'compartir_mi_avance(uuid, boolean)',
    'marcar_lecturas(uuid, jsonb)',
    'desmarcar_lectura(uuid, integer)',
    'poner_descanso(uuid, date, date)',
    'quitar_descanso(uuid, date)',
    'renombrar_lectura(uuid, text)',
    'terminar_lectura(uuid)',
    'retirar_lectura(uuid)',
    'destinatarios_de_lectura(uuid)',
    'enviar_pensamiento(uuid, integer, jsonb)',
    'retirar_pensamiento(uuid, integer)',
    'quitar_pensamiento_de_mi_lista(uuid)',
    'dejar_de_recibir_de_lectura(uuid, uuid)',
    'avisar_de_lectura(uuid, text, boolean, uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', v_funcion);
    execute format('grant execute on function public.%s to authenticated', v_funcion);
  end loop;
end
$$;

-- ── Lo que ya no hace falta guardar ──────────────────────────────────────

-- La de la 0036, y al final lo de las lecturas.
create or replace function public.fn_limpiar_comparticiones()
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  update public.prayer_shares set revoked_at = now()
   where revoked_at is null and expires_at <= now();
  delete from public.prayer_shares where revoked_at < now() - interval '30 days';
  -- Lo revisado se guarda un año, por si se repite. Lo que nadie ha mirado, no se borra.
  delete from public.abuse_reports where reviewed_at < now() - interval '1 year';
  delete from public.ai_response_reports where reviewed_at < now() - interval '1 year';
  delete from public.group_reading_thoughts where revoked_at < now() - interval '30 days';
  delete from public.group_reading_members where left_at < now() - interval '30 days';
  -- Las retiradas, y las que se cerraron porque no quedaba nadie. Si alguien avisó del título,
  -- espera a que se mire: el aviso no lo lleva.
  delete from public.group_readings r
   where (r.deleted_at < now() - interval '30 days'
          or (r.finished_at < now() - interval '30 days'
              and not exists (select 1 from public.group_reading_members m
                               where m.reading_id = r.id and m.left_at is null)))
     and not exists (
       select 1 from public.abuse_reports a
        where a.prayer_id = r.id and a.content_type = 'group_reading' and a.reviewed_at is null);
$$;

-- ───────────────────────────────────────────────────────────
-- 0039_organizar_la_iglesia.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0039 — Organizar la iglesia desde la aplicación (Documentos 8 y 12).
--
-- Hasta ahora una iglesia, sus grupos, sus eventos y sus sermones se escribían a mano en la
-- base de datos, y los encargos también. Desde aquí los lleva quien toca, desde su teléfono.
--
-- **Nada de este archivo enseña a nadie de la iglesia algo privado de otra persona.** De
-- alguien se ve lo de siempre: el nombre que puso para esa iglesia, su encargo, desde cuándo
-- está, en qué grupos y a qué eventos se apuntó.
--
-- ── Quién puede qué ──────────────────────────────────────────────────────
--
--                                      administra  pastor        líder  lleva un grupo
--   Datos de la iglesia y código       sí          sí            —      —
--   Dar y quitar encargos              todos       mentor/líder  —      —
--   Sacar a alguien de la iglesia      sí (1)      sí (2)        —      —
--   Aceptar a quien pide entrar        sí          sí            sí     —
--   Grupos: crear, cerrar, quién       sí          sí            sí     —
--   Grupos: descripción, horario,      sí          sí            sí     el suyo
--     aceptar y sacar
--   Eventos, lista y asistencia        sí          sí            sí     los de su grupo
--   Sermones                           sí          sí            sí     —
--   Cerrar la iglesia                  sí          —             —      —
--
--   (1) No a quien también administra. (2) Ni a quien administra ni a otro pastor.
--   Cualquiera puede dejar su propio encargo.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Una sola puerta: las funciones.** Quien lideraba podía escribir en las tablas, y entonces
--    podía cambiar cualquier columna: el código de la iglesia, su estado, a qué iglesia
--    pertenece un grupo. Ahora puede lo mismo, y más, pero por funciones que miran quién llama,
--    qué le toca y si tiene suspendido compartir. La aplicación nunca escribió en esas tablas.
--    Lo que cabe en cada texto lo dice la propia tabla, y vale también para el panel.
--
-- 2. **Las iglesias dejan de poder listarse.** Cualquiera con cuenta podía bajarse todas, con su
--    ciudad y su código. Cuando las daba de alta una persona no era grave; ahora puede crear una
--    cualquiera, también la que se reúne en una casa y no quiere salir en una lista. Se
--    encuentran por su código, con `iglesia_por_codigo`, y las lee quien está en ella, lo ha
--    pedido o a quien se le contestó. Es también lo que quita sentido a crear una con el nombre
--    de otra.
--
-- 3. **Un código que se deja no lo puede coger otra.** Sigue en carteles y en mensajes viejos:
--    quien lo cogiera recibiría a la gente de esa iglesia. Se guardan los diez últimos.
--
-- 4. **Siempre hay quien administre, mientras haya a quien pasárselo.** Si se va quien lo hacía y
--    no queda otra persona, pasa a quien lleve más tiempo de pastor y, si no hay, de líder. A
--    quien no tiene ningún encargo, nunca: darle poder a quien nadie eligió es peor que no
--    tener a nadie. Al pedir eliminar la cuenta se pasa ya, y no a los 30 días; quien se
--    arrepiente sigue administrando, junto a la otra persona.
--
-- 5. **Los encargos de una iglesia se cambian de uno en uno.** Se bloquea la fila de la iglesia y
--    se mira después: de dos personas que se quitan el encargo a la vez, la segunda ya no lo
--    tiene. Antes se bloquea la fila de a quién se le cambia, siempre en ese orden, para que
--    nadie se quede esperando a quien le espera.
--
-- 6. **Cerrar la iglesia es sacar a todo el mundo por el camino de siempre.** Así se retira lo
--    que hay que retirar: lo compartido, los acompañamientos, las inscripciones, las lecturas en
--    grupo. **Cerrar un grupo no saca a nadie**, porque quienes estaban leyendo juntos pueden
--    terminar (0038). Se retira lo que se compartió en él, y ya no se puede compartir: de un
--    grupo que no se ve en ningún sitio nadie podría salir para retirarlo.
--
-- 7. **La lista de un evento dura una semana.** Mientras, quien lo organiza ve quién se apuntó y
--    marca quién ha venido. Después solo queda quién vino: que alguien no viniera no se guarda a
--    la vista de nadie. Quien anuló su plaza no sale nunca.
--
-- 8. **«Cada semana» es a la misma hora de allí**, también la semana del cambio de hora. Por eso
--    las fechas las saca el servidor con la zona de la iglesia, y no sumando horas.
--
-- 9. **Cambiar «este y los siguientes» lleva a los demás solo lo que se ha cambiado.** Si una
--    semana tenía otro título, mover todas de sitio no se lo quita.
--
-- 10. **De lo que publica una iglesia responde la iglesia.** Un aviso de abuso de un evento, un
--     grupo o un sermón dice cuál es y de qué iglesia, y no señala a una persona.
--
-- Códigos que devuelven las funciones: `42501` no te toca; `PT403` tienes suspendido compartir;
-- `PT404` no está o no lo puedes ver; `PT409` la iglesia se quedaría sin quien la administre;
-- `PT410` ya se canceló, se cerró o pasó; `PT422` ya administras tres; `PT429` tres en un día.
-- Lo que no cabe o no vale da el error de la tabla o `22023`, que son un 400.
--
-- Compatible con las versiones anteriores de la aplicación salvo en una cosa: ya no encuentran
-- ninguna iglesia por su código (decisión 2). Quien ya está en una no nota nada. Con la
-- aplicación nueva y sin esta migración, buscar por el código sigue funcionando.
--
-- Va detrás de la 0038: usa su `fn_quien_llama` y amplía su `content_type`.
--
-- Reversión: borrar las funciones y los disparadores nuevos, las columnas `retired_slugs` y
-- `series_id` y las restricciones; devolver `fn_lidera_iglesia` a la 0012,
-- `fn_proteger_membresia` a la 0026 y las políticas y privilegios de `churches`,
-- `church_groups`, `church_events`, `event_registrations` y `sermons` a la 0012, la 0013 y la
-- 0026, `fn_lidera_grupo` a la 0026 y `fn_llega_por` a la 0027; y volver a exigir `reported_user_id`, borrando antes los avisos que no lo llevan.

-- ── Lo que cabe ──────────────────────────────────────────────────────────
--
-- `not valid`: se exige a lo que se escriba desde ahora. Lo escrito a mano hasta aquí no para la
-- migración; si algo no cabe, lo dirá al ir a cambiarlo.

/** `{ "dias": [2, 4], "hora": "19:30", "lugar": "Casa de Ana" }`. De 1, lunes, a 7, domingo. */
create function public.fn_horario_bien_escrito(p_horario jsonb)
returns boolean
language plpgsql
immutable
set search_path = public, pg_temp
as $$
begin
  if jsonb_typeof(p_horario) <> 'object'
     or not p_horario ?& array['dias', 'hora', 'lugar']
     or p_horario - array['dias', 'hora', 'lugar'] <> '{}'::jsonb
     or jsonb_typeof(p_horario -> 'dias') <> 'array'
     or jsonb_typeof(p_horario -> 'hora') not in ('string', 'null')
     or jsonb_typeof(p_horario -> 'lugar') not in ('string', 'null') then
    return false;
  end if;
  return
    -- En orden y sin repetir. Puede no haber ninguno: hay grupos que se citan cada vez.
    p_horario -> 'dias' = (
      select coalesce(jsonb_agg(distinct dia order by dia), '[]'::jsonb)
        from jsonb_array_elements(p_horario -> 'dias') dia
       where dia::text ~ '^[1-7]$')
    and coalesce(p_horario ->> 'hora' ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$', true)
    and coalesce(length(trim(p_horario ->> 'lugar')) >= 1
                 and length(p_horario ->> 'lugar') <= 120, true);
end
$$;

/** Una dirección que se puede abrir. Solo `https`: lo demás viaja a la vista. */
create function public.fn_es_direccion_web(p_direccion text)
returns boolean
language sql
immutable
set search_path = public, pg_temp
as $$
  select length(p_direccion) <= 500 and p_direccion ~* '^https://[^[:space:]]+$';
$$;

/** Los pasajes de un sermón, como se leen: `["Mateo 18:21-35"]`. */
create function public.fn_pasajes_bien_escritos(p_pasajes jsonb)
returns boolean
language plpgsql
immutable
set search_path = public, pg_temp
as $$
begin
  if jsonb_typeof(p_pasajes) <> 'array' or jsonb_array_length(p_pasajes) > 20 then
    return false;
  end if;
  return not exists (
    select 1 from jsonb_array_elements(p_pasajes) uno
     where jsonb_typeof(uno) <> 'string' or length(trim(uno #>> '{}')) not between 1 and 120);
end
$$;

alter table public.churches
  -- Los códigos que ha dejado. Los ve quien ya ve la iglesia, y no son un secreto.
  add column retired_slugs text[] not null default '{}',
  add constraint churches_textos_caben check (
    length(name) <= 80 and length(description) <= 500 and length(city) <= 80
    and length(address) <= 200 and length(contact_email) <= 254 and length(timezone) <= 60
  ) not valid,
  add constraint churches_pais_valido check (country_code ~ '^[A-Z]{2}$') not valid,
  add constraint churches_correo_valido
    check (contact_email ~ '^[^[:space:]@]+@[^[:space:]@]+$') not valid,
  add constraint churches_web_valida check (public.fn_es_direccion_web(website_url)) not valid;

comment on column public.churches.retired_slugs is
  'Los diez últimos códigos que dejó de usar. Ninguna otra iglesia los puede coger.';

alter table public.church_groups
  add constraint church_groups_textos_caben
    check (length(name) <= 80 and length(description) <= 500) not valid,
  add constraint church_groups_horario_valido
    check (public.fn_horario_bien_escrito(meeting_schedule)) not valid;

comment on column public.church_groups.meeting_schedule is
  'Cuándo se reúne: {"dias": [2, 4], "hora": "19:30", "lugar": "…"}. Días de 1, lunes, a 7. '
  'La hora es la de allí. La hora y el lugar pueden ser nulos, y los días ninguno.';

create index church_groups_leader_idx on public.church_groups (leader_user_id);

alter table public.church_events
  -- Lo comparten los que se crearon de una vez con «cada semana». Nulo en los sueltos.
  add column series_id uuid,
  add constraint church_events_textos_caben check (
    length(title) <= 120 and length(description) <= 2000 and length(location) <= 200
  ) not valid,
  add constraint church_events_aforo_cabe check (capacity <= 100000) not valid;

create index church_events_series_idx
  on public.church_events (series_id, starts_at) where series_id is not null;
create index church_events_group_idx on public.church_events (group_id) where group_id is not null;

-- Los personales no se tocan.
alter table public.sermons
  add constraint sermons_de_iglesia_validos check (
    church_id is null
    or (length(trim(title)) >= 1 and length(title) <= 200
        and length(speaker_name) <= 80 and length(public_summary) <= 5000
        and public.fn_pasajes_bien_escritos(bible_references)
        and public.fn_es_direccion_web(video_url) and public.fn_es_direccion_web(audio_path))
  ) not valid;

-- ── Quién es quién ───────────────────────────────────────────────────────

-- La de la 0012, y además que la iglesia esté en marcha: suspenderla desde el panel tiene que
-- valer también para quien la lidera.
create or replace function public.fn_lidera_iglesia(p_church_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.church_memberships m
      join public.churches i on i.id = m.church_id and i.status = 'active'
    where m.church_id = p_church_id
      and m.user_id = (select auth.uid())
      and m.membership_status = 'active'
      and m.role in ('leader', 'pastor', 'administrator')
  );
$$;

create function public.fn_administra_iglesia(p_church_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.church_memberships m
      join public.churches i on i.id = m.church_id and i.status = 'active'
    where m.church_id = p_church_id
      and m.user_id = (select auth.uid())
      and m.membership_status = 'active'
      and m.role in ('pastor', 'administrator')
  );
$$;

comment on function public.fn_administra_iglesia(uuid) is
  'Permite cambiar los datos de la iglesia, dar encargos y sacar a alguien. '
  'NUNCA leer contenido espiritual privado de un miembro.';

revoke all on function public.fn_administra_iglesia(uuid) from public, anon;
grant execute on function public.fn_administra_iglesia(uuid) to authenticated;

-- La de la 0026, y además que la iglesia esté en marcha y el grupo no se haya cerrado.
create or replace function public.fn_lidera_grupo(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.church_groups g
      join public.churches i on i.id = g.church_id and i.status = 'active'
     where g.id = p_group_id
       and g.status <> 'closed'
       and public.fn_es_miembro_activo(g.church_id)
       and (
         g.leader_user_id = (select auth.uid())
         or public.fn_lidera_iglesia(g.church_id)
         or exists (
           select 1 from public.group_memberships m
            where m.group_id = g.id and m.user_id = (select auth.uid())
              and m.status = 'active' and m.role = 'leader'
         )
       )
  );
$$;

-- La de la 0027, y por un grupo solo si sigue abierto (decisión 6).
create or replace function public.fn_llega_por(
  p_via text,
  p_via_id uuid,
  p_de uuid,
  p_para uuid
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p_de <> p_para
     and (select auth.uid()) in (p_de, p_para)
     and public.fn_puede_compartir(p_de)
     and case
       when p_via in ('church', 'pastor') then
         exists (
           select 1 from public.church_memberships
            where church_id = p_via_id and user_id = p_de and membership_status = 'active')
         and exists (
           select 1 from public.church_memberships
            where church_id = p_via_id and user_id = p_para and membership_status = 'active'
              and (p_via = 'church' or role = 'pastor'))
       when p_via = 'group' then
         exists (select 1 from public.church_groups where id = p_via_id and status <> 'closed')
         and exists (
           select 1 from public.group_memberships
            where group_id = p_via_id and user_id = p_de and status = 'active')
         and exists (
           select 1 from public.group_memberships
            where group_id = p_via_id and user_id = p_para and status = 'active')
       when p_via = 'mentor' then
         exists (
           select 1 from public.mentor_relationships
            where id = p_via_id and status = 'active'
              and mentee_user_id = p_de and mentor_user_id = p_para)
       else false
     end;
$$;

/** Quien dirige la iglesia, todos. Quien lleva un grupo, los de su grupo. */
create function public.fn_organiza_evento(p_evento uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.church_events e
     where e.id = p_evento and e.deleted_at is null
       and (public.fn_lidera_iglesia(e.church_id) or public.fn_lidera_grupo(e.group_id))
  );
$$;

/** Sin permiso no se sigue. A quien no es de esa iglesia no se le dice ni que existe. */
create function public.fn_exigir(p_iglesia uuid, p_le_toca boolean)
returns void
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.fn_es_miembro_activo(p_iglesia) then
    raise exception using errcode = 'PT404', message = 'eso no está';
  end if;
  if p_le_toca is not true then
    raise insufficient_privilege using message = 'eso lo decide otra persona de la iglesia';
  end if;
end
$$;

/** Lo que va a leer toda una iglesia no lo escribe quien tiene suspendido compartir (0027). */
create function public.fn_exigir_poder_publicar(p_quien uuid)
returns void
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.fn_puede_compartir(p_quien) then
    raise exception using errcode = 'PT403', message = 'compartir está suspendido';
  end if;
end
$$;

/** Sin espacios alrededor, y nulo si no queda nada. */
create function public.fn_texto(p_texto text)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select nullif(btrim(p_texto, E' \t\r\n'), '');
$$;

revoke all on function public.fn_organiza_evento(uuid) from public, anon, authenticated;
revoke all on function public.fn_exigir(uuid, boolean) from public, anon, authenticated;
revoke all on function public.fn_exigir_poder_publicar(uuid) from public, anon, authenticated;
revoke all on function public.fn_texto(text) from public, anon, authenticated;

-- ── La puerta de las tablas se cierra (decisión 1) ───────────────────────

drop policy churches_actualizacion_por_liderazgo on public.churches;
drop policy church_groups_gestion on public.church_groups;
drop policy church_groups_actualizacion on public.church_groups;
drop policy church_events_gestion on public.church_events;
drop policy church_events_actualizacion on public.church_events;
revoke update on public.churches from authenticated;
revoke insert, update on public.church_groups, public.church_events from authenticated;

drop policy sermons_insercion on public.sermons;
drop policy sermons_actualizacion on public.sermons;
create policy sermons_insercion_propia on public.sermons
  for insert with check (owner_user_id = (select auth.uid()));
create policy sermons_actualizacion_propia on public.sermons
  for update using (owner_user_id = (select auth.uid()))
  with check (owner_user_id = (select auth.uid()));

-- La lista de un evento, con `quien_viene`; la asistencia, con `marcar_asistencia` (decisión 7).
drop policy event_registrations_lectura on public.event_registrations;
drop policy event_registrations_actualizacion on public.event_registrations;
create policy event_registrations_lectura_propia on public.event_registrations
  for select using (user_id = (select auth.uid()));
create policy event_registrations_actualizacion_propia on public.event_registrations
  for update using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Decisión 2.
drop policy churches_lectura on public.churches;
create policy churches_lectura on public.churches
  for select using (
    status = 'active'
    and exists (
      select 1 from public.church_memberships m
       where m.church_id = churches.id and m.user_id = (select auth.uid())
         and m.membership_status <> 'left'
    )
  );

-- La de la 0026, y a las demás personas ya solo se les contesta. Sacar a alguien que está
-- dentro es `sacar_de_la_iglesia`, y a quien se sacó o no se aceptó no se le mete sin que
-- vuelva a pedirlo.
create or replace function public.fn_proteger_membresia()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  -- El panel de Supabase, los procesos del servidor y las funciones de esta migración no pasan
  -- por aquí.
  if current_user <> 'authenticated' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.role := 'member';
    new.membership_status := 'pending';
    new.joined_at := null;
    new.invited_by := null;
    return new;
  end if;

  if (new.church_id, new.user_id, new.role, new.joined_at, new.invited_by)
     is distinct from (old.church_id, old.user_id, old.role, old.joined_at, old.invited_by) then
    raise insufficient_privilege using message = 'eso no se cambia desde la aplicación';
  end if;

  if new.user_id = (select auth.uid()) then
    if old.membership_status = 'active' and new.membership_status = 'pending' then
      -- Pedirlo otra vez no saca a quien ya está dentro.
      new.membership_status := 'active';
    elsif new.membership_status is distinct from old.membership_status
          and new.membership_status not in ('left', 'pending') then
      raise insufficient_privilege using message = 'nadie se acepta a sí mismo';
    end if;
  elsif old.membership_status <> 'pending'
        or new.membership_status not in ('active', 'inactive')
        or new.display_name is distinct from old.display_name then
    raise insufficient_privilege using message = 'eso lo decide la otra persona';
  end if;

  if new.membership_status = 'active' and old.membership_status <> 'active' then
    new.joined_at := now();
  elsif new.membership_status in ('left', 'inactive') then
    -- Quien vuelva lo hará como cualquiera, no con el rol que tuvo. El nombre lo puso para
    -- estar allí: tampoco se queda si no se le aceptó.
    new.role := 'member';
    new.display_name := null;
  end if;
  return new;
end
$$;

-- ── Que no se quede sin nadie (decisión 4) ───────────────────────────────

/** Ha pedido eliminar su cuenta. No se le pasa nada, y nadie se entera de por qué. */
create function public.fn_se_va_a_ir(p_quien uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.account_deletion_requests
     where user_id = p_quien and status = 'pendiente');
$$;

create function public.fn_pasar_la_administracion(p_iglesia uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_nueva uuid;
begin
  -- El turno de esta iglesia (decisión 5). Si se ha cerrado o borrado, no hay nada que pasar.
  perform 1 from public.churches
   where id = p_iglesia and status <> 'closed' for no key update;
  if not found then
    return;
  end if;

  loop
    if exists (
      select 1 from public.church_memberships m
       where m.church_id = p_iglesia and m.membership_status = 'active'
         and m.role = 'administrator' and not public.fn_se_va_a_ir(m.user_id)
    ) then
      return;
    end if;

    select m.id into v_nueva from public.church_memberships m
     where m.church_id = p_iglesia and m.membership_status = 'active'
       and m.role in ('pastor', 'leader') and not public.fn_se_va_a_ir(m.user_id)
     order by m.role = 'pastor' desc, m.joined_at nulls last, m.created_at, m.id
     limit 1 for update of m;
    if found then
      update public.church_memberships set role = 'administrator' where id = v_nueva;
      return;
    end if;

    -- Nadie. O la elegida se iba también en ese momento: entonces se mira otra vez.
    exit when not exists (
      select 1 from public.church_memberships m
       where m.church_id = p_iglesia and m.membership_status = 'active'
         and m.role in ('pastor', 'leader') and not public.fn_se_va_a_ir(m.user_id));
  end loop;
end
$$;

/** Al irse o al sacarla: ya no lleva ningún grupo y, si administraba, lo pasa. */
create function public.fn_al_dejar_sus_encargos()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'UPDATE' then
    if new.membership_status = 'active' then
      return null;
    end if;
  end if;
  -- Si no, al volver como cualquiera seguiría llevándolo.
  update public.church_groups set leader_user_id = null
   where church_id = old.church_id and leader_user_id = old.user_id;
  if old.role = 'administrator' then
    perform public.fn_pasar_la_administracion(old.church_id);
  end if;
  return null;
end
$$;

create trigger church_memberships_encargos
  after update or delete on public.church_memberships
  for each row when (old.membership_status = 'active')
  execute function public.fn_al_dejar_sus_encargos();

create function public.fn_al_dejar_de_llevar_el_grupo()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'UPDATE' then
    if new.status = 'active' then
      return null;
    end if;
  end if;
  update public.church_groups set leader_user_id = null
   where id = old.group_id and leader_user_id = old.user_id;
  return null;
end
$$;

create trigger group_memberships_encargo
  after update or delete on public.group_memberships
  for each row when (old.status = 'active')
  execute function public.fn_al_dejar_de_llevar_el_grupo();

-- Un disparador propio, y no otra versión de `fn_al_pedir_la_eliminacion`.
create function public.fn_al_pedir_la_eliminacion_pasar_iglesias()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_iglesia uuid;
begin
  for v_iglesia in
    select church_id from public.church_memberships
     where user_id = new.user_id and membership_status = 'active' and role = 'administrator'
     order by church_id
  loop
    perform public.fn_pasar_la_administracion(v_iglesia);
  end loop;
  return null;
end
$$;

create trigger account_deletion_requests_iglesias
  after insert on public.account_deletion_requests
  for each row execute function public.fn_al_pedir_la_eliminacion_pasar_iglesias();

revoke all on function public.fn_se_va_a_ir(uuid) from public, anon, authenticated;
revoke all on function public.fn_pasar_la_administracion(uuid) from public, anon, authenticated;
revoke all on function public.fn_al_dejar_sus_encargos() from public, anon, authenticated;
revoke all on function public.fn_al_dejar_de_llevar_el_grupo() from public, anon, authenticated;
revoke all on function public.fn_al_pedir_la_eliminacion_pasar_iglesias()
  from public, anon, authenticated;

-- ── El código ────────────────────────────────────────────────────────────

/** Como se guarda. Uno que no tiene la forma no sirve. */
create function public.fn_codigo_de_iglesia(p_codigo text)
returns text
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare
  v_codigo text := lower(public.fn_texto(p_codigo));
begin
  -- La misma forma que exige la tabla.
  if v_codigo is null or v_codigo !~ '^[a-z0-9][a-z0-9-]{1,60}$' then
    raise exception using errcode = '22023', message = 'ese código no vale';
  end if;
  return v_codigo;
end
$$;

/** ¿Lo tiene otra iglesia, o lo tuvo? Las cerradas también cuentan. */
create function public.fn_codigo_cogido(p_codigo text, p_salvo uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.churches
     where (slug = p_codigo or p_codigo = any (retired_slugs)) and id is distinct from p_salvo);
$$;

/** Uno parecido que esté libre. */
create function public.fn_codigo_libre(p_codigo text)
returns text
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_base text := rtrim(left(p_codigo, 54), '-');
  v_codigo text;
begin
  for v_n in 2..30 loop
    v_codigo := v_base || '-' || v_n;
    if not public.fn_codigo_cogido(v_codigo, null) then
      return v_codigo;
    end if;
  end loop;
  return v_base || '-' || left(replace(gen_random_uuid()::text, '-', ''), 6);
end
$$;

revoke all on function public.fn_codigo_de_iglesia(text) from public, anon, authenticated;
revoke all on function public.fn_codigo_cogido(text, uuid) from public, anon, authenticated;
revoke all on function public.fn_codigo_libre(text) from public, anon, authenticated;

/** Lo único que se ve de una iglesia sin estar en ella, y hay que traer su código. */
create function public.iglesia_por_codigo(p_codigo text)
returns table (
  id uuid,
  name text,
  slug text,
  description text,
  city text,
  country_code text
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform public.fn_quien_llama();
  return query
    select i.id, i.name, i.slug, i.description, i.city, i.country_code::text
      from public.churches i
     where i.slug = lower(public.fn_texto(p_codigo)) and i.status = 'active';
end
$$;

-- ── La iglesia ───────────────────────────────────────────────────────────

/** Con la que no conozca el servidor se sigue: que falte no puede impedir crear la iglesia. */
create function public.fn_zona_horaria(p_zona text, p_si_no text)
returns text
language plpgsql
stable
set search_path = public, pg_temp
as $$
begin
  if public.fn_texto(p_zona) is null then
    return p_si_no;
  end if;
  perform now() at time zone public.fn_texto(p_zona);
  return public.fn_texto(p_zona);
exception
  when invalid_parameter_value then return p_si_no;
end
$$;

revoke all on function public.fn_zona_horaria(text, text) from public, anon, authenticated;

/**
 * Quien la crea queda dentro, administrándola.
 *
 * Si el código está cogido no crea nada: `id` viene vacío y `suggestion` trae uno libre.
 */
create function public.crear_iglesia(
  p_nombre text,
  p_ciudad text,
  p_pais text,
  p_descripcion text,
  p_zona text,
  p_codigo text,
  p_mi_nombre text
)
returns table (id uuid, slug text, suggestion text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_yo uuid := public.fn_quien_llama();
  v_codigo text := public.fn_codigo_de_iglesia(p_codigo);
  v_nueva uuid;
begin
  -- De una en una por persona: contando a la vez, dos no se verían.
  perform pg_advisory_xact_lock(hashtextextended('churches:' || v_yo::text, 0));

  -- La que ya entró no se crea otra vez porque se perdiera la respuesta.
  return query
    select i.id, i.slug, null::text from public.churches i
      join public.church_memberships m on m.church_id = i.id
     where i.slug = v_codigo and i.name = public.fn_texto(p_nombre) and i.status = 'active'
       and i.created_at > now() - interval '1 day'
       and m.user_id = v_yo and m.membership_status = 'active' and m.role = 'administrator';
  if found then
    return;
  end if;

  perform public.fn_exigir_poder_publicar(v_yo);
  if public.fn_texto(p_nombre) is null or public.fn_texto(p_mi_nombre) is null then
    raise exception using errcode = '22023', message = 'falta un nombre';
  end if;
  if (select count(*) >= 3 from public.church_memberships m
        join public.churches i on i.id = m.church_id and i.status <> 'closed'
       where m.user_id = v_yo and m.membership_status = 'active' and m.role = 'administrator') then
    raise exception using errcode = 'PT422', message = 'ya administras tres iglesias';
  end if;
  -- También las que ya se hayan cerrado: si no, crear y cerrar sin parar ocuparía los códigos.
  if (select count(*) >= 3 from public.audit_events
       where user_id = v_yo and event_type = 'church_created'
         and created_at > now() - interval '1 day') then
    raise exception using errcode = 'PT429', message = 'ya has creado tres hoy';
  end if;

  if not public.fn_codigo_cogido(v_codigo, null) then
    -- Otra persona puede cogerlo justo ahora: entonces manda la restricción de la tabla.
    insert into public.churches (name, slug, description, city, country_code, timezone)
      values (public.fn_texto(p_nombre), v_codigo, public.fn_texto(p_descripcion),
              public.fn_texto(p_ciudad), upper(public.fn_texto(p_pais)),
              public.fn_zona_horaria(p_zona, 'UTC'))
      on conflict (slug) do nothing
      returning churches.id into v_nueva;
  end if;
  if v_nueva is null then
    return query select null::uuid, null::text, public.fn_codigo_libre(v_codigo);
    return;
  end if;

  insert into public.church_memberships
      (church_id, user_id, role, membership_status, joined_at, display_name)
    values (v_nueva, v_yo, 'administrator', 'active', now(), public.fn_texto(p_mi_nombre));
  insert into public.audit_events (user_id, event_type, metadata)
    values (v_yo, 'church_created', jsonb_build_object('church_id', v_nueva));
  return query select v_nueva, v_codigo, null::text;
end
$$;

/** Se mandan todos los datos, también los que no cambian: lo que venga vacío se queda vacío. */
create function public.cambiar_iglesia(
  p_iglesia uuid,
  p_nombre text,
  p_ciudad text,
  p_pais text,
  p_descripcion text,
  p_zona text,
  p_direccion text,
  p_correo text,
  p_web text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
begin
  perform public.fn_exigir(p_iglesia, public.fn_administra_iglesia(p_iglesia));
  perform public.fn_exigir_poder_publicar(v_yo);
  update public.churches
     set name = public.fn_texto(p_nombre),
         city = public.fn_texto(p_ciudad),
         country_code = upper(public.fn_texto(p_pais)),
         description = public.fn_texto(p_descripcion),
         timezone = public.fn_zona_horaria(p_zona, timezone),
         address = public.fn_texto(p_direccion),
         contact_email = public.fn_texto(p_correo),
         website_url = public.fn_texto(p_web)
   where id = p_iglesia;
end
$$;

/**
 * El viejo deja de valer en este momento. Si el nuevo está cogido no cambia nada: `slug` viene
 * vacío y `suggestion` trae uno libre.
 */
create function public.cambiar_codigo(p_iglesia uuid, p_codigo text)
returns table (slug text, suggestion text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_yo uuid := public.fn_quien_llama();
  v_codigo text := public.fn_codigo_de_iglesia(p_codigo);
  v_iglesia public.churches;
  v_dejados text[];
begin
  select * into v_iglesia from public.churches where id = p_iglesia for update;
  perform public.fn_exigir(p_iglesia, public.fn_administra_iglesia(p_iglesia));
  perform public.fn_exigir_poder_publicar(v_yo);

  if v_iglesia.slug <> v_codigo then
    if public.fn_codigo_cogido(v_codigo, p_iglesia) then
      return query select null::text, public.fn_codigo_libre(v_codigo);
      return;
    end if;
    v_dejados := array_append(array_remove(v_iglesia.retired_slugs, v_codigo), v_iglesia.slug);
    begin
      update public.churches
         set slug = v_codigo,
             retired_slugs = v_dejados[greatest(1, cardinality(v_dejados) - 9):]
       where id = p_iglesia;
    exception
      when unique_violation then
        return query select null::text, public.fn_codigo_libre(v_codigo);
        return;
    end;
  end if;
  return query select v_codigo, null::text;
end
$$;

/** No tiene vuelta atrás (decisión 6). */
create function public.cerrar_iglesia(p_iglesia uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
begin
  if exists (select 1 from public.churches where id = p_iglesia and status = 'closed') then
    return;
  end if;
  perform 1 from public.church_memberships where church_id = p_iglesia order by id for update;
  perform 1 from public.churches where id = p_iglesia for no key update;
  perform public.fn_exigir(p_iglesia, exists (
    select 1 from public.church_memberships
     where church_id = p_iglesia and user_id = v_yo and membership_status = 'active'
       and role = 'administrator'));

  -- Lo primero: con ella cerrada, al irse quien administra no se pasa a nadie.
  update public.churches set status = 'closed' where id = p_iglesia;
  update public.church_events set status = 'cancelled'
   where church_id = p_iglesia and status = 'scheduled' and coalesce(ends_at, starts_at) > now();
  -- Antes que los grupos, como al salir de uno: así nadie se queda esperando a quien le espera.
  perform 1 from public.group_memberships
   where group_id in (select id from public.church_groups where church_id = p_iglesia)
   order by id for update;
  update public.church_memberships
     set membership_status = 'left', role = 'member', display_name = null
   where church_id = p_iglesia and membership_status <> 'left';
  update public.church_groups set status = 'closed'
   where church_id = p_iglesia and status <> 'closed';
end
$$;

-- ── Las personas ─────────────────────────────────────────────────────────

/**
 * El encargo de quien llama en la iglesia de esa membresía, con el turno de la iglesia cogido.
 *
 * Primero esa fila y después la iglesia, siempre en ese orden (decisión 5). Lo que se mira
 * después ya cuenta con lo que haya hecho quien iba delante.
 */
create function public.fn_mi_encargo_con_turno(p_membresia uuid)
returns public.church_role
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_iglesia uuid;
  v_mio public.church_role;
begin
  select church_id into v_iglesia from public.church_memberships
   where id = p_membresia for update;
  perform 1 from public.churches where id = v_iglesia for no key update;
  select m.role into v_mio from public.church_memberships m
    join public.churches i on i.id = m.church_id and i.status = 'active'
   where m.church_id = v_iglesia and m.user_id = auth.uid() and m.membership_status = 'active';
  if v_mio is null then
    raise exception using errcode = 'PT404', message = 'esa persona no está';
  end if;
  return v_mio;
end
$$;

revoke all on function public.fn_mi_encargo_con_turno(uuid) from public, anon, authenticated;

/** `member` es quitárselo. Dejar el propio puede cualquiera, salvo que no quede quien administre. */
create function public.dar_encargo(p_membresia uuid, p_rol public.church_role)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
  v_mio public.church_role := public.fn_mi_encargo_con_turno(p_membresia);
  v_de public.church_memberships;
begin
  select * into v_de from public.church_memberships where id = p_membresia;
  if v_de.membership_status <> 'active' then
    raise exception using errcode = 'PT404', message = 'esa persona ya no está';
  end if;
  if p_rol is null or p_rol = 'visitor' then
    raise exception using errcode = '22023', message = 'ese encargo no se da';
  end if;
  perform public.fn_exigir(v_de.church_id,
    v_mio = 'administrator'
    or (v_mio = 'pastor' and p_rol in ('member', 'mentor', 'leader')
        and (v_de.user_id = v_yo or v_de.role in ('visitor', 'member', 'mentor', 'leader')))
    or (v_de.user_id = v_yo and p_rol = 'member'));

  if v_de.role = 'administrator' and p_rol <> 'administrator' and not exists (
    select 1 from public.church_memberships
     where church_id = v_de.church_id and membership_status = 'active'
       and role = 'administrator' and id <> v_de.id
  ) then
    raise exception using errcode = 'PT409', message = 'antes hay que nombrar a otra persona';
  end if;
  update public.church_memberships set role = p_rol where id = v_de.id and role <> p_rol;
end
$$;

/** A quien ya no estaba no se le hace nada: vale repetirlo. Podrá volver a pedir entrar. */
create function public.sacar_de_la_iglesia(p_membresia uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
  v_mio public.church_role := public.fn_mi_encargo_con_turno(p_membresia);
  v_de public.church_memberships;
begin
  select * into v_de from public.church_memberships where id = p_membresia;
  -- Irse uno mismo es otra cosa, y no necesita esto.
  perform public.fn_exigir(v_de.church_id, v_de.user_id <> v_yo and (
    (v_mio = 'administrator' and v_de.role <> 'administrator')
    or (v_mio = 'pastor' and v_de.role not in ('administrator', 'pastor'))));
  -- El nombre lo puso para estar allí. Los encargos, los grupos y lo compartido se los llevan
  -- los disparadores, como al salir.
  update public.church_memberships
     set membership_status = 'inactive', role = 'member', display_name = null
   where id = v_de.id and membership_status = 'active';
end
$$;

-- ── Los grupos ───────────────────────────────────────────────────────────

/** El grupo, si es de la iglesia de quien llama y sigue abierto. */
create function public.fn_grupo_abierto(p_grupo uuid)
returns public.church_groups
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_grupo public.church_groups;
begin
  select * into v_grupo from public.church_groups where id = p_grupo for no key update;
  perform public.fn_exigir(v_grupo.church_id, true);
  if v_grupo.status = 'closed' then
    raise exception using errcode = 'PT410', message = 'ese grupo se cerró';
  end if;
  return v_grupo;
end
$$;

revoke all on function public.fn_grupo_abierto(uuid) from public, anon, authenticated;

/** Tiene que estar en la iglesia. Entra en el grupo si no estaba, y quien lo llevaba se queda. */
create function public.poner_quien_lo_lleva(p_grupo uuid, p_persona uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_iglesia uuid;
begin
  perform public.fn_quien_llama();
  select church_id into v_iglesia from public.church_groups where id = p_grupo;
  perform public.fn_exigir(v_iglesia, public.fn_lidera_iglesia(v_iglesia));
  if p_persona is not null then
    -- Hasta terminar: quien se va en ese momento no se queda llevándolo.
    perform 1 from public.church_memberships
     where church_id = v_iglesia and user_id = p_persona and membership_status = 'active'
       for share;
    if not found then
      raise exception using errcode = 'PT404', message = 'esa persona ya no está';
    end if;
  end if;
  perform 1 from public.group_memberships
   where group_id = p_grupo and (role = 'leader' or user_id = p_persona) order by id for update;
  perform public.fn_grupo_abierto(p_grupo);

  update public.group_memberships set role = 'member'
   where group_id = p_grupo and role = 'leader' and user_id is distinct from p_persona;
  if p_persona is not null then
    insert into public.group_memberships as g (group_id, user_id, role, status, joined_at)
      values (p_grupo, p_persona, 'leader', 'active', now())
      on conflict (group_id, user_id) do update
        set role = 'leader', status = 'active',
            joined_at = case when g.status = 'active' then g.joined_at else excluded.joined_at end;
  end if;
  update public.church_groups set leader_user_id = p_persona where id = p_grupo;
end
$$;

/** El identificador lo pone el teléfono: si se corta la red, repetirlo es el mismo grupo. */
create function public.crear_grupo(
  p_id uuid,
  p_iglesia uuid,
  p_nombre text,
  p_tipo text,
  p_descripcion text,
  p_horario jsonb,
  p_quien uuid
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
begin
  perform public.fn_exigir(p_iglesia, public.fn_lidera_iglesia(p_iglesia));
  if exists (select 1 from public.church_groups where id = p_id and church_id = p_iglesia) then
    return;
  end if;
  perform public.fn_exigir_poder_publicar(v_yo);
  insert into public.church_groups (id, church_id, name, group_type, description, meeting_schedule)
    values (p_id, p_iglesia, public.fn_texto(p_nombre), p_tipo, public.fn_texto(p_descripcion),
            nullif(p_horario, 'null'::jsonb));
  if p_quien is not null then
    perform public.poner_quien_lo_lleva(p_id, p_quien);
  end if;
end
$$;

/** Quien lleva el grupo cambia la descripción y el horario. El nombre y el tipo, quien lidera. */
create function public.cambiar_grupo(
  p_grupo uuid,
  p_nombre text,
  p_tipo text,
  p_descripcion text,
  p_horario jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
  v_grupo public.church_groups := public.fn_grupo_abierto(p_grupo);
begin
  perform public.fn_exigir(v_grupo.church_id,
    public.fn_lidera_iglesia(v_grupo.church_id)
    or (public.fn_lidera_grupo(p_grupo)
        and (public.fn_texto(p_nombre), p_tipo) = (v_grupo.name, v_grupo.group_type::text)));
  perform public.fn_exigir_poder_publicar(v_yo);
  update public.church_groups
     set name = public.fn_texto(p_nombre), group_type = p_tipo,
         description = public.fn_texto(p_descripcion),
         meeting_schedule = nullif(p_horario, 'null'::jsonb)
   where id = p_grupo;
end
$$;

/** Se retira lo que se compartió en él y se cancela lo que tuviera por delante (decisión 6). */
create function public.cerrar_grupo(p_grupo uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_grupo public.church_groups;
begin
  perform public.fn_quien_llama();
  perform 1 from public.group_memberships where group_id = p_grupo order by id for update;
  select * into v_grupo from public.church_groups where id = p_grupo for no key update;
  perform public.fn_exigir(v_grupo.church_id, public.fn_lidera_iglesia(v_grupo.church_id));
  if v_grupo.status = 'closed' then
    return;
  end if;
  update public.church_groups set status = 'closed', leader_user_id = null where id = p_grupo;
  update public.church_events set status = 'cancelled'
   where group_id = p_grupo and status = 'scheduled' and coalesce(ends_at, starts_at) > now();
  update public.prayer_shares set revoked_at = now()
   where shared_via = 'group' and shared_via_id = p_grupo and revoked_at is null;
  -- Quien estaba esperando a que le aceptaran ya no espera nada.
  update public.group_memberships
     set role = 'member', status = case when status = 'pending' then 'left' else status end
   where group_id = p_grupo and (role = 'leader' or status = 'pending');
end
$$;

/** A quien ya no estaba no se le hace nada. A quien lo lleva solo lo saca quien lidera la iglesia. */
create function public.sacar_del_grupo(p_membresia uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
  v_de public.group_memberships;
  v_iglesia uuid;
begin
  select * into v_de from public.group_memberships where id = p_membresia for update;
  select church_id into v_iglesia from public.church_groups where id = v_de.group_id;
  perform public.fn_exigir(v_iglesia, v_de.user_id <> v_yo and (
    public.fn_lidera_iglesia(v_iglesia)
    or (public.fn_lidera_grupo(v_de.group_id) and v_de.role <> 'leader')));
  update public.group_memberships set status = 'left', role = 'member'
   where id = p_membresia and status <> 'left';
end
$$;

-- ── Los eventos ──────────────────────────────────────────────────────────

/** Ni de hace años ni para dentro de muchos: es un dedo que se ha ido. */
create function public.fn_exigir_fechas(p_empieza timestamptz, p_termina timestamptz)
returns void
language plpgsql
stable
set search_path = public, pg_temp
as $$
begin
  if p_empieza is null
     or p_empieza not between now() - interval '1 year' and now() + interval '3 years'
     or p_termina > p_empieza + interval '1 year' then
    raise exception using errcode = '22023', message = 'esas fechas no valen';
  end if;
end
$$;

revoke all on function public.fn_exigir_fechas(timestamptz, timestamptz)
  from public, anon, authenticated;

/** `p_semanas`: cuántas veces, contando la primera. A la misma hora de la iglesia (decisión 8). */
create function public.crear_evento(
  p_id uuid,
  p_iglesia uuid,
  p_grupo uuid,
  p_titulo text,
  p_descripcion text,
  p_lugar text,
  p_empieza timestamptz,
  p_termina timestamptz,
  p_plazas integer,
  p_con_inscripcion boolean,
  p_semanas integer default 1
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
  v_zona text;
begin
  if p_grupo is null then
    perform public.fn_exigir(p_iglesia, public.fn_lidera_iglesia(p_iglesia));
  else
    if (public.fn_grupo_abierto(p_grupo)).church_id is distinct from p_iglesia then
      raise exception using errcode = 'PT404', message = 'ese grupo no está';
    end if;
    perform public.fn_exigir(p_iglesia, public.fn_lidera_grupo(p_grupo));
  end if;
  -- El que ya entró no se crea otra vez porque se perdiera la respuesta.
  if exists (select 1 from public.church_events where id = p_id and church_id = p_iglesia) then
    return;
  end if;
  perform public.fn_exigir_poder_publicar(v_yo);
  perform public.fn_exigir_fechas(p_empieza, p_termina);
  if p_semanas is null or p_semanas not between 1 and 26 then
    raise exception using errcode = '22023', message = 'como mucho, medio año';
  end if;

  select timezone into v_zona from public.churches where id = p_iglesia and status = 'active';
  if v_zona is null then
    raise exception using errcode = 'PT404', message = 'esa iglesia no está';
  end if;
  insert into public.church_events
      (id, church_id, group_id, series_id, title, description, location, starts_at, ends_at,
       capacity, registration_required)
    select case when semana = 0 then p_id else gen_random_uuid() end,
           p_iglesia, p_grupo, case when p_semanas > 1 then p_id end,
           public.fn_texto(p_titulo), public.fn_texto(p_descripcion), public.fn_texto(p_lugar),
           (p_empieza at time zone v_zona + make_interval(weeks => semana)) at time zone v_zona,
           (p_termina at time zone v_zona + make_interval(weeks => semana)) at time zone v_zona,
           p_plazas, coalesce(p_con_inscripcion, false)
      from generate_series(0, p_semanas - 1) semana;
end
$$;

/** El evento, bloqueado, si lo organiza quien llama y todavía no se ha cancelado. */
create function public.fn_evento_que_organizo(p_evento uuid)
returns public.church_events
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_evento public.church_events;
begin
  perform public.fn_quien_llama();
  select * into v_evento from public.church_events
   where id = p_evento and deleted_at is null for no key update;
  perform public.fn_exigir(v_evento.church_id, public.fn_organiza_evento(p_evento));
  return v_evento;
end
$$;

revoke all on function public.fn_evento_que_organizo(uuid) from public, anon, authenticated;

/** Se manda todo, como quedará. A los siguientes les llega solo lo que cambia (decisión 9). */
create function public.cambiar_evento(
  p_evento uuid,
  p_y_los_siguientes boolean,
  p_titulo text,
  p_descripcion text,
  p_lugar text,
  p_empieza timestamptz,
  p_termina timestamptz,
  p_plazas integer,
  p_con_inscripcion boolean
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
  v_antes public.church_events := public.fn_evento_que_organizo(p_evento);
  v_titulo text := public.fn_texto(p_titulo);
  v_descripcion text := public.fn_texto(p_descripcion);
  v_lugar text := public.fn_texto(p_lugar);
  v_zona text;
  v_se_mueve interval;
  v_dura interval;
  v_duraba interval;
begin
  perform public.fn_exigir_poder_publicar(v_yo);
  if v_antes.status <> 'scheduled' then
    raise exception using errcode = 'PT410', message = 'ese evento se canceló';
  end if;
  perform public.fn_exigir_fechas(p_empieza, p_termina);

  select timezone into v_zona from public.churches where id = v_antes.church_id;
  -- En la hora de allí: mover del martes al jueves son dos días, haya o no cambio de hora.
  v_se_mueve := p_empieza at time zone v_zona - v_antes.starts_at at time zone v_zona;
  v_dura := p_termina at time zone v_zona - p_empieza at time zone v_zona;
  v_duraba := v_antes.ends_at at time zone v_zona - v_antes.starts_at at time zone v_zona;

  update public.church_events e
     set title = case when v_titulo is distinct from v_antes.title
                      then v_titulo else e.title end,
         description = case when v_descripcion is distinct from v_antes.description
                            then v_descripcion else e.description end,
         location = case when v_lugar is distinct from v_antes.location
                         then v_lugar else e.location end,
         capacity = case when p_plazas is distinct from v_antes.capacity
                         then p_plazas else e.capacity end,
         registration_required =
           case when p_con_inscripcion is distinct from v_antes.registration_required
                then coalesce(p_con_inscripcion, false) else e.registration_required end,
         starts_at = (e.starts_at at time zone v_zona + v_se_mueve) at time zone v_zona,
         ends_at = case when v_dura is distinct from v_duraba
                        then (e.starts_at at time zone v_zona + v_se_mueve + v_dura)
                             at time zone v_zona
                        else (e.ends_at at time zone v_zona + v_se_mueve) at time zone v_zona end
   where e.id = p_evento
      or (p_y_los_siguientes and e.series_id = v_antes.series_id
          and e.church_id = v_antes.church_id and e.starts_at >= v_antes.starts_at
          and e.status = 'scheduled' and e.deleted_at is null);
end
$$;

/** Quien se había apuntado lo sigue viendo, cancelado. Lo que ya pasó no se cancela. */
create function public.cancelar_evento(p_evento uuid, p_y_los_siguientes boolean)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_evento public.church_events := public.fn_evento_que_organizo(p_evento);
begin
  if v_evento.status = 'scheduled' and coalesce(v_evento.ends_at, v_evento.starts_at) <= now() then
    raise exception using errcode = 'PT410', message = 'ese evento ya pasó';
  end if;
  update public.church_events e set status = 'cancelled'
   where e.status = 'scheduled'
     and (e.id = p_evento
          or (p_y_los_siguientes and e.series_id = v_evento.series_id
              and e.church_id = v_evento.church_id and e.starts_at >= v_evento.starts_at
              and e.deleted_at is null));
end
$$;

/** Decisión 7: hasta una semana después. */
create function public.fn_lista_abierta(p_empieza timestamptz, p_termina timestamptz)
returns boolean
language sql
stable
set search_path = public, pg_temp
as $$
  select now() < coalesce(p_termina, p_empieza) + interval '7 days';
$$;

revoke all on function public.fn_lista_abierta(timestamptz, timestamptz)
  from public, anon, authenticated;

/** Quién se ha apuntado y quién ha venido. Pasada una semana, solo quién vino. */
create function public.quien_viene(p_evento uuid)
returns table (user_id uuid, display_name text, attended boolean)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_evento public.church_events := public.fn_evento_que_organizo(p_evento);
begin
  return query
    select r.user_id, m.display_name, r.status = 'attended'
      from public.event_registrations r
      -- Quien ya no está en la iglesia se llevó su nombre, y no sale.
      join public.church_memberships m
        on m.church_id = v_evento.church_id and m.user_id = r.user_id
       and m.membership_status = 'active'
     where r.event_id = p_evento
       and (r.status = 'attended'
            or (r.status = 'registered'
                and public.fn_lista_abierta(v_evento.starts_at, v_evento.ends_at)))
     order by m.display_name nulls last, r.user_id;
end
$$;

/** Solo de quien se apuntó: decir que alguien estuvo sin que lo haya pedido no le toca a nadie. */
create function public.marcar_asistencia(p_evento uuid, p_persona uuid, p_vino boolean)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_evento public.church_events := public.fn_evento_que_organizo(p_evento);
begin
  if v_evento.status <> 'scheduled'
     or not public.fn_lista_abierta(v_evento.starts_at, v_evento.ends_at) then
    raise exception using errcode = 'PT410', message = 'esa lista ya no se cambia';
  end if;
  update public.event_registrations
     set status = case when p_vino then 'attended' else 'registered' end,
         checked_in_at = case when p_vino then coalesce(checked_in_at, now()) end
   where event_id = p_evento and user_id = p_persona and status in ('registered', 'attended');
  if not found then
    raise exception using errcode = 'PT404', message = 'esa persona ya no está apuntada';
  end if;
end
$$;

/** Cuántos, de cada evento que organiza quien llama. Nunca quiénes. */
create function public.cuantos_vienen(p_iglesia uuid)
returns table (event_id uuid, registered integer, attended integer)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform public.fn_quien_llama();
  perform public.fn_exigir(p_iglesia, true);
  return query
    select e.id, count(r.id)::integer, (count(r.id) filter (where r.status = 'attended'))::integer
      from public.church_events e
      left join public.event_registrations r
        on r.event_id = e.id and r.status in ('registered', 'attended')
     where e.church_id = p_iglesia and e.deleted_at is null and public.fn_organiza_evento(e.id)
     group by e.id
     -- De una vez no salen más de mil: si faltan, que sean los antiguos.
     order by e.starts_at desc;
end
$$;

comment on function public.cuantos_vienen(uuid) is
  'Cuánta gente se ha apuntado y cuánta vino. Es lo único que se cuenta de nadie.';

-- ── Los sermones ─────────────────────────────────────────────────────────

/** Crea o cambia. Uno retirado se vuelve a guardar para recuperarlo. */
create function public.guardar_sermon(
  p_id uuid,
  p_iglesia uuid,
  p_titulo text,
  p_quien text,
  p_fecha date,
  p_pasajes text[],
  p_resumen text,
  p_video text,
  p_audio text,
  p_publicado boolean
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
begin
  perform public.fn_exigir(p_iglesia, public.fn_lidera_iglesia(p_iglesia));
  perform public.fn_exigir_poder_publicar(v_yo);
  if public.fn_texto(p_titulo) is null then
    raise exception using errcode = '22023', message = 'falta el título';
  end if;
  insert into public.sermons as s
      (id, church_id, title, speaker_name, sermon_date, bible_references, public_summary,
       video_url, audio_path, publication_status)
    values (p_id, p_iglesia, public.fn_texto(p_titulo), public.fn_texto(p_quien), p_fecha,
            to_jsonb(coalesce(p_pasajes, '{}'::text[])), public.fn_texto(p_resumen),
            public.fn_texto(p_video), public.fn_texto(p_audio),
            case when p_publicado then 'published' else 'draft' end)
    on conflict (id) do update
      set title = excluded.title, speaker_name = excluded.speaker_name,
          sermon_date = excluded.sermon_date, bible_references = excluded.bible_references,
          public_summary = excluded.public_summary, video_url = excluded.video_url,
          audio_path = excluded.audio_path, publication_status = excluded.publication_status
      -- Ni el de otra iglesia ni el que alguien guarda para sí.
      where s.church_id = excluded.church_id and s.deleted_at is null;
  if not found then
    raise exception using errcode = 'PT404', message = 'ese sermón no está';
  end if;
end
$$;

/** Deja de verse. Lo que cada persona escribió sobre él sigue siendo suyo. */
create function public.retirar_sermon(p_sermon uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_iglesia uuid;
begin
  perform public.fn_quien_llama();
  select church_id into v_iglesia from public.sermons where id = p_sermon and deleted_at is null;
  perform public.fn_exigir(v_iglesia, public.fn_lidera_iglesia(v_iglesia));
  update public.sermons set publication_status = 'archived' where id = p_sermon;
end
$$;

-- ── Avisar de lo que publica una iglesia (decisión 10) ───────────────────

alter table public.abuse_reports
  alter column reported_user_id drop not null,
  drop constraint abuse_reports_contenido_valido,
  add constraint abuse_reports_contenido_valido check (content_type in (
    'prayer', 'reading_thought', 'group_reading',
    'church', 'church_group', 'church_event', 'sermon')),
  add constraint abuse_reports_de_quien check (
    (reported_user_id is null)
    = (content_type in ('church', 'church_group', 'church_event', 'sermon')));

comment on column public.abuse_reports.content_type is
  'De qué se avisa: una oración, un pensamiento o el título de una lectura en grupo; o una '
  'iglesia, un grupo, un evento o un sermón, y entonces `shared_via_id` es la iglesia.';
comment on column public.abuse_reports.reported_user_id is
  'De quién es. Vacío si es de una iglesia: responde ella, y se mira en el panel.';

/** De una iglesia puede avisar quien la encuentre. De lo que hay dentro, quien está dentro. */
create function public.avisar_de_la_iglesia(p_clase text, p_id uuid, p_motivo text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
  v_iglesia uuid;
begin
  -- También si ya se cerró, se canceló o se retiró: quitarlo deprisa no puede impedirlo.
  case p_clase
    when 'church' then
      select id into v_iglesia from public.churches where id = p_id;
    when 'church_group' then
      select church_id into v_iglesia from public.church_groups where id = p_id;
    when 'church_event' then
      select church_id into v_iglesia from public.church_events where id = p_id;
    when 'sermon' then
      select church_id into v_iglesia from public.sermons
       where id = p_id and publication_status <> 'draft';
    else
      raise exception using errcode = '22023', message = 'de eso no se avisa aquí';
  end case;
  if v_iglesia is null
     or (p_clase <> 'church' and not public.fn_es_miembro_activo(v_iglesia)) then
    raise exception using errcode = 'PT404', message = 'eso ya no está';
  end if;

  insert into public.abuse_reports
      (reporter_user_id, content_type, prayer_id, shared_via, shared_via_id, reason)
    values (v_yo, p_clase, p_id, 'church', v_iglesia, p_motivo)
    on conflict (reporter_user_id, prayer_id) do update set reason = excluded.reason;
end
$$;

-- ── Quién las puede llamar ───────────────────────────────────────────────

do $$
declare
  v_funcion text;
begin
  foreach v_funcion in array array[
    'iglesia_por_codigo(text)',
    'crear_iglesia(text, text, text, text, text, text, text)',
    'cambiar_iglesia(uuid, text, text, text, text, text, text, text, text)',
    'cambiar_codigo(uuid, text)',
    'cerrar_iglesia(uuid)',
    'dar_encargo(uuid, public.church_role)',
    'sacar_de_la_iglesia(uuid)',
    'crear_grupo(uuid, uuid, text, text, text, jsonb, uuid)',
    'cambiar_grupo(uuid, text, text, text, jsonb)',
    'cerrar_grupo(uuid)',
    'poner_quien_lo_lleva(uuid, uuid)',
    'sacar_del_grupo(uuid)',
    'crear_evento(uuid, uuid, uuid, text, text, text, timestamptz, timestamptz, integer, boolean, integer)',
    'cambiar_evento(uuid, boolean, text, text, text, timestamptz, timestamptz, integer, boolean)',
    'cancelar_evento(uuid, boolean)',
    'quien_viene(uuid)',
    'marcar_asistencia(uuid, uuid, boolean)',
    'cuantos_vienen(uuid)',
    'guardar_sermon(uuid, uuid, text, text, date, text[], text, text, text, boolean)',
    'retirar_sermon(uuid)',
    'avisar_de_la_iglesia(text, uuid, text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', v_funcion);
    execute format('grant execute on function public.%s to authenticated', v_funcion);
  end loop;
end
$$;

-- ───────────────────────────────────────────────────────────
-- 0040_biblioteca_al_dia.sql
-- ───────────────────────────────────────────────────────────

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

-- ───────────────────────────────────────────────────────────
-- 0041_metas.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0041 — Las metas de cada persona.
--
-- «Leer la Biblia cuatro días por semana», «Terminar el plan de Juan»: algo que alguien
-- elige y cuánto quiere hacerlo. Cómo va no está aquí: se cuenta en el teléfono con lo que
-- ya hay en los demás módulos.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Todo cifrado, y ninguna columna suelta**, como en las tres de la 0031. Ni de qué
--    clase es: una columna `clase` contaría qué le cuesta a cada cual, y otra con el día en
--    que se cumplió diría si lo consigue. El servidor solo sabe cuántas filas hay.
--
-- 2. **De qué hábito, plan o predicación es la meta va dentro.** Enlazada a la vista
--    contaría cuáles le importan más.
--
-- 3. **Lo que se apunta a mano va dentro de la meta**, y no en una tabla de marcas: una
--    fila por cada vez, con su `created_at`, sería un registro de cuándo hace cada cosa.
--    Dos teléfonos que apuntan cada uno la suya se juntan en el teléfono, que es donde se
--    pueden leer.
--
-- 4. **Con la clave de los hábitos.** Son de la misma familia. Otra clave no protegería de
--    nada más, y obligaría a repartirla a las cuentas que ya existen.
--
-- Compatible con las versiones anteriores de la aplicación, que no la conocen. Para volver
-- atrás: `drop table public.goals`, que borra las metas de todos.

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,

  -- Qué es, cuánto y cada cuánto, desde cuándo, por qué la quiere y lo apuntado a mano.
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

  constraint goals_payload_no_vacio check (length(encrypted_payload) > 0),
  constraint goals_nonce_no_vacio check (length(nonce) > 0),
  constraint goals_version_positiva check (version >= 1)
);

comment on table public.goals is
  'Las metas que alguien se pone. Cifradas enteras, también de qué clase son, de qué día y '
  'si se cumplieron. Solo las lee su dueño: ni su iglesia ni la empresa.';

create index goals_user_revision_idx on public.goals (user_id, sync_revision);
create index goals_papelera_idx on public.goals (deleted_at) where deleted_at is not null;

create trigger goals_updated_at before update on public.goals
  for each row execute function public.fn_actualizar_updated_at();
create trigger goals_version before update on public.goals
  for each row execute function public.fn_incrementar_version();
create trigger goals_sync_log before insert or update on public.goals
  for each row execute function public.fn_registrar_cambio_sincronizacion();

-- La papelera, como en todas (0022). La purga encuentra la tabla por este último.
create trigger goals_papelera before insert or update on public.goals
  for each row execute function public.fn_fechar_papelera();
create trigger goals_purga after delete on public.goals
  for each row execute function public.fn_anotar_purga();

-- **No hay política para el liderazgo de la iglesia, y no debe añadirse ninguna.**
alter table public.goals enable row level security;
alter table public.goals force row level security;

create policy goals_lectura_propia on public.goals
  for select using (user_id = (select auth.uid()));
create policy goals_insercion_propia on public.goals
  for insert with check (user_id = (select auth.uid()));
create policy goals_actualizacion_propia on public.goals
  for update using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Un teléfono retirado no entra tampoco aquí (0024).
create policy dispositivo_autorizado on public.goals
  as restrictive for all to authenticated
  using ((select public.fn_dispositivo_autorizado()));

-- Sin `delete`: lo que se borra se marca (invariante 6). `anon`, nada.
revoke all on public.goals from anon, authenticated;
grant select, insert, update on public.goals to authenticated;

-- ───────────────────────────────────────────────────────────
-- 0042_iglesia_a_prueba.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0042 — Lo que faltaba por cerrar al organizar la iglesia (Documentos 8 y 12).
--
-- Con la 0039 puesta se intentó, con una cuenta cualquiera, hacer lo que su tabla no permite.
-- Aguantó en los encargos, y se encontró esto otro.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **La dirección, el correo y la web son para quien está dentro.** Quien pedía entrar, y
--    también a quien se le había dicho que no, los leía en la tabla: bastaba con tener el
--    código. En una iglesia que se reúne en una casa, eso es dónde vive alguien. Sin estar
--    dentro se ve lo mismo que da el código: nombre, ciudad y descripción. El resto lo da
--    `ficha_de_iglesia`. Los códigos que se dejaron no los lee nadie.
--
-- 2. **Lo que se pone tiene un tope.** Un líder, o quien le quitara el teléfono, podía llenar
--    la agenda de toda la iglesia con miles de eventos sin nada que lo parara. Los topes son
--    mucho más de lo que pone una iglesia grande en un día. Se cuentan por iglesia y no por
--    persona: así no se saltan nombrando a otra.
--
-- 3. **Lo que ya pasó no se mueve de día.** Llevando a hoy un evento de hace un mes volvía a
--    verse quién se apuntó y no fue, que es lo que la 0039 deja de enseñar a la semana
--    (su decisión 7). Hay un día de margen, para corregir la hora del que acaba de terminar.
--
-- 4. **Un sermón es de un día posible.** Cabía `infinity`, y esa fecha no la sabe leer nadie.
--
-- Código nuevo que devuelven las funciones de la 0039: `PT413`, ya no cabe más.
--
-- Compatible con las versiones anteriores de la aplicación: ninguna publicada lee esas columnas.
-- La nueva, sin esta migración, sigue leyendo la ficha en la tabla.
--
-- Va detrás de la 0039. Reversión: `grant select on public.churches to authenticated` y borrar
-- `ficha_de_iglesia`, `fn_que_quepa`, `fn_lo_pasado_no_se_mueve` con sus disparadores y la
-- restricción `sermons_dia_posible`.

-- ── Lo que se ve de una iglesia (decisión 1) ─────────────────────────────

revoke select on public.churches from authenticated;
grant select (id, name, slug, description, city, country_code, timezone, status, created_at, updated_at)
  on public.churches to authenticated;

/** Todo lo de una iglesia, para quien está en ella. A quien no, ni que existe. */
create function public.ficha_de_iglesia(p_iglesia uuid)
returns table (
  id uuid,
  name text,
  slug text,
  description text,
  city text,
  country_code text,
  timezone text,
  address text,
  contact_email text,
  website_url text
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform public.fn_quien_llama();
  perform public.fn_exigir(p_iglesia, true);
  return query
    select i.id, i.name, i.slug, i.description, i.city, i.country_code::text, i.timezone,
           i.address, i.contact_email, i.website_url
      from public.churches i
     where i.id = p_iglesia and i.status = 'active';
end
$$;

comment on function public.ficha_de_iglesia(uuid) is
  'La dirección, el correo y la web solo los lee quien está dentro.';

revoke all on function public.ficha_de_iglesia(uuid) from public, anon;
grant execute on function public.ficha_de_iglesia(uuid) to authenticated;

-- ── Lo que cabe (decisión 2) ─────────────────────────────────────────────

/** Se mira al acabar de poner: «cada semana» pone medio año de una vez. */
create function public.fn_que_quepa()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_iglesia uuid;
  v_no_cabe boolean;
begin
  -- Desde el panel no hay tope.
  if (select auth.uid()) is null then
    return null;
  end if;
  for v_iglesia in select distinct church_id from nuevas where church_id is not null loop
    -- De uno en uno por iglesia: contando a la vez, dos no se verían.
    perform pg_advisory_xact_lock(hashtextextended(tg_table_name || ':' || v_iglesia::text, 0));
    v_no_cabe := case tg_table_name
      when 'church_groups' then (
        select count(*) filter (where created_at > now() - interval '1 day') > 50
               or count(*) filter (where status = 'active') > 200
          from public.church_groups where church_id = v_iglesia)
      when 'church_events' then (
        select count(*) filter (where created_at > now() - interval '1 day') > 400
               or count(*) filter (where status = 'scheduled' and starts_at > now()) > 600
          from public.church_events where church_id = v_iglesia)
      else (
        select count(*) filter (where created_at > now() - interval '1 day') > 100
          from public.sermons where church_id = v_iglesia)
    end;
    if v_no_cabe then
      raise exception using errcode = 'PT413', message = 'ya hay demasiado puesto';
    end if;
  end loop;
  return null;
end
$$;

revoke all on function public.fn_que_quepa() from public, anon, authenticated;

create trigger church_groups_caben
  after insert on public.church_groups referencing new table as nuevas
  for each statement execute function public.fn_que_quepa();
create trigger church_events_caben
  after insert on public.church_events referencing new table as nuevas
  for each statement execute function public.fn_que_quepa();
create trigger sermons_caben
  after insert on public.sermons referencing new table as nuevas
  for each statement execute function public.fn_que_quepa();

-- ── Lo que ya pasó (decisión 3) ──────────────────────────────────────────

create function public.fn_lo_pasado_no_se_mueve()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if (select auth.uid()) is not null
     and coalesce(old.ends_at, old.starts_at) < now() - interval '1 day' then
    raise exception using errcode = 'PT410', message = 'ese evento ya pasó';
  end if;
  return new;
end
$$;

revoke all on function public.fn_lo_pasado_no_se_mueve() from public, anon, authenticated;

create trigger church_events_lo_pasado
  before update of starts_at, ends_at on public.church_events
  for each row when (new.starts_at is distinct from old.starts_at
                     or new.ends_at is distinct from old.ends_at)
  execute function public.fn_lo_pasado_no_se_mueve();

-- ── Los sermones (decisión 4) ────────────────────────────────────────────

-- `not valid`, como los de la 0039: lo escrito a mano hasta aquí no para la migración.
alter table public.sermons
  add constraint sermons_dia_posible check (
    church_id is null or sermon_date between '1900-01-01' and '2100-12-31') not valid;

-- ───────────────────────────────────────────────────────────
-- 0043_releer_un_capitulo.sql
-- ───────────────────────────────────────────────────────────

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

-- ───────────────────────────────────────────────────────────
-- 0044_lectura_en_grupo_a_prueba.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0044 — La lectura en grupo, puesta a prueba (Documentos 8 y 12).
--
-- Corrige lo que se encontró al atacar la 0038 hablando con el servidor sin la aplicación. No
-- cambia lo que nadie ve de otra persona: quita.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Suspender una iglesia para lo que llega a gente nueva, y deja moderar.** Quedaba al
--    revés: cualquiera seguía proponiendo y uniéndose, y quien la lidera ya no podía retirar
--    nada, porque liderar exige que la iglesia esté en marcha (0039). Ahora no se propone, no se
--    entra y no se cambia un título, que es lo que lee en claro toda la iglesia; y retirar se
--    puede, porque solo quita. **Quienes ya leían siguen**, como con lo que se comparte en
--    oración: lo que se dicen va sellado entre ellos. Y salir se puede siempre.
--
-- 2. **Una lectura de toda la iglesia la lleva quien lidera, también después de empezar.** Quien
--    dejaba el encargo seguía pudiendo cambiarle el título y el calendario. Se comprueba cada
--    vez, y al cambiar de encargo pasa a otra persona que lidere y participe.
--
-- 3. **Si dentro no lidera nadie, no la organiza nadie**, y sigue su calendario. La 0038 se la
--    daba a quien más tiempo llevara, y con eso alguien sin encargo se dirigía a toda la iglesia.
--    La coge la primera persona que lidere y se una. Las de un grupo y las de invitación siguen
--    pasando a quien más tiempo lleva.
--
-- 4. **Lo que me llevo tiene un tope: sesenta envíos al día por persona**, contando las
--    correcciones. Es una por lectura, así que nadie llega leyendo; sin tope, una sola cuenta
--    podía dejar cientos de miles de copias. Se cuenta donde los códigos, que ya se borra solo
--    al día siguiente: la tabla de los topes de esta función, y no otra tabla más.
--
-- 5. **Y no llega más allá de donde va el grupo.** Se puede escribir hasta dos semanas por
--    delante, para quien se adelanta, y un día más: el del teléfono puede no ser el de aquí.
--    La cuenta de los días es la misma que hace la aplicación (`models/grupo.ts`).
--
-- 6. **De un título se avisa y nada más.** «Dejar de recibir» de quien lo escribió lo apuntaba en
--    `user_blocks`, que cada cual puede leer, y ahí salía quién fue: justo lo que la 0038 decidió
--    no enseñar. La aplicación nunca lo ofreció. Se rechaza, y no se calla: hacer solo la mitad
--    de lo que se pide sería mentir.
--
-- Códigos nuevos: `PT425`, el grupo todavía no ha llegado a esa lectura.
--
-- Compatible con las versiones anteriores de la aplicación: ninguna firma cambia. Una que no
-- conozca `PT425` dice que no se ha podido enviar, y lo escrito se queda. La nueva, sin esta
-- migración, funciona igual que hasta ahora.
--
-- Reversión: devolver a la 0038 las funciones que aquí se rehacen, borrar las cuatro nuevas y el
-- disparador `church_memberships_lecturas`, borrar de `reading_code_attempts` las filas sin
-- fallos, quitar `sent_count` y volver a exigir al menos un fallo.

-- ── Quién la lleva (decisiones 1 y 2) ────────────────────────────────────

/**
 * ¿Tiene en esa iglesia un encargo de los que la lideran? Aunque esté suspendida: lo usa lo que
 * retira o cierra. Para lo que añade está `fn_lidera_iglesia`.
 */
create function public.fn_lleva_la_iglesia(p_quien uuid, p_iglesia uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.church_memberships
     where church_id = p_iglesia and user_id = p_quien and membership_status = 'active'
       and role in ('leader', 'pastor', 'administrator'));
$$;

create function public.fn_iglesia_en_marcha(p_iglesia uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from public.churches where id = p_iglesia and status = 'active');
$$;

/** Cuántas le tocan al grupo hasta ese día, contándolo. Puede pasar de las que hay. */
create function public.fn_lecturas_hasta(
  p_empieza date,
  p_dias smallint[],
  p_descansos jsonb,
  p_dia date
)
returns integer
language sql
immutable
set search_path = public, pg_temp
as $$
  select count(*)::integer
    from (select p_empieza + cuantos as dia from generate_series(0, p_dia - p_empieza) cuantos) cada
   where extract(isodow from dia)::smallint = any (p_dias)
     and not exists (
       select 1 from jsonb_array_elements(p_descansos) uno
        where dia between (uno ->> 'desde')::date and (uno ->> 'hasta')::date);
$$;

/**
 * La de la 0038. Si quien organiza ya no puede, porque no participa o porque la lectura es de
 * toda la iglesia y ya no la lidera, lo pasa a otra persona. Si no queda nadie, la cierra.
 */
create or replace function public.fn_pasar_la_organizacion(p_lectura uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_lectura public.group_readings;
  v_nueva uuid;
  v_queda_alguien boolean;
begin
  select * into v_lectura from public.group_readings
   where id = p_lectura and deleted_at is null for no key update;
  if v_lectura.id is null then
    return;
  end if;

  -- Quien ya la organiza va por delante de quien lleve más tiempo.
  select m.user_id into v_nueva
    from public.group_reading_members m
   where m.reading_id = p_lectura and m.left_at is null
     and (v_lectura.audience <> 'church'
          or public.fn_lleva_la_iglesia(m.user_id, v_lectura.church_id))
   order by coalesce(m.user_id = v_lectura.organizer_user_id, false) desc, m.joined_at, m.user_id
   limit 1;
  v_queda_alguien := v_nueva is not null or exists (
    select 1 from public.group_reading_members
     where reading_id = p_lectura and left_at is null);
  if v_queda_alguien and v_nueva is not distinct from v_lectura.organizer_user_id then
    return;
  end if;

  update public.group_readings
     set organizer_user_id = v_nueva,
         status = case when v_queda_alguien then status else 'finished' end,
         finished_at = case when v_queda_alguien then finished_at
                            else coalesce(finished_at, now()) end
   where id = p_lectura;
end
$$;

/** Al dar o quitar un encargo: lo suyo que ya no le toca, y lo que esperaba a alguien. */
create function public.fn_al_cambiar_de_encargo()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_una uuid;
begin
  for v_una in
    select id from public.group_readings
     where church_id = new.church_id and audience = 'church' and deleted_at is null
       and (organizer_user_id = new.user_id or organizer_user_id is null)
     order by id
  loop
    perform public.fn_pasar_la_organizacion(v_una);
  end loop;
  return null;
end
$$;

create trigger church_memberships_lecturas
  after update of role on public.church_memberships
  for each row when (old.membership_status = 'active' and new.membership_status = 'active'
                     and old.role is distinct from new.role)
  execute function public.fn_al_cambiar_de_encargo();

revoke all on function public.fn_lleva_la_iglesia(uuid, uuid) from public, anon, authenticated;
revoke all on function public.fn_iglesia_en_marcha(uuid) from public, anon, authenticated;
revoke all on function public.fn_lecturas_hasta(date, smallint[], jsonb, date)
  from public, anon, authenticated;
revoke all on function public.fn_al_cambiar_de_encargo() from public, anon, authenticated;

-- La de la 0038, y además que la iglesia esté en marcha: por aquí se propone y se entra.
create or replace function public.fn_esta_donde_se_lee(p_quien uuid, p_iglesia uuid, p_grupo uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.fn_iglesia_en_marcha(p_iglesia) then
    return false;
  end if;
  perform 1 from public.church_memberships
   where church_id = p_iglesia and user_id = p_quien and membership_status = 'active'
     for share;
  if not found then
    return false;
  end if;
  if p_grupo is null then
    return true;
  end if;
  perform 1 from public.group_memberships m
    join public.church_groups g on g.id = m.group_id
   where m.group_id = p_grupo and m.user_id = p_quien and m.status = 'active'
     and g.status = 'active'
     for share of m;
  return found;
end
$$;

-- La de la 0038, y en una de toda la iglesia, que la siga liderando.
create or replace function public.fn_lectura_que_organizo(p_lectura uuid)
returns public.group_readings
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
  v_lectura public.group_readings;
begin
  select * into v_lectura from public.group_readings
   where id = p_lectura and deleted_at is null for no key update;
  if v_lectura.id is null or not public.fn_participa_en_lectura(p_lectura) then
    raise exception using errcode = 'PT404', message = 'esa lectura no está';
  end if;
  if v_lectura.organizer_user_id is distinct from v_yo
     or (v_lectura.audience = 'church'
         and not public.fn_lleva_la_iglesia(v_yo, v_lectura.church_id)) then
    raise insufficient_privilege using message = 'eso lo decide quien organiza';
  end if;
  return v_lectura;
end
$$;

-- La de la 0038: retirar se puede también con la iglesia suspendida.
create or replace function public.fn_fichas_de_lectura(p_lecturas uuid[])
returns table (
  id uuid,
  church_id uuid,
  group_id uuid,
  audience text,
  organizer_user_id uuid,
  title text,
  readings text[],
  starts_on date,
  weekdays smallint[],
  pauses jsonb,
  status text,
  created_at timestamptz,
  finished_at timestamptz,
  join_code text,
  people integer,
  participates boolean,
  shares_progress boolean,
  can_remove boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select r.id, r.church_id, r.group_id, r.audience, r.organizer_user_id, r.title, r.readings,
         r.starts_on, r.weekdays, r.pauses, r.status, r.created_at, r.finished_at,
         case when yo.user_id is not null then r.join_code end,
         (select count(*) from public.group_reading_members m
           where m.reading_id = r.id and m.left_at is null)::integer,
         yo.user_id is not null,
         coalesce(yo.shares_progress, false),
         coalesce(r.organizer_user_id = auth.uid(), false)
           or public.fn_lleva_la_iglesia(auth.uid(), r.church_id)
    from public.group_readings r
    left join public.group_reading_members yo
      on yo.reading_id = r.id and yo.user_id = auth.uid() and yo.left_at is null
   where r.id = any (p_lecturas) and r.deleted_at is null
   order by yo.user_id is null, r.status, r.created_at desc;
$$;

/**
 * La de la 0038. Con la iglesia suspendida quedan las lecturas en las que ya se participa, para
 * terminarlas o salir, y a quien la lidera todas, para poder retirarlas.
 */
create or replace function public.lecturas_en_grupo()
returns table (
  id uuid,
  church_id uuid,
  group_id uuid,
  audience text,
  organizer_user_id uuid,
  title text,
  readings text[],
  starts_on date,
  weekdays smallint[],
  pauses jsonb,
  status text,
  created_at timestamptz,
  finished_at timestamptz,
  join_code text,
  people integer,
  participates boolean,
  shares_progress boolean,
  can_remove boolean
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_yo uuid := public.fn_quien_llama();
begin
  return query
    select f.* from public.fn_fichas_de_lectura(array(
      select r.id
        from public.group_readings r
        left join public.group_reading_members m
          on m.reading_id = r.id and m.user_id = v_yo and m.left_at is null
       where r.deleted_at is null
         and r.church_id in (
           select i.church_id from public.church_memberships i
            where i.user_id = v_yo and i.membership_status = 'active')
         and (
           m.user_id is not null
           or (r.status = 'active' and (
             public.fn_lleva_la_iglesia(v_yo, r.church_id)
             or (
               public.fn_iglesia_en_marcha(r.church_id)
               and (r.audience = 'church'
                or exists (
                  select 1 from public.church_groups g
                   where g.id = r.group_id and g.status = 'active'
                     and public.fn_pertenece_al_grupo(g.id)))
               and not exists (
                 select 1 from public.user_blocks b
                  where b.user_id = v_yo
                    and b.blocked_user_id in (r.organizer_user_id, r.title_author_user_id))
             )
           ))
         )
       order by m.user_id is null, r.status, r.created_at desc
       limit 60
    )) f;
end
$$;

-- ── Los topes (decisión 4) ───────────────────────────────────────────────

alter table public.reading_code_attempts
  add column sent_count integer not null default 0,
  drop constraint reading_code_attempts_positivo,
  add constraint reading_code_attempts_positivo check (failed_count >= 0 and sent_count >= 0);

comment on table public.reading_code_attempts is
  'Los topes de hoy de alguien en las lecturas en grupo: cuántos códigos que no existen ha '
  'probado y cuántas veces ha enviado lo que se lleva. Nunca cuáles, ni otros días.';

-- La de la 0038. Un código de una iglesia suspendida es como si no existiera, salvo para quien
-- ya participa; y al empezar otro día se empieza de cero también lo enviado.
create or replace function public.lectura_por_codigo(p_codigo text)
returns table (
  belongs boolean,
  church_name text,
  church_slug text,
  id uuid,
  church_id uuid,
  group_id uuid,
  audience text,
  organizer_user_id uuid,
  title text,
  readings text[],
  starts_on date,
  weekdays smallint[],
  pauses jsonb,
  status text,
  created_at timestamptz,
  finished_at timestamptz,
  join_code text,
  people integer,
  participates boolean,
  shares_progress boolean,
  can_remove boolean
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  c_fallos_al_dia constant integer := 20;
  v_yo uuid := public.fn_quien_llama();
  v_hoy date := (now() at time zone 'utc')::date;
  v_codigo text := public.fn_codigo_limpio(p_codigo);
  v_lectura uuid;
  v_iglesia public.churches;
begin
  -- Muchos a la vez cuentan uno detrás de otro.
  perform pg_advisory_xact_lock(hashtextextended('reading_code_attempts:' || v_yo::text, 0));
  if exists (select 1 from public.reading_code_attempts a
              where a.user_id = v_yo and a.attempt_date = v_hoy
                and a.failed_count >= c_fallos_al_dia) then
    raise exception using errcode = 'PT429', message = 'demasiados códigos por hoy';
  end if;

  select r.id into v_lectura from public.group_readings r
   where r.join_code = v_codigo and r.deleted_at is null
     and (public.fn_iglesia_en_marcha(r.church_id) or public.fn_participa_en_lectura(r.id));
  if v_lectura is null then
    insert into public.reading_code_attempts as a (user_id, attempt_date, failed_count)
      values (v_yo, v_hoy, 1)
      on conflict (user_id) do update
        set failed_count = case when a.attempt_date = v_hoy then a.failed_count + 1 else 1 end,
            sent_count = case when a.attempt_date = v_hoy then a.sent_count else 0 end,
            attempt_date = v_hoy;
    return;
  end if;

  select i.* into v_iglesia from public.churches i
    join public.group_readings r on r.church_id = i.id where r.id = v_lectura;
  if not public.fn_es_miembro_activo(v_iglesia.id) then
    belongs := false;
    church_name := v_iglesia.name;
    church_slug := v_iglesia.slug;
    return next;
    return;
  end if;
  return query
    select true, v_iglesia.name::text, v_iglesia.slug::text, f.*
      from public.fn_fichas_de_lectura(array[v_lectura]) f;
end
$$;

-- La de la 0038, y al final la coge quien lidera si la lectura es de toda la iglesia y no la
-- organizaba nadie (decisión 3).
create or replace function public.unirse_a_lectura(
  p_lectura uuid,
  p_codigo text default null,
  p_comparto boolean default false
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  c_participantes constant integer := 500;
  v_yo uuid := public.fn_quien_llama();
  v_comparto boolean := coalesce(p_comparto, false);
  v_lectura public.group_readings;
begin
  select * into v_lectura from public.group_readings where id = p_lectura and deleted_at is null;
  if v_lectura.id is null
     or not (public.fn_participa_en_lectura(p_lectura)
             or public.fn_esta_donde_se_lee(v_yo, v_lectura.church_id, v_lectura.group_id)) then
    raise exception using errcode = 'PT404', message = 'esa lectura no está';
  end if;
  -- Quien llegue a la vez espera aquí. Al seguir, ya cuenta a quien se le adelantó.
  select * into v_lectura from public.group_readings
   where id = p_lectura and deleted_at is null for no key update;
  if v_lectura.id is null then
    raise exception using errcode = 'PT404', message = 'esa lectura no está';
  end if;

  if not public.fn_participa_en_lectura(p_lectura) then
    if v_lectura.audience = 'invited'
       and v_lectura.join_code is distinct from public.fn_codigo_limpio(p_codigo) then
      raise exception using errcode = 'PT404', message = 'esa lectura no está';
    end if;
    if v_lectura.status <> 'active' then
      raise exception using errcode = 'PT410', message = 'esa lectura ya terminó';
    end if;
    if (select count(*) >= c_participantes from public.group_reading_members
         where reading_id = p_lectura and left_at is null) then
      raise exception using errcode = 'PT409', message = 'no caben más personas';
    end if;
  end if;

  insert into public.group_reading_members as m (reading_id, user_id, shares_progress)
    values (p_lectura, v_yo, v_comparto)
    on conflict (reading_id, user_id) do update
      set shares_progress = excluded.shares_progress,
          joined_at = case when m.left_at is null then m.joined_at else now() end,
          left_at = null;
  if not v_comparto then
    delete from public.group_reading_marks where reading_id = p_lectura and user_id = v_yo;
  end if;
  if v_lectura.organizer_user_id is null then
    perform public.fn_pasar_la_organizacion(p_lectura);
  end if;
end
$$;

-- La de la 0038, y no con la iglesia suspendida: el título lo lee toda la iglesia.
create or replace function public.renombrar_lectura(p_lectura uuid, p_titulo text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
  v_lectura public.group_readings := public.fn_lectura_que_organizo(p_lectura);
begin
  if not public.fn_puede_compartir(v_yo) or not public.fn_iglesia_en_marcha(v_lectura.church_id) then
    raise exception using errcode = 'PT403', message = 'compartir está suspendido';
  end if;
  -- Repetir el que ya tenía no lo hace suyo.
  if trim(p_titulo) is distinct from v_lectura.title then
    update public.group_readings set title = trim(p_titulo), title_author_user_id = v_yo
     where id = p_lectura;
  end if;
end
$$;

-- La de la 0038: quien lidera la retira también con la iglesia suspendida.
create or replace function public.retirar_lectura(p_lectura uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
  v_lectura public.group_readings;
begin
  select * into v_lectura from public.group_readings where id = p_lectura for no key update;
  if v_lectura.id is null
     or not (coalesce(v_lectura.organizer_user_id = v_yo, false)
             or public.fn_lleva_la_iglesia(v_yo, v_lectura.church_id)) then
    -- A quien participa y no la organiza se le dice por qué; a los demás, que no está.
    if v_lectura.id is not null and public.fn_participa_en_lectura(p_lectura) then
      raise insufficient_privilege using message = 'eso lo decide quien organiza';
    end if;
    raise exception using errcode = 'PT404', message = 'esa lectura no está';
  end if;
  if v_lectura.deleted_at is null then
    update public.group_readings set deleted_at = now() where id = p_lectura;
  end if;
end
$$;

-- ── Lo que me llevo (decisiones 4 y 5) ───────────────────────────────────

-- La de la 0038, con su tope al día y sin pasar de donde va el grupo.
create or replace function public.enviar_pensamiento(p_lectura uuid, p_numero integer, p_copias jsonb)
returns table (sent integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  c_al_dia constant integer := 60;
  c_dias_por_delante constant integer := 15;
  v_yo uuid := public.fn_quien_llama();
  v_hoy date := (now() at time zone 'utc')::date;
  v_lectura public.group_readings;
  v_enviados integer;
  v_dentro uuid[];
  v_llegan uuid[];
begin
  if not public.fn_puede_compartir(v_yo) then
    raise exception using errcode = 'PT403', message = 'compartir está suspendido';
  end if;
  -- De uno en uno: dos teléfonos de la misma persona no dejan mezclado lo de uno y lo de otro.
  perform pg_advisory_xact_lock(hashtextextended('group_reading_thoughts:' || v_yo::text, 0));
  -- Y el sitio de cada cual bloqueado, siempre en el mismo orden: quien sale mientras tanto,
  -- quien escribe o quien recibe, no se deja nada detrás.
  select array_agg(user_id) into v_dentro from (
    select m.user_id from public.group_reading_members m
     where m.reading_id = p_lectura and m.left_at is null
     order by m.user_id
       for share
  ) todos;
  select r.* into v_lectura from public.group_readings r
   where r.id = p_lectura and r.deleted_at is null and v_yo = any (v_dentro);
  if not found then
    raise exception using errcode = 'PT404', message = 'esa lectura no está';
  end if;
  if coalesce(p_numero not between 1 and cardinality(v_lectura.readings), true)
     or jsonb_typeof(p_copias) is distinct from 'array'
     or jsonb_array_length(p_copias) not between 1 and 500 then
    raise exception using errcode = '22023', message = 'eso no se puede enviar';
  end if;
  if p_numero > public.fn_lecturas_hasta(v_lectura.starts_on, v_lectura.weekdays, v_lectura.pauses,
                                         v_hoy + c_dias_por_delante) then
    raise exception using errcode = 'PT425', message = 'el grupo todavía no ha llegado a esa';
  end if;

  -- Si algo falla después, esta cuenta se deshace con lo demás.
  insert into public.reading_code_attempts as a (user_id, attempt_date, failed_count, sent_count)
    values (v_yo, v_hoy, 0, 1)
    on conflict (user_id) do update
      set sent_count = case when a.attempt_date = v_hoy then a.sent_count + 1 else 1 end,
          failed_count = case when a.attempt_date = v_hoy then a.failed_count else 0 end,
          attempt_date = v_hoy
    returning a.sent_count into v_enviados;
  if v_enviados > c_al_dia then
    raise exception using errcode = 'PT429', message = 'demasiados envíos por hoy';
  end if;

  with enviadas as (
    insert into public.group_reading_thoughts as t
        (reading_id, reading_number, author_user_id, recipient_user_id,
         encrypted_shared_payload, encrypted_content_key, nonce)
      select distinct on (una ->> 'para') p_lectura, p_numero, v_yo, (una ->> 'para')::uuid,
             una ->> 'carga', una ->> 'efimera', una ->> 'nonce'
        from jsonb_array_elements(p_copias) una
       where (una ->> 'para')::uuid = any (v_dentro)
         and not exists (
           select 1 from public.user_blocks b
            where b.user_id = v_yo and b.blocked_user_id = (una ->> 'para')::uuid)
      -- La misma copia, y no otra: quien la quitó de su lista no la vuelve a ver por corregirla.
      on conflict on constraint group_reading_thoughts_una_por_persona do update
        set encrypted_shared_payload = excluded.encrypted_shared_payload,
            encrypted_content_key = excluded.encrypted_content_key,
            nonce = excluded.nonce, created_at = now(), revoked_at = null
      returning t.recipient_user_id
  )
  select coalesce(array_agg(recipient_user_id), '{}') into v_llegan from enviadas;

  update public.group_reading_thoughts set revoked_at = now()
   where reading_id = p_lectura and reading_number = p_numero and author_user_id = v_yo
     and revoked_at is null and recipient_user_id <> all (v_llegan);
  return query select cardinality(v_llegan);
end
$$;

-- La de la 0038, y «dejar de recibir» solo con un pensamiento (decisión 6).
create or replace function public.avisar_de_lectura(
  p_lectura uuid,
  p_motivo text,
  p_dejar_de_recibir boolean default false,
  p_pensamiento uuid default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
  v_de uuid;
  v_iglesia uuid;
begin
  if p_pensamiento is null and p_dejar_de_recibir then
    raise exception using errcode = '22023', message = 'de un título solo se avisa';
  end if;
  if p_pensamiento is null then
    select r.title_author_user_id, r.church_id into v_de, v_iglesia from public.group_readings r
     where r.id = p_lectura and public.fn_es_miembro_activo(r.church_id);
  else
    select t.author_user_id into v_de from public.group_reading_thoughts t
     where t.id = p_pensamiento and t.reading_id = p_lectura and t.recipient_user_id = v_yo;
  end if;
  if v_de is null or v_de = v_yo then
    raise exception using errcode = 'PT404', message = 'eso ya no está';
  end if;

  insert into public.abuse_reports as a
      (reporter_user_id, reported_user_id, content_type, prayer_id, shared_via, shared_via_id, reason)
    values (v_yo, v_de,
            case when p_pensamiento is null then 'group_reading' else 'reading_thought' end,
            coalesce(p_pensamiento, p_lectura),
            case when p_pensamiento is null then 'church' else 'reading' end,
            coalesce(v_iglesia, p_lectura), p_motivo)
    -- Si el título lo ha cambiado otra persona, el aviso es de ella y está por mirar.
    on conflict (reporter_user_id, prayer_id) do update
      set reason = excluded.reason, reported_user_id = excluded.reported_user_id,
          reviewed_at = case when a.reported_user_id = excluded.reported_user_id
                             then a.reviewed_at end;

  if p_pensamiento is not null then
    perform public.quitar_pensamiento_de_mi_lista(p_pensamiento);
  end if;
  if p_dejar_de_recibir then
    perform public.fn_dejar_de_recibir_de(v_yo, v_de);
  end if;
end
$$;

-- ── Las que ya había ─────────────────────────────────────────────────────

-- Las de toda la iglesia que lleva quien no la lidera.
do $$
declare
  v_una uuid;
begin
  for v_una in
    select id from public.group_readings
     where audience = 'church' and deleted_at is null order by id
  loop
    perform public.fn_pasar_la_organizacion(v_una);
  end loop;
end
$$;

-- ───────────────────────────────────────────────────────────
-- 0045_topes.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0045 — Topes: que una sola cuenta no pueda dejar sin servicio a las demás.
--
-- Nada de esto dejaba leer algo de otra persona. Dejaba **gastar lo de todos**, a quien se
-- hiciera una cuenta y escribiera las peticiones a mano:
--
--   a. Las consultas a API.Bible son 5.000 al mes para todas las personas. Una sola podía
--      acabarlas en unos minutos, y nadie más leía esas traducciones hasta el mes siguiente.
--   b. Un registro podía medir lo que fuera, y se podían mandar sin parar. La base de datos
--      tiene un tamaño: llena, deja de guardar lo de todo el mundo.
--   c. Los archivos tenían tope cada uno, y ninguno entre todos.
--   d. Los códigos de iglesia se podían probar sin fin.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Los topes están muy por encima de lo que gasta nadie.** Están para que un programa no
--    pueda, no para medir a las personas. Quien usa la aplicación no llega nunca.
--
-- 2. **Se guarda un número por cosa, y solo el de hoy**, como el del asistente (0032): ni qué
--    capítulo, ni qué se escribió, ni a qué hora, ni otros días. No lo lee nadie.
--
-- 3. **Al llegar a un tope no se pierde nada.** Lo escrito sigue en el teléfono, que es donde
--    se guarda primero, y se vuelve a intentar: `PT429` es «demasiadas peticiones», y la
--    sincronización corta la ronda y prueba más tarde. Un archivo que no cabe queda por subir.
--
-- 4. **El tamaño se mide en bytes de lo cifrado**, que es lo que ocupa. Dos millones son más de
--    un millón de letras en una sola entrada. Las restricciones van con `not valid`: valen
--    para lo que se escriba desde ahora, y no pueden hacer fallar esta migración por algo que
--    ya estuviera.
--
-- 5. **Lo que hace el servidor por su cuenta no cuenta.** Solo se mide lo que llega de la
--    aplicación: la purga, la limpieza y el panel siguen igual.
--
-- Compatible con todas las versiones de la aplicación, y con la función `Biblia` de antes y la de
-- ahora: la de ahora, si no encuentra `fn_contar_consulta_biblia`, contesta sin contar.
--
-- Reversión: borrar los disparadores `…_medida`, las restricciones `…_tope`, la política
-- `archivos_privados_tope`, las cuatro funciones nuevas y la tabla `daily_usage`, y volver a crear
-- `iglesia_por_codigo` como está en la 0039.

-- ── Lo que se lleva hoy ──────────────────────────────────────────────────

create table public.daily_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind varchar(20) not null,
  -- En UTC, como todo.
  usage_date date not null,
  amount bigint not null,
  primary key (user_id, kind),
  constraint daily_usage_clase check (kind in ('biblia', 'codigo', 'escrito')),
  constraint daily_usage_positivo check (amount >= 1)
);

comment on table public.daily_usage is
  'Cuánto lleva hoy cada persona de lo que tiene tope: consultas de la Biblia, códigos de '
  'iglesia probados y bytes escritos. Solo el número de hoy, y no lo lee nadie.';

alter table public.daily_usage enable row level security;
alter table public.daily_usage force row level security;

-- Sin ninguna otra política: desde la aplicación no se lee ni se escribe.
create policy dispositivo_autorizado on public.daily_usage
  as restrictive for all to authenticated
  using ((select public.fn_dispositivo_autorizado()));

revoke all on public.daily_usage from anon, authenticated;

/**
 * Suma a lo de hoy y dice si cabe. Lo que no cabe no suma.
 *
 * Sumar y mirar el tope van en la misma sentencia: con muchas peticiones a la vez no se cuela
 * ninguna.
 */
create function public.fn_cabe_hoy(p_quien uuid, p_clase text, p_cuanto bigint, p_tope bigint)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_hoy date := (now() at time zone 'utc')::date;
begin
  if p_cuanto > p_tope then
    return false;
  end if;
  insert into public.daily_usage as uso (user_id, kind, usage_date, amount)
  values (p_quien, p_clase, v_hoy, p_cuanto)
  on conflict (user_id, kind) do update
    set amount = case when uso.usage_date = v_hoy then uso.amount else 0 end + p_cuanto,
        usage_date = v_hoy
    where uso.usage_date <> v_hoy or uso.amount + p_cuanto <= p_tope;
  return found;
end
$$;

-- Dice de quién se cuenta: con ella, cualquiera gastaría lo de otra persona.
revoke all on function public.fn_cabe_hoy(uuid, text, bigint, bigint)
  from public, anon, authenticated;

-- ── a. Las consultas de la Biblia ────────────────────────────────────────

create function public.fn_contar_consulta_biblia(p_tope integer)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_tope is null or p_tope < 1 then
    perform public.fn_quien_llama();
    return false;
  end if;
  return public.fn_cabe_hoy(public.fn_quien_llama(), 'biblia', 1, p_tope);
end
$$;

comment on function public.fn_contar_consulta_biblia(integer) is
  'Apunta una consulta a API.Bible y dice si cabe en el tope de hoy. La llama la función Edge '
  '`Biblia` con la sesión de quien lee. Ni qué capítulo, ni qué se busca.';

revoke all on function public.fn_contar_consulta_biblia(integer) from public, anon;
grant execute on function public.fn_contar_consulta_biblia(integer) to authenticated;

-- ── b. Lo que se escribe ─────────────────────────────────────────────────

-- Todo lo que la aplicación escribe directamente en una tabla, con su tope. La batería 45
-- falla si una columna nueva se queda sin él.
do $$
declare
  c_contenido constant integer := 2000000;
  -- Una versión en conflicto lleva dentro el registro entero, vuelto a cifrar.
  c_version constant integer := 3000000;
  -- Lo que se comparte, y lo que lleva un sermón. En letras ya tenían el suyo.
  c_publicado constant integer := 24000;
  -- El nombre de un archivo lleva al lado, cifrada con él, su miniatura.
  c_ficha constant integer := 200000;
  -- Claves, sorteos, resúmenes y nombres de aparato.
  c_lo_demas constant integer := 4000;
  v_una record;
begin
  for v_una in
    select c.table_name, c.column_name
      from information_schema.columns c
     where c.table_schema = 'public'
       and c.data_type in ('text', 'jsonb')
       and (has_column_privilege('authenticated',
              format('public.%I', c.table_name)::regclass, c.column_name, 'insert')
            or has_column_privilege('authenticated',
              format('public.%I', c.table_name)::regclass, c.column_name, 'update'))
     order by c.table_name, c.ordinal_position
  loop
    execute format(
      'alter table public.%I add constraint %I check (octet_length(%I::text) <= %s) not valid',
      v_una.table_name,
      left(v_una.table_name || '_' || v_una.column_name, 58) || '_tope',
      v_una.column_name,
      case
        when v_una.column_name = 'encrypted_payload' then c_contenido
        when v_una.table_name = 'sync_conflicts' then c_version
        when v_una.column_name = 'encrypted_original_name' then c_ficha
        when v_una.table_name = 'sermons'
          or v_una.column_name = 'encrypted_shared_payload' then c_publicado
        else c_lo_demas
      end);
  end loop;
end
$$;

/** Lo que alguien escribe hoy, en bytes, con lo que ocupa apuntarlo. */
create function public.fn_medir_lo_escrito()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  -- Veinte megas al día: más de lo que se escribe a mano en años.
  c_al_dia constant bigint := 20 * 1024 * 1024;
  -- Lo que ocupan sus índices y su apunte en el registro de cambios.
  c_por_registro constant bigint := 1024;
begin
  -- El papel con el que entra la aplicación, también dentro de las funciones que hacen algo por
  -- ella. La purga y el panel entran con otro.
  if current_setting('role', true) = 'authenticated' and auth.uid() is not null
     and not public.fn_cabe_hoy(auth.uid(), 'escrito', pg_column_size(new) + c_por_registro,
                                c_al_dia) then
    raise exception using errcode = 'PT429', message = 'demasiado escrito por hoy';
  end if;
  return new;
end
$$;

revoke all on function public.fn_medir_lo_escrito() from public, anon, authenticated;

-- En todas las que la aplicación puede escribir.
do $$
declare
  v_tabla name;
begin
  for v_tabla in
    select c.relname from pg_class c
     where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
       and (has_any_column_privilege('authenticated', c.oid, 'insert')
            or has_any_column_privilege('authenticated', c.oid, 'update'))
     order by 1
  loop
    execute format(
      'create trigger %I before insert or update on public.%I
         for each row execute function public.fn_medir_lo_escrito()',
      v_tabla || '_medida', v_tabla);
  end loop;
end
$$;

-- ── c. Los archivos ──────────────────────────────────────────────────────

/**
 * Si a quien pregunta le queda sitio para otro archivo. Un giga entre todos los suyos: son unas
 * dos mil fotos, o más de mil minutos de voz.
 *
 * Se mira antes de subir y no después, así que el último puede pasarse. Cada uno tiene su tope.
 */
create function public.fn_cabe_otro_archivo()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(sum((objeto.metadata ->> 'size')::bigint), 0) < 1024 * 1024 * 1024
         and count(*) < 20000
    from storage.objects objeto
   where objeto.bucket_id = 'archivos-privados'
     -- Lo de su carpeta: de «…/» a «…0», que es la letra siguiente. Así usa el índice.
     and objeto.name collate "C" >= (select auth.uid())::text || '/'
     and objeto.name collate "C" < (select auth.uid())::text || '0'
$$;

revoke all on function public.fn_cabe_otro_archivo() from public, anon;
grant execute on function public.fn_cabe_otro_archivo() to authenticated;

create policy archivos_privados_tope on storage.objects
  as restrictive for insert to authenticated
  with check (bucket_id <> 'archivos-privados' or (select public.fn_cabe_otro_archivo()));

-- ── d. Los códigos de iglesia ────────────────────────────────────────────

/**
 * Lo único que se ve de una iglesia sin estar en ella, y hay que traer su código.
 *
 * La de la 0039, con un tope al día. Se cuentan todos y no solo los que fallan: acertar también
 * enseña una iglesia. Preguntar sin código no cuenta: la aplicación lo hace para saber si el
 * servidor tiene esta función.
 */
create or replace function public.iglesia_por_codigo(p_codigo text)
returns table (
  id uuid,
  name text,
  slug text,
  description text,
  city text,
  country_code text
)
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  c_al_dia constant integer := 60;
  v_yo uuid := public.fn_quien_llama();
  v_codigo text := lower(public.fn_texto(p_codigo));
begin
  if coalesce(v_codigo, '') = '' then
    return;
  end if;
  if not public.fn_cabe_hoy(v_yo, 'codigo', 1, c_al_dia) then
    raise exception using errcode = 'PT429', message = 'demasiados códigos por hoy';
  end if;
  return query
    select i.id, i.name, i.slug, i.description, i.city, i.country_code::text
      from public.churches i
     where i.slug = v_codigo and i.status = 'active';
end
$$;

-- ───────────────────────────────────────────────────────────
-- 0046_organizar_el_tiempo.sql
-- ───────────────────────────────────────────────────────────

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

-- ───────────────────────────────────────────────────────────
-- 0047_acompanar_en_dos.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0047 — Acompañar a alguien, y que participe en lo suyo (Documentos 8 y 12).
--
-- Quien acompaña lleva la historia de cada proceso: por dónde va, qué se acordó, de qué se
-- habla y cómo acaba. Y quien es acompañado, si quiere, ve lo que se le propone, dice que sí o
-- que ahora no, y cuenta lo que quiera contar.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Lo del líder va cifrado entero, y ninguna columna suelta**, como en la 0046. Son cosas de
--    otra persona, que quizá ni sabe que existe esta aplicación. También va dentro qué es cada
--    fila: una columna `clase` diría quién guarda notas delicadas de alguien, y cuántas.
--
-- 2. **Entre dos personas, una hoja por cada lado.** Cada quien escribe solo en la suya, y la
--    reemplaza entera. No hay nada que los dos puedan cambiar a la vez, así que no hay
--    desacuerdos que resolver ni quien pueda poner palabras en boca de la otra persona.
--
-- 3. **La hoja va sellada para quien la lee**, igual que una oración compartida (0026). El
--    servidor sabe que dos cuentas tienen un acompañamiento, que ya lo sabía, y cuándo se cambió
--    cada hoja. Lo que dicen, no.
--
-- 4. **Lo que una persona cuenta es suyo.** Vive en su hoja mientras quiera. Al terminar, por
--    cualquiera de los dos lados y sin dar explicaciones, las dos hojas se borran a la vez que
--    cambia el estado, y no en una limpieza de después.
--
-- 5. **Nadie es acompañado sin haberlo aceptado.** Dentro de una iglesia ya se podía pedir. Fuera
--    de ella hace falta un código que da en mano quien acompaña, y lo acepta la otra persona:
--    dos actos de dos personas. El código vale una vez y siete días, se guarda su resumen y no
--    él, y los intentos se cuentan con los de las iglesias (0045).
--
-- 6. **El código lo hace el teléfono**, que lo apunta antes de mandarlo. Así repetir la petición
--    no crea otra invitación, y el servidor no tiene que saber decir cuál era.
--
-- 7. **Quien dejó de recibir de alguien no puede volver a él por un código**, ni al revés. No se
--    dice por qué: para quien pregunta, ese código no existe.
--
-- 8. **Se puede avisar de un acompañamiento**, también si ya terminó: acabarlo deprisa no puede
--    impedirlo. Se añade un motivo que faltaba, el de quien presiona o controla: es la forma que
--    toma el abuso cuando una persona guía a otra. Como en los demás avisos, sin ningún texto.
--
-- 9. **Pedir que se elimine la cuenta termina los acompañamientos**, como ya sacaba de las
--    lecturas en grupo. Hasta ahora solo retiraba las oraciones compartidas.
--
-- Códigos que devuelve, además de los de siempre: `PT403` tienes suspendido compartir; `PT404` no
-- está o no es tuyo; `PT409` ese código ya existe; `PT410` ya terminó; `PT429` demasiadas a la
-- vez, o demasiados códigos por hoy. Un código que no vale contesta vacío y no con un error: un
-- error desharía la cuenta de los intentos.
--
-- Compatible con las versiones anteriores de la aplicación. Las que ya enseñaban los
-- acompañamientos enseñan también los que nacen de un código, sin su nombre.
--
-- Reversión: borrar las once funciones nuevas y las tres tablas; quitar `invite_id` de
-- `mentor_relationships` y `control` y `accompaniment` de las restricciones de `abuse_reports`;
-- y devolver `fn_proteger_mentoria` y `fn_al_terminar_la_mentoria` a las de la 0026, y
-- `fn_al_pedir_la_eliminacion` y `fn_limpiar_comparticiones` a las de la 0038. Se pierden los
-- procesos y las notas de todos; las personas, sus citas y sus encuentros siguen.

-- ── Lo del líder, y lo de quien es acompañado ────────────────────────────

create table public.accompaniment_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,

  -- Un proceso, un avance, una nota protegida, con quién se comparte o el proceso propio.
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

  constraint accompaniment_records_payload_no_vacio check (length(encrypted_payload) > 0),
  constraint accompaniment_records_nonce_no_vacio check (length(nonce) > 0),
  constraint accompaniment_records_version_positiva check (version >= 1),
  constraint accompaniment_records_encrypted_payload_tope
    check (octet_length(encrypted_payload) <= 2000000),
  constraint accompaniment_records_nonce_tope check (octet_length(nonce) <= 4000),
  constraint accompaniment_records_content_hash_tope check (octet_length(content_hash) <= 4000)
);

comment on table public.accompaniment_records is
  'Los procesos de acompañamiento de quien acompaña, y el propio de quien es acompañado. Cifrado '
  'entero, también qué es cada fila. Solo lo lee su dueño: ni su iglesia, ni su pastor, ni la '
  'persona de quien habla, ni la empresa.';

create index accompaniment_records_user_revision_idx
  on public.accompaniment_records (user_id, sync_revision);
create index accompaniment_records_papelera_idx
  on public.accompaniment_records (deleted_at) where deleted_at is not null;

create trigger accompaniment_records_updated_at before update on public.accompaniment_records
  for each row execute function public.fn_actualizar_updated_at();
create trigger accompaniment_records_version before update on public.accompaniment_records
  for each row execute function public.fn_incrementar_version();
create trigger accompaniment_records_sync_log before insert or update on public.accompaniment_records
  for each row execute function public.fn_registrar_cambio_sincronizacion();
create trigger accompaniment_records_medida before insert or update on public.accompaniment_records
  for each row execute function public.fn_medir_lo_escrito();
create trigger accompaniment_records_papelera before insert or update on public.accompaniment_records
  for each row execute function public.fn_fechar_papelera();
create trigger accompaniment_records_purga after delete on public.accompaniment_records
  for each row execute function public.fn_anotar_purga();

-- **No hay política para el liderazgo de la iglesia, y no debe añadirse ninguna.** Tampoco para
-- la persona de quien se escribe: lo que ella ve es la hoja que se le manda.
alter table public.accompaniment_records enable row level security;
alter table public.accompaniment_records force row level security;

create policy accompaniment_records_lectura_propia on public.accompaniment_records
  for select using (user_id = (select auth.uid()));
create policy accompaniment_records_insercion_propia on public.accompaniment_records
  for insert with check (user_id = (select auth.uid()));
create policy accompaniment_records_actualizacion_propia on public.accompaniment_records
  for update using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy dispositivo_autorizado on public.accompaniment_records
  as restrictive for all to authenticated
  using ((select public.fn_dispositivo_autorizado()));

revoke all on public.accompaniment_records from anon, authenticated;
grant select, insert, update on public.accompaniment_records to authenticated;

-- ── Invitar a alguien con un código ──────────────────────────────────────

create table public.accompaniment_invites (
  id uuid primary key,
  mentor_user_id uuid not null references auth.users (id) on delete cascade,
  -- Con el que quiere que le reconozcan. Se borra en cuanto alguien la acepta.
  mentor_name varchar(80),
  code_hash bytea not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_by uuid references auth.users (id) on delete cascade,

  constraint accompaniment_invites_codigo_unico unique (code_hash),
  constraint accompaniment_invites_con_nombre check ((used_by is null) = (mentor_name is not null)),
  constraint accompaniment_invites_no_es_uno check (used_by <> mentor_user_id)
);

comment on table public.accompaniment_invites is
  'Invitaciones a un acompañamiento: valen una vez y siete días. No la lee nadie: se pregunta por '
  'un código concreto con `invitacion_por_codigo`.';

create index accompaniment_invites_mentor_idx on public.accompaniment_invites (mentor_user_id);
create index accompaniment_invites_usada_idx
  on public.accompaniment_invites (used_by) where used_by is not null;
create index accompaniment_invites_caduca_idx on public.accompaniment_invites (expires_at);

-- ── Lo que cada lado enseña al otro ──────────────────────────────────────

create table public.accompaniment_sheets (
  relationship_id uuid not null
    references public.mentor_relationships (id) on delete cascade,
  author_user_id uuid not null references auth.users (id) on delete cascade,

  -- Sellado para la otra persona: `comparticion.ts`.
  encrypted_payload text not null,
  ephemeral_public_key text not null,
  nonce text not null,
  -- HMAC de lo que dice, con una clave que no sale del teléfono: así cada teléfono de quien la
  -- escribió sabe si lo que hay ya es lo suyo, sin poder abrirla. A la otra persona no se le da.
  content_hash text not null,
  updated_at timestamptz not null default now(),

  primary key (relationship_id, author_user_id),
  constraint accompaniment_sheets_encrypted_payload_tope
    check (octet_length(encrypted_payload) between 1 and 200000),
  constraint accompaniment_sheets_ephemeral_public_key_tope
    check (octet_length(ephemeral_public_key) between 1 and 200),
  constraint accompaniment_sheets_nonce_tope check (octet_length(nonce) between 1 and 200),
  constraint accompaniment_sheets_content_hash_tope
    check (octet_length(content_hash) between 1 and 200)
);

comment on table public.accompaniment_sheets is
  'Lo que cada una de las dos personas de un acompañamiento enseña a la otra, sellado para ella. '
  'Una hoja por lado, que se reemplaza entera. Se borran las dos al terminar.';

create index accompaniment_sheets_autor_idx on public.accompaniment_sheets (author_user_id);

create trigger accompaniment_sheets_updated_at before update on public.accompaniment_sheets
  for each row execute function public.fn_actualizar_updated_at();

do $$
declare
  v_tabla text;
begin
  foreach v_tabla in array array['accompaniment_invites', 'accompaniment_sheets'] loop
    -- Escriben las funciones de abajo, y también cuenta en el tope del día (0045).
    execute format(
      'create trigger %I before insert or update on public.%I
         for each row execute function public.fn_medir_lo_escrito()',
      v_tabla || '_medida', v_tabla);
    execute format('alter table public.%I enable row level security', v_tabla);
    execute format('alter table public.%I force row level security', v_tabla);
    -- Sin ninguna otra política: desde la aplicación no se leen ni se escriben.
    execute format(
      'create policy dispositivo_autorizado on public.%I as restrictive for all to authenticated
         using ((select public.fn_dispositivo_autorizado()))', v_tabla);
    execute format('revoke all on public.%I from anon, authenticated', v_tabla);
  end loop;
end
$$;

-- ── El acompañamiento ────────────────────────────────────────────────────

alter table public.mentor_relationships add column invite_id uuid;

comment on column public.mentor_relationships.invite_id is
  'La invitación de la que nació, si nació de una. Con ella, quien acompaña sabe en su teléfono '
  'de cuál de sus personas se trata; el servidor, no.';

-- La de la 0026, con la columna nueva entre lo que no se cambia.
create or replace function public.fn_proteger_mentoria()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.started_at := null;
    new.ended_at := null;
    new.invite_id := null;
    return new;
  end if;

  if (new.church_id, new.mentor_user_id, new.mentee_user_id, new.started_at, new.invite_id)
     is distinct from
     (old.church_id, old.mentor_user_id, old.mentee_user_id, old.started_at, old.invite_id) then
    raise insufficient_privilege using message = 'eso no se cambia desde la aplicación';
  end if;

  if new.status is distinct from old.status and not (
    (new.status = 'ended' and old.status in ('pending', 'active'))
    or (new.status in ('active', 'rejected') and old.status = 'pending'
        and new.mentor_user_id = (select auth.uid()))
  ) then
    raise insufficient_privilege using message = 'eso lo decide la otra persona';
  end if;
  if new.permissions is distinct from old.permissions
     and new.mentee_user_id <> (select auth.uid()) then
    raise insufficient_privilege using message = 'los permisos los da quien es acompañado';
  end if;

  if new.status = 'active' and old.status = 'pending' then
    new.started_at := now();
  end if;
  return new;
end
$$;

-- La de la 0026, y al final las hojas.
create or replace function public.fn_al_terminar_la_mentoria()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'UPDATE' then
    if new.status = 'active' then
      return null;
    end if;
  end if;
  update public.prayer_shares set revoked_at = now()
   where owner_user_id = old.mentee_user_id and revoked_at is null
     and shared_via = 'mentor' and shared_via_id = old.id;
  delete from public.accompaniment_sheets where relationship_id = old.id;
  return null;
end
$$;

-- La de la 0038, y al final los acompañamientos (decisión 9).
create or replace function public.fn_al_pedir_la_eliminacion()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.prayer_shares set revoked_at = now()
   where owner_user_id = new.user_id and revoked_at is null;
  perform public.fn_sacar_de_lecturas(new.user_id, null, null);
  update public.mentor_relationships set status = 'ended', ended_at = now()
   where status in ('pending', 'active')
     and new.user_id in (mentor_user_id, mentee_user_id);
  delete from public.accompaniment_invites where mentor_user_id = new.user_id;
  return null;
end
$$;

-- ── Invitar, mirar y aceptar ─────────────────────────────────────────────

/** El resumen de un código, o nada si no tiene forma de código. */
create function public.fn_resumen_de_codigo(p_codigo text)
returns bytea
language sql
immutable
set search_path = public, pg_temp
as $$
  select sha256(convert_to('acompanar/' || codigo, 'UTF8'))
    from public.fn_codigo_limpio(p_codigo) codigo
   where codigo ~ '^[A-HJKMNP-Z2-9]{8}$';
$$;

/** Si alguno de los dos ha dejado de recibir del otro. */
create function public.fn_se_han_separado(p_una uuid, p_otra uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.user_blocks
     where (user_id = p_una and blocked_user_id = p_otra)
        or (user_id = p_otra and blocked_user_id = p_una));
$$;

revoke all on function public.fn_resumen_de_codigo(text) from public, anon, authenticated;
revoke all on function public.fn_se_han_separado(uuid, uuid) from public, anon, authenticated;

/** Deja puesta una invitación. Repetirla con lo mismo no cambia nada. Devuelve hasta cuándo vale. */
create function public.invitar_a_acompanar(p_id uuid, p_codigo text, p_nombre text)
returns table (expires_at timestamptz)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  -- Abiertas a la vez. Nadie empieza a acompañar a tantas personas en una semana.
  c_abiertas constant integer := 20;
  v_yo uuid := public.fn_quien_llama();
  v_resumen bytea := public.fn_resumen_de_codigo(p_codigo);
  v_nombre text := left(public.fn_texto(p_nombre), 80);
  v_hasta timestamptz;
begin
  if not public.fn_puede_compartir(v_yo) then
    raise exception using errcode = 'PT403', message = 'compartir está suspendido';
  end if;
  if p_id is null or v_resumen is null or coalesce(v_nombre, '') = '' then
    raise exception using errcode = '22023', message = 'a esa invitación le falta algo';
  end if;

  -- De una en una: dos a la vez se saltarían la cuenta.
  perform pg_advisory_xact_lock(hashtextextended('accompaniment_invites:' || v_yo::text, 0));
  select expires_at into v_hasta from public.accompaniment_invites
   where id = p_id and mentor_user_id = v_yo and code_hash = v_resumen;
  if found then
    return query select v_hasta;
    return;
  end if;
  if (select count(*) from public.accompaniment_invites
       where mentor_user_id = v_yo and used_by is null and expires_at > now()) >= c_abiertas then
    raise exception using errcode = 'PT429', message = 'ya hay muchas invitaciones abiertas';
  end if;
  insert into public.accompaniment_invites (id, mentor_user_id, mentor_name, code_hash)
    values (p_id, v_yo, v_nombre, v_resumen)
    returning expires_at into v_hasta;
  return query select v_hasta;
exception
  when unique_violation then
    raise exception using errcode = 'PT409', message = 'ese código ya existe';
end
$$;

/** Quita una que nadie ha aceptado. Si ya no está, no pasa nada. */
create function public.retirar_invitacion(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  delete from public.accompaniment_invites
   where id = p_id and mentor_user_id = public.fn_quien_llama() and used_by is null;
end
$$;

/** Quién invita con ese código, antes de decidir. Vacío si no vale, sea por lo que sea. */
create function public.invitacion_por_codigo(p_codigo text)
returns table (mentor_name text, expires_at timestamptz, es_mia boolean)
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  c_al_dia constant integer := 60;
  v_yo uuid := public.fn_quien_llama();
  v_resumen bytea := public.fn_resumen_de_codigo(p_codigo);
begin
  if not public.fn_cabe_hoy(v_yo, 'codigo', 1, c_al_dia) then
    raise exception using errcode = 'PT429', message = 'demasiados códigos por hoy';
  end if;
  return query
    select i.mentor_name::text, i.expires_at, i.mentor_user_id = v_yo
      from public.accompaniment_invites i
     where i.code_hash = v_resumen and i.used_by is null and i.expires_at > now()
       and public.fn_puede_compartir(i.mentor_user_id)
       and not public.fn_se_han_separado(i.mentor_user_id, v_yo);
end
$$;

/**
 * Acepta que quien dio ese código le acompañe. Devuelve el acompañamiento, o nada si no vale.
 *
 * Si ya se lo había pedido por su iglesia, es ese mismo, que queda en marcha.
 */
create function public.aceptar_acompanamiento(p_codigo text)
returns table (id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  c_al_dia constant integer := 60;
  v_yo uuid := public.fn_quien_llama();
  v_resumen bytea := public.fn_resumen_de_codigo(p_codigo);
  v_invitacion public.accompaniment_invites;
  v_id uuid;
begin
  if not public.fn_cabe_hoy(v_yo, 'codigo', 1, c_al_dia) then
    raise exception using errcode = 'PT429', message = 'demasiados códigos por hoy';
  end if;
  select * into v_invitacion from public.accompaniment_invites
   where code_hash = v_resumen for update;
  if v_invitacion.id is null then
    return;
  end if;

  -- La respuesta se pudo perder por el camino. Si desde entonces terminó, no se vuelve a abrir.
  if v_invitacion.used_by = v_yo then
    return query select r.id from public.mentor_relationships r
     where r.invite_id = v_invitacion.id and r.mentee_user_id = v_yo and r.status = 'active';
    return;
  end if;

  if v_invitacion.used_by is not null
     or v_invitacion.expires_at <= now()
     or v_invitacion.mentor_user_id = v_yo
     or not public.fn_puede_compartir(v_invitacion.mentor_user_id)
     or public.fn_se_han_separado(v_invitacion.mentor_user_id, v_yo) then
    return;
  end if;

  update public.accompaniment_invites set used_by = v_yo, mentor_name = null
   where id = v_invitacion.id;
  insert into public.mentor_relationships as r
      (mentor_user_id, mentee_user_id, status, started_at, invite_id)
    values (v_invitacion.mentor_user_id, v_yo, 'active', now(), v_invitacion.id)
    on conflict (mentor_user_id, mentee_user_id) where status in ('pending', 'active')
    do update set status = 'active', started_at = coalesce(r.started_at, now()),
                  invite_id = excluded.invite_id
    returning r.id into v_id;
  return query select v_id;
end
$$;

-- ── Las hojas ────────────────────────────────────────────────────────────

/**
 * Los acompañamientos en marcha de quien pregunta, por los dos lados, con lo que la otra persona
 * le enseña y la clave con la que sellarle lo suyo.
 *
 * Los que ya no salen, terminaron. De quien tiene suspendido compartir no llega nada, y no se
 * dice por qué.
 */
create function public.mis_acompanamientos()
returns table (
  id uuid,
  soy_mentor boolean,
  otra_persona uuid,
  church_id uuid,
  invite_id uuid,
  started_at timestamptz,
  clave_publica text,
  hoja text,
  hoja_efimera text,
  hoja_nonce text,
  hoja_en timestamptz,
  mi_resumen text
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_yo uuid := public.fn_quien_llama();
begin
  return query
    select r.id, r.soy_mentor, r.otra, r.church_id,
           -- De qué invitación nació solo le sirve a quien la hizo.
           case when r.soy_mentor then r.invite_id end,
           r.started_at, claves.public_key,
           suya.encrypted_payload, suya.ephemeral_public_key, suya.nonce, suya.updated_at,
           mia.content_hash
      from (
        select m.id, m.church_id, m.invite_id, m.started_at,
               m.mentor_user_id = v_yo as soy_mentor,
               case when m.mentor_user_id = v_yo then m.mentee_user_id else m.mentor_user_id end
                 as otra
          from public.mentor_relationships m
         where m.status = 'active' and v_yo in (m.mentor_user_id, m.mentee_user_id)
      ) r
      left join public.user_sharing_keys claves on claves.user_id = r.otra
      left join public.accompaniment_sheets suya
        on suya.relationship_id = r.id and suya.author_user_id = r.otra
       and public.fn_puede_compartir(r.otra)
      left join public.accompaniment_sheets mia
        on mia.relationship_id = r.id and mia.author_user_id = v_yo
     order by r.started_at, r.id
     limit 500;
end
$$;

/** Pone la hoja de quien llama en lugar de la que hubiera. */
create function public.publicar_hoja(
  p_acompanamiento uuid,
  p_sobre text,
  p_efimera text,
  p_nonce text,
  p_resumen text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
  v_estado text;
begin
  if not public.fn_puede_compartir(v_yo) then
    raise exception using errcode = 'PT403', message = 'compartir está suspendido';
  end if;
  -- Sujeto hasta el final: si a la vez se termina, o se borra con las demás o no llega a entrar.
  select status into v_estado from public.mentor_relationships
   where id = p_acompanamiento and v_yo in (mentor_user_id, mentee_user_id)
   for share;
  if v_estado is null then
    raise exception using errcode = 'PT404', message = 'ese acompañamiento no está';
  end if;
  if v_estado <> 'active' then
    raise exception using errcode = 'PT410', message = 'ese acompañamiento no está en marcha';
  end if;
  insert into public.accompaniment_sheets
      (relationship_id, author_user_id, encrypted_payload, ephemeral_public_key, nonce, content_hash)
    values (p_acompanamiento, v_yo, p_sobre, p_efimera, p_nonce, p_resumen)
    on conflict (relationship_id, author_user_id) do update
      set encrypted_payload = excluded.encrypted_payload,
          ephemeral_public_key = excluded.ephemeral_public_key,
          nonce = excluded.nonce,
          content_hash = excluded.content_hash;
end
$$;

/** Deja de enseñar lo suyo sin terminar el acompañamiento. */
create function public.retirar_hoja(p_acompanamiento uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  delete from public.accompaniment_sheets
   where relationship_id = p_acompanamiento and author_user_id = public.fn_quien_llama();
end
$$;

-- ── Avisar de un abuso ───────────────────────────────────────────────────

alter table public.abuse_reports
  drop constraint abuse_reports_contenido_valido,
  add constraint abuse_reports_contenido_valido check (content_type in (
    'prayer', 'reading_thought', 'group_reading', 'accompaniment',
    'church', 'church_group', 'church_event', 'sermon')),
  drop constraint abuse_reports_motivo_valido,
  add constraint abuse_reports_motivo_valido check (reason in (
    'harassment', 'control', 'hate', 'sexual', 'privacy', 'fraud', 'other'));

comment on column public.abuse_reports.content_type is
  'De qué se avisa: una oración, un pensamiento o el título de una lectura en grupo, o un '
  'acompañamiento; o una iglesia, un grupo, un evento o un sermón, y entonces `shared_via_id` es '
  'la iglesia.';

/**
 * Avisa de la otra persona de un acompañamiento, esté como esté. De quién es lo pone el servidor.
 *
 * Con `p_dejar_de_recibir` también se termina, y ninguno de los dos vuelve a llegar al otro.
 */
create function public.avisar_de_acompanamiento(
  p_acompanamiento uuid,
  p_motivo text,
  p_dejar_de_recibir boolean default true
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
  v_otra uuid;
begin
  select case when mentor_user_id = v_yo then mentee_user_id else mentor_user_id end into v_otra
    from public.mentor_relationships
   where id = p_acompanamiento and v_yo in (mentor_user_id, mentee_user_id);
  if v_otra is null then
    raise exception using errcode = 'PT404', message = 'ese acompañamiento no está';
  end if;

  insert into public.abuse_reports as a
      (reporter_user_id, reported_user_id, content_type, prayer_id, shared_via, shared_via_id, reason)
    values (v_yo, v_otra, 'accompaniment', p_acompanamiento, 'mentor', p_acompanamiento, p_motivo)
    -- Si se vuelve a avisar es que algo ha pasado: se mira otra vez.
    on conflict (reporter_user_id, prayer_id) do update
      set reason = excluded.reason, reviewed_at = null;

  if p_dejar_de_recibir then
    perform public.fn_dejar_de_recibir_de(v_yo, v_otra);
  end if;
end
$$;

/** Dejar de recibir de la otra persona, sin avisar de nada. Termina lo que haya entre las dos. */
create function public.dejar_de_recibir_de_acompanamiento(p_acompanamiento uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
  v_otra uuid;
begin
  select case when mentor_user_id = v_yo then mentee_user_id else mentor_user_id end into v_otra
    from public.mentor_relationships
   where id = p_acompanamiento and v_yo in (mentor_user_id, mentee_user_id);
  if v_otra is null then
    raise exception using errcode = 'PT404', message = 'ese acompañamiento no está';
  end if;
  perform public.fn_dejar_de_recibir_de(v_yo, v_otra);
end
$$;

do $$
declare
  v_funcion text;
begin
  foreach v_funcion in array array[
    'invitar_a_acompanar(uuid, text, text)',
    'retirar_invitacion(uuid)',
    'invitacion_por_codigo(text)',
    'aceptar_acompanamiento(text)',
    'mis_acompanamientos()',
    'publicar_hoja(uuid, text, text, text, text)',
    'retirar_hoja(uuid)',
    'avisar_de_acompanamiento(uuid, text, boolean)',
    'dejar_de_recibir_de_acompanamiento(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', v_funcion);
    execute format('grant execute on function public.%s to authenticated', v_funcion);
  end loop;
end
$$;

-- ── Lo que ya no hace falta guardar ──────────────────────────────────────

-- La de la 0038, y al final las invitaciones que ya no valen.
create or replace function public.fn_limpiar_comparticiones()
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  update public.prayer_shares set revoked_at = now()
   where revoked_at is null and expires_at <= now();
  delete from public.prayer_shares where revoked_at < now() - interval '30 days';
  -- Lo revisado se guarda un año, por si se repite. Lo que nadie ha mirado, no se borra.
  delete from public.abuse_reports where reviewed_at < now() - interval '1 year';
  delete from public.ai_response_reports where reviewed_at < now() - interval '1 year';
  delete from public.group_reading_thoughts where revoked_at < now() - interval '30 days';
  delete from public.group_reading_members where left_at < now() - interval '30 days';
  -- Las retiradas, y las que se cerraron porque no quedaba nadie. Si alguien avisó del título,
  -- espera a que se mire: el aviso no lo lleva.
  delete from public.group_readings r
   where (r.deleted_at < now() - interval '30 days'
          or (r.finished_at < now() - interval '30 days'
              and not exists (select 1 from public.group_reading_members m
                               where m.reading_id = r.id and m.left_at is null)))
     and not exists (
       select 1 from public.abuse_reports a
        where a.prayer_id = r.id and a.content_type = 'group_reading' and a.reviewed_at is null);
  delete from public.accompaniment_invites where expires_at < now();
$$;

-- ───────────────────────────────────────────────────────────
-- 0048_finanzas.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0048 — Mis finanzas (Documento 12).
--
-- Lo que entra y lo que sale, dónde está el dinero, el presupuesto, los pagos, las deudas, lo
-- que se ahorra y lo que se da.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Una tabla, cifrada entera, y ninguna columna suelta**, como en la 0046 y la 0047. Ni el
--    valor, ni la fecha, ni qué es cada fila: una columna `clase` diría quién tiene deudas y
--    cuántas, y una de categoría, quién diezma. Nada del servidor necesita saberlo: las cuentas
--    las hace el teléfono, y avisa el teléfono.
--
-- 2. **Una fila por cosa, y no una hoja por mes.** Un movimiento apuntado en un teléfono y otro
--    en el otro son dos filas y no un desacuerdo. A cambio son muchas filas pequeñas: solo se
--    baja lo que cambia, y en el teléfono solo se abre lo que ha cambiado.
--
-- 3. **La iglesia no ve nada de esto.** No hay política para el liderazgo, y no debe añadirse
--    ninguna: cuánto diezma, ofrenda o dona alguien es suyo. Tampoco una suma, ni un «sí o no».
--
-- 4. **La foto de una factura es un archivo privado como los demás** (0016): se cifra en el
--    teléfono y va a la carpeta de su dueño. Solo hace falta que `private_media` admita de qué es.
--
-- 5. **Un tipo de aviso más, para poder apagarlo aparte.** Quien quiere que le recuerden las
--    citas puede no querer que le recuerden los pagos.
--
-- Compatible con las versiones anteriores de la aplicación: no conocen la tabla, y lo que se
-- relaja en las otras dos no les quita nada.
--
-- Reversión: `drop table public.finance_records`, que borra las finanzas de todos; borrar las
-- fichas de `private_media` con origen `finance` y sus archivos; quitar `finanzas` de lo apagado
-- en `user_settings`; y volver a poner las dos restricciones como estaban en la 0016 y la 0035.

create table public.finance_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,

  -- Una cuenta, un movimiento, un pago fijo, un presupuesto, una deuda, un ahorro o los ajustes.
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

  constraint finance_records_payload_no_vacio check (length(encrypted_payload) > 0),
  constraint finance_records_nonce_no_vacio check (length(nonce) > 0),
  constraint finance_records_version_positiva check (version >= 1),
  constraint finance_records_encrypted_payload_tope
    check (octet_length(encrypted_payload) <= 2000000),
  constraint finance_records_nonce_tope check (octet_length(nonce) <= 4000),
  constraint finance_records_content_hash_tope check (octet_length(content_hash) <= 4000)
);

comment on table public.finance_records is
  'Las finanzas de cada persona: cuentas, movimientos, pagos, presupuestos, deudas y ahorros. '
  'Cifrado entero, también qué es cada fila. Solo lo lee su dueño: ni su iglesia, ni quien le '
  'acompaña, ni la empresa.';

create index finance_records_user_revision_idx on public.finance_records (user_id, sync_revision);
create index finance_records_papelera_idx
  on public.finance_records (deleted_at) where deleted_at is not null;

create trigger finance_records_updated_at before update on public.finance_records
  for each row execute function public.fn_actualizar_updated_at();
create trigger finance_records_version before update on public.finance_records
  for each row execute function public.fn_incrementar_version();
create trigger finance_records_sync_log before insert or update on public.finance_records
  for each row execute function public.fn_registrar_cambio_sincronizacion();
create trigger finance_records_medida before insert or update on public.finance_records
  for each row execute function public.fn_medir_lo_escrito();
create trigger finance_records_papelera before insert or update on public.finance_records
  for each row execute function public.fn_fechar_papelera();
create trigger finance_records_purga after delete on public.finance_records
  for each row execute function public.fn_anotar_purga();

alter table public.finance_records enable row level security;
alter table public.finance_records force row level security;

create policy finance_records_lectura_propia on public.finance_records
  for select using (user_id = (select auth.uid()));
create policy finance_records_insercion_propia on public.finance_records
  for insert with check (user_id = (select auth.uid()));
create policy finance_records_actualizacion_propia on public.finance_records
  for update using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy dispositivo_autorizado on public.finance_records
  as restrictive for all to authenticated
  using ((select public.fn_dispositivo_autorizado()));

revoke all on public.finance_records from anon, authenticated;
grant select, insert, update on public.finance_records to authenticated;

-- ── La foto de un recibo ─────────────────────────────────────────────────

-- Las de antes ya cumplían la lista corta, así que cumplen la larga.
alter table public.private_media drop constraint private_media_origen_valido;
alter table public.private_media
  add constraint private_media_origen_valido check (
    owner_type in ('journal', 'prayer', 'memorial', 'sermon_note', 'finance')
  );

-- ── Apagar los avisos de los pagos ───────────────────────────────────────

alter table public.user_settings drop constraint user_settings_apagados_validos;
alter table public.user_settings
  add constraint user_settings_apagados_validos
    check (
      muted_notification_categories <@ array[
        'habito', 'oracion', 'devocional', 'lectura', 'sermon', 'agenda', 'finanzas',
        'evento', 'iglesia', 'respaldo', 'resumen', 'promocional'
      ]::text[]
      and array_position(muted_notification_categories, null) is null
      and cardinality(muted_notification_categories) <= 12
    );

-- ───────────────────────────────────────────────────────────
-- 0049_planes_en_grupo.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0049 — Planes guiados en grupo, y el objetivo de cada semana (Documentos 8 y 12).
--
-- Un grupo puede seguir junto uno de los planes que trae la aplicación, con su lectura, su
-- reflexión, su oración y su acción de cada día. Y cada semana puede tener un objetivo: el del
-- plan, o el que ponga quien organiza.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **De un plan guiado se guarda su número y nada más.** Lo que dice cada día está en la
--    aplicación, en el idioma de cada persona. `readings` lleva igualmente sus capítulos: una
--    versión que no conozca ese plan sigue pudiendo leer con el grupo. El plan que alguien sigue
--    por su cuenta no pasa por aquí: va cifrado en su inscripción.
--
-- 2. **El objetivo de una semana va en claro, como el título.** Lo pone quien organiza y es del
--    grupo, no de una persona. Pero lo ve **solo quien participa**: ni la iglesia, ni quien la
--    lidera. Sin él vale el del plan, que no está aquí: en la tabla solo hay los que se cambian.
--
-- 3. **Una semana son siete lecturas en un plan guiado y, en los demás, las que se leen en una
--    semana.** Es de lectura y no de calendario: un descanso no se come un objetivo. Qué días se
--    lee y cuántas lecturas hay no cambian después de creada, así que tampoco qué semana es cuál.
--    La misma cuenta que `models/guia.ts`: cambian juntas.
--
-- 4. **Haberlo cumplido se guarda como lo leído** (0038): solo si se comparte el avance, y se
--    borra al dejar de compartirlo o al salir. No lleva fecha. Quien no aparece puede no haberlo
--    hecho, no haberlo dicho o no compartirlo, y no se distingue.
--
-- 5. **De un objetivo se puede avisar.** Se lee de otra persona sin que lo haya sellado, igual que
--    el título. Se apunta quién lo escribió, y no se enseña. Quitarlo deja la fila treinta días, o
--    hasta que se mire el aviso: borrarlo deprisa no puede impedirlo.
--
-- Compatible con las versiones anteriores de la aplicación: `crear_lectura_en_grupo` admite lo
-- mismo que antes, y las fichas llevan dos columnas más que las viejas no miran. La nueva, sin esta
-- migración, lee en grupo como hasta ahora: no ofrece objetivos, y al proponer un plan guiado dice
-- que todavía no está disponible.
--
-- Reversión: borrar las dos tablas, las funciones y los disparadores nuevos; volver a crear
-- `fn_fichas_de_lectura`, `lecturas_en_grupo` y `lectura_por_codigo` como en la 0044,
-- `crear_lectura_en_grupo` como en la 0038 y `fn_limpiar_comparticiones` como en la 0047; quitar
-- `guide_number`; y sacar `group_goal` de los avisos. Las lecturas en grupo siguen, por capítulos.

-- ── Qué plan es ──────────────────────────────────────────────────────────

alter table public.group_readings
  add column guide_number smallint,
  add constraint group_readings_guia_valida check (guide_number between 1 and 999);

comment on column public.group_readings.guide_number is
  'Cuál de los planes que trae la aplicación se lee, si es uno de ellos. Lo que dice cada día no '
  'está en el servidor.';

grant select (guide_number) on public.group_readings to authenticated;

/** Cuántas semanas tiene. Los días sueltos del final van con la última. */
create function public.fn_semanas_de_lectura(p_lecturas integer, p_guia smallint, p_dias smallint[])
returns integer
language sql
immutable
set search_path = public, pg_temp
as $$
  select greatest(1, round(p_lecturas::numeric
                           / case when p_guia is null then cardinality(p_dias) else 7 end))::integer;
$$;

revoke all on function public.fn_semanas_de_lectura(integer, smallint, smallint[])
  from public, anon, authenticated;

-- ── Los objetivos, y quién los ha cumplido ───────────────────────────────

create table public.group_reading_goals (
  id uuid primary key default gen_random_uuid(),
  reading_id uuid not null references public.group_readings (id) on delete cascade,
  -- Cuál es, contando desde 1.
  week smallint not null,
  goal text not null,
  author_user_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,

  constraint group_reading_goals_uno_por_semana unique (reading_id, week),
  constraint group_reading_goals_semana_valida check (week between 1 and 1189),
  constraint group_reading_goals_texto_valido
    check (length(trim(goal)) between 1 and 200 and length(goal) <= 200)
);

create index group_reading_goals_author_idx on public.group_reading_goals (author_user_id);

comment on table public.group_reading_goals is
  'Lo que quien organiza propone al grupo para una semana, en vez de lo del plan. Lo ve solo quien '
  'participa: ni la iglesia ni quien la lidera.';
comment on column public.group_reading_goals.author_user_id is
  'De quién es, por si se avisa. La columna no se puede leer.';

create table public.group_reading_goal_marks (
  reading_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  week smallint not null,

  primary key (reading_id, user_id, week),
  constraint group_reading_goal_marks_de_quien_participa
    foreign key (reading_id, user_id)
    references public.group_reading_members (reading_id, user_id) on delete cascade,
  constraint group_reading_goal_marks_semana_valida check (week between 1 and 1189)
);

create index group_reading_goal_marks_semana_idx
  on public.group_reading_goal_marks (reading_id, week);
create index group_reading_goal_marks_user_idx on public.group_reading_goal_marks (user_id);

comment on table public.group_reading_goal_marks is
  'Quién ha dicho que cumplió el objetivo de una semana, y comparte su avance. De los demás no se '
  'sabe nada, y se borra al dejar de compartirlo.';

create trigger group_reading_goals_updated_at before update on public.group_reading_goals
  for each row execute function public.fn_actualizar_updated_at();

do $$
declare
  v_tabla text;
begin
  foreach v_tabla in array array['group_reading_goals', 'group_reading_goal_marks'] loop
    -- Escriben las funciones de abajo, y también cuenta en el tope del día (0045).
    execute format(
      'create trigger %I before insert or update on public.%I
         for each row execute function public.fn_medir_lo_escrito()',
      v_tabla || '_medida', v_tabla);
    execute format('alter table public.%I enable row level security', v_tabla);
    execute format('alter table public.%I force row level security', v_tabla);
    execute format('revoke all on public.%I from anon, authenticated', v_tabla);
    execute format(
      'create policy dispositivo_autorizado on public.%I as restrictive for all to authenticated
         using ((select public.fn_dispositivo_autorizado()))', v_tabla);
  end loop;
end
$$;

create policy group_reading_goals_lectura on public.group_reading_goals
  for select using (deleted_at is null and public.fn_participa_en_lectura(reading_id));
create policy group_reading_goal_marks_lectura on public.group_reading_goal_marks
  for select using (
    public.fn_participa_en_lectura(reading_id)
    and not exists (
      select 1 from public.user_blocks b
       where b.user_id = (select auth.uid())
         and b.blocked_user_id = group_reading_goal_marks.user_id)
  );

-- Quién lo escribió no se lee en la tabla.
grant select (id, reading_id, week, goal, created_at, updated_at, deleted_at)
  on public.group_reading_goals to authenticated;
grant select on public.group_reading_goal_marks to authenticated;

/** Al salir, y al dejar de compartir el avance por donde sea: lo cumplido deja de estar. */
create function public.fn_al_dejar_de_contar_lo_cumplido()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  delete from public.group_reading_goal_marks
   where reading_id = old.reading_id and user_id = old.user_id;
  return null;
end
$$;

create trigger group_reading_members_objetivos
  after update on public.group_reading_members
  for each row when ((old.left_at is null and new.left_at is not null)
                     or (old.shares_progress and not new.shares_progress))
  execute function public.fn_al_dejar_de_contar_lo_cumplido();

create function public.fn_al_retirar_los_objetivos()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  delete from public.group_reading_goal_marks where reading_id = new.id;
  return null;
end
$$;

create trigger group_readings_al_retirar_objetivos
  after update of deleted_at on public.group_readings
  for each row when (old.deleted_at is null and new.deleted_at is not null)
  execute function public.fn_al_retirar_los_objetivos();

revoke all on function public.fn_al_dejar_de_contar_lo_cumplido() from public, anon, authenticated;
revoke all on function public.fn_al_retirar_los_objetivos() from public, anon, authenticated;

-- ── Las fichas, con su plan y sus objetivos ──────────────────────────────

-- Cambia lo que devuelven, y para eso hay que volver a crearlas.
drop function public.lecturas_en_grupo();
drop function public.lectura_por_codigo(text);
drop function public.fn_fichas_de_lectura(uuid[]);
drop function public.crear_lectura_en_grupo(
  uuid, text, uuid, uuid, text, text[], date, smallint[], boolean);

-- La de la 0044, con dos columnas más.
create function public.fn_fichas_de_lectura(p_lecturas uuid[])
returns table (
  id uuid,
  church_id uuid,
  group_id uuid,
  audience text,
  organizer_user_id uuid,
  title text,
  readings text[],
  starts_on date,
  weekdays smallint[],
  pauses jsonb,
  status text,
  created_at timestamptz,
  finished_at timestamptz,
  join_code text,
  people integer,
  participates boolean,
  shares_progress boolean,
  can_remove boolean,
  guide_number smallint,
  goals jsonb
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select r.id, r.church_id, r.group_id, r.audience, r.organizer_user_id, r.title, r.readings,
         r.starts_on, r.weekdays, r.pauses, r.status, r.created_at, r.finished_at,
         case when yo.user_id is not null then r.join_code end,
         (select count(*) from public.group_reading_members m
           where m.reading_id = r.id and m.left_at is null)::integer,
         yo.user_id is not null,
         coalesce(yo.shares_progress, false),
         coalesce(r.organizer_user_id = auth.uid(), false)
           or public.fn_lleva_la_iglesia(auth.uid(), r.church_id),
         r.guide_number,
         -- A quien no participa no se le dice ni que los hay.
         case when yo.user_id is null then '[]'::jsonb else coalesce((
           select jsonb_agg(jsonb_build_object('id', o.id, 'week', o.week, 'goal', o.goal)
                            order by o.week)
             from public.group_reading_goals o
            where o.reading_id = r.id and o.deleted_at is null), '[]'::jsonb) end
    from public.group_readings r
    left join public.group_reading_members yo
      on yo.reading_id = r.id and yo.user_id = auth.uid() and yo.left_at is null
   where r.id = any (p_lecturas) and r.deleted_at is null
   order by yo.user_id is null, r.status, r.created_at desc;
$$;

revoke all on function public.fn_fichas_de_lectura(uuid[]) from public, anon, authenticated;

-- La de la 0044.
create function public.lecturas_en_grupo()
returns table (
  id uuid,
  church_id uuid,
  group_id uuid,
  audience text,
  organizer_user_id uuid,
  title text,
  readings text[],
  starts_on date,
  weekdays smallint[],
  pauses jsonb,
  status text,
  created_at timestamptz,
  finished_at timestamptz,
  join_code text,
  people integer,
  participates boolean,
  shares_progress boolean,
  can_remove boolean,
  guide_number smallint,
  goals jsonb
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_yo uuid := public.fn_quien_llama();
begin
  return query
    select f.* from public.fn_fichas_de_lectura(array(
      select r.id
        from public.group_readings r
        left join public.group_reading_members m
          on m.reading_id = r.id and m.user_id = v_yo and m.left_at is null
       where r.deleted_at is null
         and r.church_id in (
           select i.church_id from public.church_memberships i
            where i.user_id = v_yo and i.membership_status = 'active')
         and (
           m.user_id is not null
           or (r.status = 'active' and (
             public.fn_lleva_la_iglesia(v_yo, r.church_id)
             or (
               public.fn_iglesia_en_marcha(r.church_id)
               and (r.audience = 'church'
                or exists (
                  select 1 from public.church_groups g
                   where g.id = r.group_id and g.status = 'active'
                     and public.fn_pertenece_al_grupo(g.id)))
               and not exists (
                 select 1 from public.user_blocks b
                  where b.user_id = v_yo
                    and b.blocked_user_id in (r.organizer_user_id, r.title_author_user_id))
             )
           ))
         )
       order by m.user_id is null, r.status, r.created_at desc
       limit 60
    )) f;
end
$$;

-- La de la 0044.
create function public.lectura_por_codigo(p_codigo text)
returns table (
  belongs boolean,
  church_name text,
  church_slug text,
  id uuid,
  church_id uuid,
  group_id uuid,
  audience text,
  organizer_user_id uuid,
  title text,
  readings text[],
  starts_on date,
  weekdays smallint[],
  pauses jsonb,
  status text,
  created_at timestamptz,
  finished_at timestamptz,
  join_code text,
  people integer,
  participates boolean,
  shares_progress boolean,
  can_remove boolean,
  guide_number smallint,
  goals jsonb
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  c_fallos_al_dia constant integer := 20;
  v_yo uuid := public.fn_quien_llama();
  v_hoy date := (now() at time zone 'utc')::date;
  v_codigo text := public.fn_codigo_limpio(p_codigo);
  v_lectura uuid;
  v_iglesia public.churches;
begin
  -- Muchos a la vez cuentan uno detrás de otro.
  perform pg_advisory_xact_lock(hashtextextended('reading_code_attempts:' || v_yo::text, 0));
  if exists (select 1 from public.reading_code_attempts a
              where a.user_id = v_yo and a.attempt_date = v_hoy
                and a.failed_count >= c_fallos_al_dia) then
    raise exception using errcode = 'PT429', message = 'demasiados códigos por hoy';
  end if;

  select r.id into v_lectura from public.group_readings r
   where r.join_code = v_codigo and r.deleted_at is null
     and (public.fn_iglesia_en_marcha(r.church_id) or public.fn_participa_en_lectura(r.id));
  if v_lectura is null then
    insert into public.reading_code_attempts as a (user_id, attempt_date, failed_count)
      values (v_yo, v_hoy, 1)
      on conflict (user_id) do update
        set failed_count = case when a.attempt_date = v_hoy then a.failed_count + 1 else 1 end,
            sent_count = case when a.attempt_date = v_hoy then a.sent_count else 0 end,
            attempt_date = v_hoy;
    return;
  end if;

  select i.* into v_iglesia from public.churches i
    join public.group_readings r on r.church_id = i.id where r.id = v_lectura;
  if not public.fn_es_miembro_activo(v_iglesia.id) then
    belongs := false;
    church_name := v_iglesia.name;
    church_slug := v_iglesia.slug;
    return next;
    return;
  end if;
  return query
    select true, v_iglesia.name::text, v_iglesia.slug::text, f.*
      from public.fn_fichas_de_lectura(array[v_lectura]) f;
end
$$;

-- La de la 0038, y además qué plan guiado es, si es uno.
create function public.crear_lectura_en_grupo(
  p_id uuid,
  p_alcance text,
  p_iglesia uuid,
  p_grupo uuid,
  p_titulo text,
  p_lecturas text[],
  p_empieza date,
  p_dias smallint[],
  p_comparto boolean default false,
  p_guia smallint default null
)
returns table (id uuid, join_code text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  -- Sin las que se confunden. Son 31.
  c_letras constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_yo uuid := public.fn_quien_llama();
  v_hoy date := (now() at time zone 'utc')::date;
  v_iglesia uuid := p_iglesia;
  v_codigo text;
  v_azar bytea;
begin
  -- De una en una por persona: contando a la vez, dos no se verían.
  perform pg_advisory_xact_lock(hashtextextended('group_readings:' || v_yo::text, 0));

  -- Antes que lo demás: la que ya entró no se rechaza por repetirla.
  return query select r.id, r.join_code::text from public.group_readings r
    where r.id = p_id and r.organizer_user_id = v_yo and r.deleted_at is null;
  if found then
    return;
  end if;

  if not public.fn_puede_compartir(v_yo) then
    raise exception using errcode = 'PT403', message = 'compartir está suspendido';
  end if;
  if p_alcance = 'group' then
    select g.church_id into v_iglesia from public.church_groups g where g.id = p_grupo;
  end if;
  if not public.fn_esta_donde_se_lee(v_yo, v_iglesia, p_grupo)
     or (p_alcance = 'church' and not public.fn_lidera_iglesia(v_iglesia)) then
    raise insufficient_privilege using message = 'ahí no se puede proponer una lectura';
  end if;
  -- Diez en marcha. Y veinte al día, también las que ya se hayan retirado: si no, empezar y
  -- retirar sin parar llenaría la tabla.
  if (select count(*) >= 10 from public.group_readings r
       where r.organizer_user_id = v_yo and r.status = 'active' and r.deleted_at is null)
     or (select count(*) >= 20 from public.group_readings r
          where r.title_author_user_id = v_yo and r.created_at > now() - interval '1 day') then
    raise exception using errcode = 'PT429', message = 'ya se han propuesto muchas';
  end if;
  -- El día es el del teléfono, y un año a cada lado: hay quien ya va por la mitad.
  if p_empieza is null or p_empieza not between v_hoy - 366 and v_hoy + 366 then
    raise exception using errcode = '22023', message = 'esa fecha no vale';
  end if;

  if p_alcance = 'invited' then
    loop
      -- Aleatorio del bueno, y sin depender de en qué esquema esté `pgcrypto`. Se saltan los
      -- dos octetos que en un UUID llevan bits fijos.
      v_azar := uuid_send(gen_random_uuid());
      select string_agg(substr(c_letras, 1 + get_byte(v_azar, sitio) % 31, 1), '')
        into v_codigo from unnest(array[0, 1, 2, 3, 4, 5, 9, 10]) sitio;
      exit when not exists (select 1 from public.group_readings r where r.join_code = v_codigo);
    end loop;
  end if;

  insert into public.group_readings
      (id, church_id, group_id, audience, organizer_user_id, title, title_author_user_id,
       readings, starts_on, weekdays, join_code, guide_number)
    values (p_id, v_iglesia, p_grupo, p_alcance, v_yo, trim(p_titulo), v_yo,
            p_lecturas, p_empieza,
            -- En orden, vengan como vengan. Lo que no sea un día lo rechaza la tabla.
            (select array_agg(distinct dia order by dia) from unnest(p_dias) dia), v_codigo,
            p_guia);
  insert into public.group_reading_members (reading_id, user_id, shares_progress)
    values (p_id, v_yo, coalesce(p_comparto, false));

  return query select p_id, v_codigo;
end
$$;

-- ── El objetivo de una semana ────────────────────────────────────────────

/** Lo cambia quien organiza. Sin texto se quita, y vuelve a valer el del plan. */
create function public.poner_objetivo(p_lectura uuid, p_semana integer, p_texto text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
  v_lectura public.group_readings := public.fn_lectura_que_organizo(p_lectura);
  v_texto text := nullif(trim(p_texto), '');
begin
  if coalesce(p_semana not between 1 and public.fn_semanas_de_lectura(
       cardinality(v_lectura.readings), v_lectura.guide_number, v_lectura.weekdays), true) then
    raise exception using errcode = '22023', message = 'esa semana no es de este plan';
  end if;
  -- Quitar se puede siempre: no añade nada.
  if v_texto is null then
    update public.group_reading_goals set deleted_at = now()
     where reading_id = p_lectura and week = p_semana and deleted_at is null;
    return;
  end if;
  if not public.fn_puede_compartir(v_yo) or not public.fn_iglesia_en_marcha(v_lectura.church_id) then
    raise exception using errcode = 'PT403', message = 'compartir está suspendido';
  end if;
  if v_lectura.status <> 'active' then
    raise exception using errcode = 'PT410', message = 'esa lectura ya terminó';
  end if;
  insert into public.group_reading_goals as o (reading_id, week, goal, author_user_id)
    values (p_lectura, p_semana, v_texto, v_yo)
    on conflict on constraint group_reading_goals_uno_por_semana do update
      set goal = excluded.goal, author_user_id = excluded.author_user_id, deleted_at = null
      -- Repetir el que ya había no lo hace suyo.
      where o.goal is distinct from excluded.goal or o.deleted_at is not null;
end
$$;

/** Apunta varias a la vez. La que ya estaba, está. */
create function public.marcar_objetivos(p_lectura uuid, p_semanas integer[])
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
  v_comparto boolean;
  v_semanas integer;
begin
  -- Se bloquea su sitio: quien sale o deja de compartir a la vez no puede dejar nada detrás.
  select m.shares_progress,
         public.fn_semanas_de_lectura(cardinality(r.readings), r.guide_number, r.weekdays)
    into v_comparto, v_semanas
    from public.group_reading_members m join public.group_readings r on r.id = m.reading_id
   where m.reading_id = p_lectura and m.user_id = v_yo
     and m.left_at is null and r.deleted_at is null
     for no key update of m;
  if not found then
    raise exception using errcode = 'PT404', message = 'esa lectura no está';
  end if;
  if not v_comparto then
    raise exception using errcode = 'PT412', message = 'el avance no se comparte';
  end if;
  if coalesce(cardinality(p_semanas) > 1189, true)
     or exists (select 1 from unnest(p_semanas) una
                 where coalesce(una not between 1 and v_semanas, true)) then
    raise exception using errcode = '22023', message = 'esas semanas no son de este plan';
  end if;
  insert into public.group_reading_goal_marks (reading_id, user_id, week)
    select distinct p_lectura, v_yo, una from unnest(p_semanas) una
    on conflict do nothing;
end
$$;

/** Se puede siempre, y repetirlo no es un error. */
create function public.desmarcar_objetivo(p_lectura uuid, p_semana integer)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  delete from public.group_reading_goal_marks
   where reading_id = p_lectura and user_id = public.fn_quien_llama() and week = p_semana;
end
$$;

-- ── Avisar de un objetivo ────────────────────────────────────────────────

alter table public.abuse_reports
  drop constraint abuse_reports_contenido_valido,
  add constraint abuse_reports_contenido_valido check (content_type in (
    'prayer', 'reading_thought', 'group_reading', 'group_goal', 'accompaniment',
    'church', 'church_group', 'church_event', 'sermon'));

comment on column public.abuse_reports.content_type is
  'De qué se avisa: una oración; un pensamiento, el título o el objetivo de una semana de una '
  'lectura en grupo; un acompañamiento; o una iglesia, un grupo, un evento o un sermón, y entonces '
  '`shared_via_id` es la iglesia.';

/** Quien participa. También si ya se ha quitado: quitarlo deprisa no puede impedirlo. */
create function public.avisar_de_objetivo(p_objetivo uuid, p_motivo text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
  v_de uuid;
  v_lectura uuid;
begin
  select o.author_user_id, o.reading_id into v_de, v_lectura
    from public.group_reading_goals o
   where o.id = p_objetivo and public.fn_participa_en_lectura(o.reading_id);
  if v_de is null or v_de = v_yo then
    raise exception using errcode = 'PT404', message = 'eso ya no está';
  end if;
  insert into public.abuse_reports as a
      (reporter_user_id, reported_user_id, content_type, prayer_id, shared_via, shared_via_id, reason)
    values (v_yo, v_de, 'group_goal', p_objetivo, 'reading', v_lectura, p_motivo)
    -- Si lo ha cambiado otra persona, el aviso es de ella y está por mirar.
    on conflict (reporter_user_id, prayer_id) do update
      set reason = excluded.reason, reported_user_id = excluded.reported_user_id,
          reviewed_at = case when a.reported_user_id = excluded.reported_user_id
                             then a.reviewed_at end;
end
$$;

-- ── Lo que ya no hace falta guardar ──────────────────────────────────────

-- La de la 0047, y además los objetivos que se quitaron.
create or replace function public.fn_limpiar_comparticiones()
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  update public.prayer_shares set revoked_at = now()
   where revoked_at is null and expires_at <= now();
  delete from public.prayer_shares where revoked_at < now() - interval '30 days';
  -- Lo revisado se guarda un año, por si se repite. Lo que nadie ha mirado, no se borra.
  delete from public.abuse_reports where reviewed_at < now() - interval '1 year';
  delete from public.ai_response_reports where reviewed_at < now() - interval '1 year';
  delete from public.group_reading_thoughts where revoked_at < now() - interval '30 days';
  delete from public.group_reading_members where left_at < now() - interval '30 days';
  delete from public.group_reading_goals o
   where o.deleted_at < now() - interval '30 days'
     and not exists (
       select 1 from public.abuse_reports a
        where a.prayer_id = o.id and a.content_type = 'group_goal' and a.reviewed_at is null);
  -- Las retiradas, y las que se cerraron porque no quedaba nadie. Si alguien avisó del título o
  -- de un objetivo, espera a que se mire: el aviso no lo lleva.
  delete from public.group_readings r
   where (r.deleted_at < now() - interval '30 days'
          or (r.finished_at < now() - interval '30 days'
              and not exists (select 1 from public.group_reading_members m
                               where m.reading_id = r.id and m.left_at is null)))
     and not exists (
       select 1 from public.abuse_reports a
        where a.content_type in ('group_reading', 'group_goal') and a.reviewed_at is null
          and (a.prayer_id = r.id or a.shared_via_id = r.id));
  delete from public.accompaniment_invites where expires_at < now();
$$;

-- ── Quién puede llamarlas ────────────────────────────────────────────────

do $$
declare
  v_funcion text;
begin
  foreach v_funcion in array array[
    'crear_lectura_en_grupo(uuid, text, uuid, uuid, text, text[], date, smallint[], boolean, smallint)',
    'lecturas_en_grupo()',
    'lectura_por_codigo(text)',
    'poner_objetivo(uuid, integer, text)',
    'marcar_objetivos(uuid, integer[])',
    'desmarcar_objetivo(uuid, integer)',
    'avisar_de_objetivo(uuid, text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', v_funcion);
    execute format('grant execute on function public.%s to authenticated', v_funcion);
  end loop;
end
$$;

-- ───────────────────────────────────────────────────────────
-- 0050_planes_sin_iglesia.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0050 — Hacer un plan juntos sin estar en ninguna iglesia (Documentos 8 y 12).
--
-- Un matrimonio, una familia o unos amigos siguen el mismo plan con un código. Hasta ahora hacía
-- falta que todos fueran de la misma iglesia, y que esa iglesia estuviera en la aplicación.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Es una lectura con invitación como las que ya había, y sin iglesia.** No un alcance nuevo:
--    entrar con un código, compartir el avance o no, el objetivo de la semana y lo que cada cual
--    se lleva son lo mismo. Sin iglesia solo puede ser de invitación.
--
-- 2. **Cada persona dice cómo quiere que la vean, y lo dice en cada una.** En una iglesia el nombre
--    es el que se tiene en ella; aquí no hay de dónde sacarlo. Va en claro, como aquel. Lo ve solo
--    quien participa y se borra al salir.
--
-- 3. **Quien organiza puede sacar a alguien, y con eso cambia el código.** En una iglesia lo hacía
--    sacarlo de ella, y aquí no hay nadie más que pueda. Cambiar el código es lo que impide que
--    vuelva con el que ya tenía, sin apuntar en ningún sitio a quién se ha sacado. Vale también
--    para las de invitación de una iglesia.
--
-- 4. **Un código no junta a quienes se han separado** (0047, decisión 7). Si quien pregunta ha
--    dejado de recibir de alguien que ya está dentro, o al revés, ese código no existe para esa
--    persona, y no se dice por qué. En una iglesia no: allí ya coinciden.
--
-- 5. **Se piden aparte.** `lecturas_en_grupo` no las trae: una versión anterior no sabe leer una
--    sin iglesia, y dejaría de ver también las demás. Y a la nueva le sirve para saber si el
--    servidor ya las admite, antes de ofrecerlas.
--
-- 6. **Treinta personas.** Es para gente que se conoce. Más ya es un grupo, y los grupos son de una
--    iglesia, que puede quitar lo que no deba estar.
--
-- Compatible con las versiones anteriores de la aplicación: las funciones que cambian admiten lo
-- mismo que antes y devuelven una columna más. La nueva, sin esta migración, no ofrece leer sin
-- iglesia.
--
-- Reversión: retirar las que no tienen iglesia; volver a exigir `church_id`; quitar `display_name`,
-- su disparador y las funciones nuevas; y devolver `crear_lectura_en_grupo` y `lectura_por_codigo`
-- a las de la 0049, y `unirse_a_lectura`, `avisar_de_lectura` y `fn_iglesia_en_marcha` a las de la
-- 0044.

-- ── Sin iglesia ──────────────────────────────────────────────────────────

alter table public.group_readings
  alter column church_id drop not null,
  add constraint group_readings_sin_iglesia_solo_invitando
    check (church_id is not null or audience = 'invited');

comment on column public.group_readings.church_id is
  'De qué iglesia es. Sin ella es de unas personas que se han invitado con un código.';

alter table public.group_reading_members
  add column display_name varchar(80),
  add constraint group_reading_members_nombre_valido
    check (length(trim(display_name)) between 1 and 80);

comment on column public.group_reading_members.display_name is
  'Cómo quiere que la vean las demás, en las que no son de una iglesia. Lo ve quien participa, y se '
  'borra al salir.';

grant select (display_name) on public.group_reading_members to authenticated;

create function public.fn_quitar_el_nombre_al_salir()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.display_name := null;
  return new;
end
$$;

create trigger group_reading_members_sin_nombre
  before update on public.group_reading_members
  for each row when (new.left_at is not null)
  execute function public.fn_quitar_el_nombre_al_salir();

-- La de la 0044. Donde no hay iglesia no hay ninguna que esté suspendida: quien tiene suspendido
-- compartir se mira aparte.
create or replace function public.fn_iglesia_en_marcha(p_iglesia uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p_iglesia is null
      or exists (select 1 from public.churches where id = p_iglesia and status = 'active');
$$;

/** Un código que no tiene ninguna otra. */
create function public.fn_codigo_de_lectura()
returns text
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  -- Sin las que se confunden. Son 31.
  c_letras constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_codigo text;
  v_azar bytea;
begin
  loop
    -- Aleatorio del bueno, y sin depender de en qué esquema esté `pgcrypto`. Se saltan los dos
    -- octetos que en un UUID llevan bits fijos.
    v_azar := uuid_send(gen_random_uuid());
    select string_agg(substr(c_letras, 1 + get_byte(v_azar, sitio) % 31, 1), '')
      into v_codigo from unnest(array[0, 1, 2, 3, 4, 5, 9, 10]) sitio;
    exit when not exists (select 1 from public.group_readings r where r.join_code = v_codigo);
  end loop;
  return v_codigo;
end
$$;

/**
 * ¿Hay en esa lectura, que no es de una iglesia, alguien de quien esa persona se ha separado?
 * (decisión 4)
 */
create function public.fn_hay_que_no_juntar(p_quien uuid, p_lectura uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.group_readings r
      join public.group_reading_members m on m.reading_id = r.id and m.left_at is null
     where r.id = p_lectura and r.church_id is null and m.user_id <> p_quien
       and public.fn_se_han_separado(p_quien, m.user_id));
$$;

revoke all on function public.fn_quitar_el_nombre_al_salir() from public, anon, authenticated;
revoke all on function public.fn_codigo_de_lectura() from public, anon, authenticated;
revoke all on function public.fn_hay_que_no_juntar(uuid, uuid) from public, anon, authenticated;

-- ── Las que hay, y la de un código ───────────────────────────────────────

/** En las que participo y no son de una iglesia. A una de estas solo se llega con su código. */
create function public.lecturas_sin_iglesia()
returns table (
  id uuid,
  church_id uuid,
  group_id uuid,
  audience text,
  organizer_user_id uuid,
  title text,
  readings text[],
  starts_on date,
  weekdays smallint[],
  pauses jsonb,
  status text,
  created_at timestamptz,
  finished_at timestamptz,
  join_code text,
  people integer,
  participates boolean,
  shares_progress boolean,
  can_remove boolean,
  guide_number smallint,
  goals jsonb,
  organizer_name text
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_yo uuid := public.fn_quien_llama();
begin
  return query
    select f.*, q.display_name::text
      from public.fn_fichas_de_lectura(array(
        select r.id from public.group_readings r
          join public.group_reading_members m
            on m.reading_id = r.id and m.user_id = v_yo and m.left_at is null
         where r.church_id is null and r.deleted_at is null
         order by r.status, r.created_at desc
         limit 60
      )) f
      left join public.group_reading_members q
        on q.reading_id = f.id and q.user_id = f.organizer_user_id and q.left_at is null
     order by f.status, f.created_at desc;
end
$$;

-- Cambian lo que devuelven o lo que admiten, y para eso hay que volver a crearlas.
drop function public.lectura_por_codigo(text);
drop function public.unirse_a_lectura(uuid, text, boolean);
drop function public.crear_lectura_en_grupo(
  uuid, text, uuid, uuid, text, text[], date, smallint[], boolean, smallint);

-- La de la 0049, y además las que no son de una iglesia, con el nombre de quien invita.
create function public.lectura_por_codigo(p_codigo text)
returns table (
  belongs boolean,
  church_name text,
  church_slug text,
  id uuid,
  church_id uuid,
  group_id uuid,
  audience text,
  organizer_user_id uuid,
  title text,
  readings text[],
  starts_on date,
  weekdays smallint[],
  pauses jsonb,
  status text,
  created_at timestamptz,
  finished_at timestamptz,
  join_code text,
  people integer,
  participates boolean,
  shares_progress boolean,
  can_remove boolean,
  guide_number smallint,
  goals jsonb,
  organizer_name text
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  c_fallos_al_dia constant integer := 20;
  v_yo uuid := public.fn_quien_llama();
  v_hoy date := (now() at time zone 'utc')::date;
  v_codigo text := public.fn_codigo_limpio(p_codigo);
  v_lectura public.group_readings;
  v_iglesia public.churches;
begin
  -- Muchos a la vez cuentan uno detrás de otro.
  perform pg_advisory_xact_lock(hashtextextended('reading_code_attempts:' || v_yo::text, 0));
  if exists (select 1 from public.reading_code_attempts a
              where a.user_id = v_yo and a.attempt_date = v_hoy
                and a.failed_count >= c_fallos_al_dia) then
    raise exception using errcode = 'PT429', message = 'demasiados códigos por hoy';
  end if;

  select r.* into v_lectura from public.group_readings r
   where r.join_code = v_codigo and r.deleted_at is null
     and (public.fn_participa_en_lectura(r.id)
          or (public.fn_iglesia_en_marcha(r.church_id)
              and not public.fn_hay_que_no_juntar(v_yo, r.id)));
  if v_lectura.id is null then
    insert into public.reading_code_attempts as a (user_id, attempt_date, failed_count)
      values (v_yo, v_hoy, 1)
      on conflict (user_id) do update
        set failed_count = case when a.attempt_date = v_hoy then a.failed_count + 1 else 1 end,
            sent_count = case when a.attempt_date = v_hoy then a.sent_count else 0 end,
            attempt_date = v_hoy;
    return;
  end if;

  if v_lectura.church_id is not null then
    select i.* into v_iglesia from public.churches i where i.id = v_lectura.church_id;
    if not public.fn_es_miembro_activo(v_iglesia.id) then
      belongs := false;
      church_name := v_iglesia.name;
      church_slug := v_iglesia.slug;
      return next;
      return;
    end if;
  end if;
  return query
    select true, v_iglesia.name::text, v_iglesia.slug::text, f.*,
           (select m.display_name::text from public.group_reading_members m
             where m.reading_id = f.id and m.user_id = f.organizer_user_id and m.left_at is null)
      from public.fn_fichas_de_lectura(array[v_lectura.id]) f;
end
$$;

-- ── Empezarla y entrar ───────────────────────────────────────────────────

-- La de la 0049. Sin iglesia hace falta decir cómo se quiere que la vean.
create function public.crear_lectura_en_grupo(
  p_id uuid,
  p_alcance text,
  p_iglesia uuid,
  p_grupo uuid,
  p_titulo text,
  p_lecturas text[],
  p_empieza date,
  p_dias smallint[],
  p_comparto boolean default false,
  p_guia smallint default null,
  p_nombre text default null
)
returns table (id uuid, join_code text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_yo uuid := public.fn_quien_llama();
  v_hoy date := (now() at time zone 'utc')::date;
  v_iglesia uuid := p_iglesia;
  v_sin_iglesia constant boolean :=
    coalesce(p_alcance = 'invited', false) and p_iglesia is null and p_grupo is null;
  v_nombre text := case when v_sin_iglesia then left(public.fn_texto(p_nombre), 80) end;
  v_codigo text;
begin
  -- De una en una por persona: contando a la vez, dos no se verían.
  perform pg_advisory_xact_lock(hashtextextended('group_readings:' || v_yo::text, 0));

  -- Antes que lo demás: la que ya entró no se rechaza por repetirla.
  return query select r.id, r.join_code::text from public.group_readings r
    where r.id = p_id and r.organizer_user_id = v_yo and r.deleted_at is null;
  if found then
    return;
  end if;

  if not public.fn_puede_compartir(v_yo) then
    raise exception using errcode = 'PT403', message = 'compartir está suspendido';
  end if;
  if v_sin_iglesia then
    if coalesce(v_nombre, '') = '' then
      raise exception using errcode = '22023', message = 'falta con qué nombre';
    end if;
  else
    if p_alcance = 'group' then
      select g.church_id into v_iglesia from public.church_groups g where g.id = p_grupo;
    end if;
    if not public.fn_esta_donde_se_lee(v_yo, v_iglesia, p_grupo)
       or (p_alcance = 'church' and not public.fn_lidera_iglesia(v_iglesia)) then
      raise insufficient_privilege using message = 'ahí no se puede proponer una lectura';
    end if;
  end if;
  -- Diez en marcha. Y veinte al día, también las que ya se hayan retirado: si no, empezar y
  -- retirar sin parar llenaría la tabla.
  if (select count(*) >= 10 from public.group_readings r
       where r.organizer_user_id = v_yo and r.status = 'active' and r.deleted_at is null)
     or (select count(*) >= 20 from public.group_readings r
          where r.title_author_user_id = v_yo and r.created_at > now() - interval '1 day') then
    raise exception using errcode = 'PT429', message = 'ya se han propuesto muchas';
  end if;
  -- El día es el del teléfono, y un año a cada lado: hay quien ya va por la mitad.
  if p_empieza is null or p_empieza not between v_hoy - 366 and v_hoy + 366 then
    raise exception using errcode = '22023', message = 'esa fecha no vale';
  end if;

  if p_alcance = 'invited' then
    v_codigo := public.fn_codigo_de_lectura();
  end if;

  insert into public.group_readings
      (id, church_id, group_id, audience, organizer_user_id, title, title_author_user_id,
       readings, starts_on, weekdays, join_code, guide_number)
    values (p_id, v_iglesia, p_grupo, p_alcance, v_yo, trim(p_titulo), v_yo,
            p_lecturas, p_empieza,
            -- En orden, vengan como vengan. Lo que no sea un día lo rechaza la tabla.
            (select array_agg(distinct dia order by dia) from unnest(p_dias) dia), v_codigo,
            p_guia);
  insert into public.group_reading_members (reading_id, user_id, shares_progress, display_name)
    values (p_id, v_yo, coalesce(p_comparto, false), v_nombre);

  return query select p_id, v_codigo;
end
$$;

-- La de la 0044. A una sin iglesia se entra con su código y diciendo un nombre, que lo van a leer
-- las demás: quien tiene suspendido compartir no puede.
create function public.unirse_a_lectura(
  p_lectura uuid,
  p_codigo text default null,
  p_comparto boolean default false,
  p_nombre text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  c_participantes constant integer := 500;
  c_sin_iglesia constant integer := 30;
  v_yo uuid := public.fn_quien_llama();
  v_comparto boolean := coalesce(p_comparto, false);
  v_lectura public.group_readings;
  v_sin_iglesia boolean;
  v_nombre text;
  v_dentro boolean;
begin
  select * into v_lectura from public.group_readings where id = p_lectura and deleted_at is null;
  v_sin_iglesia := v_lectura.id is not null and v_lectura.church_id is null;
  if v_lectura.id is null
     or not (public.fn_participa_en_lectura(p_lectura)
             or v_sin_iglesia
             or public.fn_esta_donde_se_lee(v_yo, v_lectura.church_id, v_lectura.group_id)) then
    raise exception using errcode = 'PT404', message = 'esa lectura no está';
  end if;
  -- Quien llegue a la vez espera aquí. Al seguir, ya cuenta a quien se le adelantó.
  select * into v_lectura from public.group_readings
   where id = p_lectura and deleted_at is null for no key update;
  if v_lectura.id is null then
    raise exception using errcode = 'PT404', message = 'esa lectura no está';
  end if;

  v_dentro := public.fn_participa_en_lectura(p_lectura);
  -- Estando dentro se cambia con `ponerme_nombre_en_lectura`.
  if v_sin_iglesia and not v_dentro then
    v_nombre := nullif(left(public.fn_texto(p_nombre), 80), '');
  end if;
  if not v_dentro then
    if (v_lectura.audience = 'invited'
        and v_lectura.join_code is distinct from public.fn_codigo_limpio(p_codigo))
       or public.fn_hay_que_no_juntar(v_yo, p_lectura) then
      raise exception using errcode = 'PT404', message = 'esa lectura no está';
    end if;
    if v_lectura.status <> 'active' then
      raise exception using errcode = 'PT410', message = 'esa lectura ya terminó';
    end if;
    if v_sin_iglesia and not public.fn_puede_compartir(v_yo) then
      raise exception using errcode = 'PT403', message = 'compartir está suspendido';
    end if;
    if v_sin_iglesia and v_nombre is null then
      raise exception using errcode = '22023', message = 'falta con qué nombre';
    end if;
    if (select count(*) >= case when v_sin_iglesia then c_sin_iglesia else c_participantes end
          from public.group_reading_members
         where reading_id = p_lectura and left_at is null) then
      raise exception using errcode = 'PT409', message = 'no caben más personas';
    end if;
  end if;

  insert into public.group_reading_members as m (reading_id, user_id, shares_progress, display_name)
    values (p_lectura, v_yo, v_comparto, v_nombre)
    on conflict (reading_id, user_id) do update
      set shares_progress = excluded.shares_progress,
          display_name = coalesce(excluded.display_name, m.display_name),
          joined_at = case when m.left_at is null then m.joined_at else now() end,
          left_at = null;
  if not v_comparto then
    delete from public.group_reading_marks where reading_id = p_lectura and user_id = v_yo;
  end if;
  if v_lectura.organizer_user_id is null then
    perform public.fn_pasar_la_organizacion(p_lectura);
  end if;
end
$$;

/** Cómo quiere que la vean en una que no es de una iglesia. */
create function public.ponerme_nombre_en_lectura(p_lectura uuid, p_nombre text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
  v_nombre text := nullif(left(public.fn_texto(p_nombre), 80), '');
begin
  if not public.fn_puede_compartir(v_yo) then
    raise exception using errcode = 'PT403', message = 'compartir está suspendido';
  end if;
  if v_nombre is null then
    raise exception using errcode = '22023', message = 'falta con qué nombre';
  end if;
  update public.group_reading_members m set display_name = v_nombre
    from public.group_readings r
   where r.id = p_lectura and r.church_id is null and r.deleted_at is null
     and m.reading_id = r.id and m.user_id = v_yo and m.left_at is null;
  if not found then
    raise exception using errcode = 'PT404', message = 'esa lectura no está';
  end if;
end
$$;

/**
 * Saca a alguien de una a la que se entra con un código, y lo cambia (decisión 3). Lo que
 * compartía allí se borra, igual que si hubiera salido. Si ya no estaba, no pasa nada.
 */
create function public.sacar_de_lectura(p_lectura uuid, p_persona uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
  v_lectura public.group_readings := public.fn_lectura_que_organizo(p_lectura);
begin
  if v_lectura.audience <> 'invited' or p_persona = v_yo then
    raise insufficient_privilege using message = 'de esa no se saca a nadie';
  end if;
  update public.group_reading_members set left_at = now()
   where reading_id = p_lectura and user_id = p_persona and left_at is null;
  if found then
    update public.group_readings set join_code = public.fn_codigo_de_lectura()
     where id = p_lectura;
  end if;
end
$$;

-- ── Avisar del título ────────────────────────────────────────────────────

-- La de la 0044. Del título de una sin iglesia avisa quien participa: nadie más lo ve.
create or replace function public.avisar_de_lectura(
  p_lectura uuid,
  p_motivo text,
  p_dejar_de_recibir boolean default false,
  p_pensamiento uuid default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := public.fn_quien_llama();
  v_de uuid;
  v_iglesia uuid;
begin
  if p_pensamiento is null and p_dejar_de_recibir then
    raise exception using errcode = '22023', message = 'de un título solo se avisa';
  end if;
  if p_pensamiento is null then
    select r.title_author_user_id, r.church_id into v_de, v_iglesia from public.group_readings r
     where r.id = p_lectura
       and case when r.church_id is null then public.fn_participa_en_lectura(r.id)
                else public.fn_es_miembro_activo(r.church_id) end;
  else
    select t.author_user_id into v_de from public.group_reading_thoughts t
     where t.id = p_pensamiento and t.reading_id = p_lectura and t.recipient_user_id = v_yo;
  end if;
  if v_de is null or v_de = v_yo then
    raise exception using errcode = 'PT404', message = 'eso ya no está';
  end if;

  insert into public.abuse_reports as a
      (reporter_user_id, reported_user_id, content_type, prayer_id, shared_via, shared_via_id, reason)
    values (v_yo, v_de,
            case when p_pensamiento is null then 'group_reading' else 'reading_thought' end,
            coalesce(p_pensamiento, p_lectura),
            -- Sin iglesia, de dónde salió es la propia lectura.
            case when v_iglesia is null then 'reading' else 'church' end,
            coalesce(v_iglesia, p_lectura), p_motivo)
    -- Si el título lo ha cambiado otra persona, el aviso es de ella y está por mirar.
    on conflict (reporter_user_id, prayer_id) do update
      set reason = excluded.reason, reported_user_id = excluded.reported_user_id,
          reviewed_at = case when a.reported_user_id = excluded.reported_user_id
                             then a.reviewed_at end;

  if p_pensamiento is not null then
    perform public.quitar_pensamiento_de_mi_lista(p_pensamiento);
  end if;
  if p_dejar_de_recibir then
    perform public.fn_dejar_de_recibir_de(v_yo, v_de);
  end if;
end
$$;

-- ── Quién puede llamarlas ────────────────────────────────────────────────

do $$
declare
  v_funcion text;
begin
  foreach v_funcion in array array[
    'lecturas_sin_iglesia()',
    'lectura_por_codigo(text)',
    'crear_lectura_en_grupo(uuid, text, uuid, uuid, text, text[], date, smallint[], boolean, smallint, text)',
    'unirse_a_lectura(uuid, text, boolean, text)',
    'ponerme_nombre_en_lectura(uuid, text)',
    'sacar_de_lectura(uuid, uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', v_funcion);
    execute format('grant execute on function public.%s to authenticated', v_funcion);
  end loop;
end
$$;

-- ───────────────────────────────────────────────────────────
-- Registro de migraciones aplicadas
-- ───────────────────────────────────────────────────────────

create table if not exists public.schema_migrations (
  version text primary key,
  applied_at timestamptz not null default now()
);

alter table public.schema_migrations enable row level security;
-- Sin políticas y sin privilegios: es información de operación, no del
-- usuario. Solo la ve quien entra por el panel o con la clave de servicio.
revoke all on public.schema_migrations from anon, authenticated;

insert into public.schema_migrations (version) values
  ('0001_extensiones_y_enums'),
  ('0002_identidad_y_claves'),
  ('0003_contenido_privado_y_sincronizacion'),
  ('0004_politicas_rls'),
  ('0005_revocar_privilegios_heredados'),
  ('0006_oracion'),
  ('0007_habitos'),
  ('0008_biblia'),
  ('0009_biblioteca_de_vida'),
  ('0010_ia'),
  ('0011_memorial'),
  ('0012_iglesia'),
  ('0013_sermones'),
  ('0014_notificaciones'),
  ('0015_pulso_espiritual'),
  ('0016_archivos_privados'),
  ('0017_planes_de_lectura'),
  ('0018_subrayados_y_marcadores'),
  ('0019_suscripciones'),
  ('0020_ajustes_de_notificacion'),
  ('0021_eliminacion_de_cuentas'),
  ('0022_papelera'),
  ('0023_contrasena_unica'),
  ('0024_dispositivos_retirados'),
  ('0025_buscar_en_la_biblia'),
  ('0026_compartir_en_la_iglesia'),
  ('0027_dejar_de_recibir'),
  ('0028_estado_de_la_cuenta'),
  ('0029_correcciones_del_texto_biblico'),
  ('0030_agenda'),
  ('0031_lo_de_un_lider'),
  ('0032_arreglos_de_seguridad'),
  ('0033_revisiones_en_orden'),
  ('0034_al_salir_de_la_iglesia'),
  ('0035_avisos_por_tipo'),
  ('0036_avisar_de_una_respuesta'),
  ('0037_planes_a_medida'),
  ('0038_lectura_en_grupo'),
  ('0039_organizar_la_iglesia'),
  ('0040_biblioteca_al_dia'),
  ('0041_metas'),
  ('0042_iglesia_a_prueba'),
  ('0043_releer_un_capitulo'),
  ('0044_lectura_en_grupo_a_prueba'),
  ('0045_topes'),
  ('0046_organizar_el_tiempo'),
  ('0047_acompanar_en_dos'),
  ('0048_finanzas'),
  ('0049_planes_en_grupo'),
  ('0050_planes_sin_iglesia')
on conflict (version) do nothing;

select 'LISTO: la base de datos está al día.' as que_ha_pasado, '0050_planes_sin_iglesia' as la_ultima;
