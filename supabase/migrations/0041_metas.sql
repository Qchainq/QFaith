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
