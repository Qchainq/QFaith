-- ═══════════════════════════════════════════════════════════════════════
-- QFaith · Migraciones desde la 0031
--
-- ARCHIVO GENERADO. No lo edites: se regenera desde supabase/migrations/.
-- Solo las migraciones 0031 en adelante. Para una base que ya tiene
-- aplicadas las anteriores. Comprueba en cuál estás con:
--
--   select version from public.schema_migrations order by version;
--
-- No incluye supabase/tests/00_sustituto_auth.sql, que solo sirve para
-- ejecutar las migraciones en un PostgreSQL local: en Supabase, el esquema
-- `auth` y la función `auth.uid()` los proporciona la propia plataforma.
-- ═══════════════════════════════════════════════════════════════════════

do $$
begin
  if not exists (select 1 from public.schema_migrations where version = '0030_agenda') then
    raise exception 'Antes de esto falta aplicar la migración 0030_agenda. No se ha cambiado nada.';
  end if;
end $$;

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
  ('0031_lo_de_un_lider')
on conflict (version) do nothing;
