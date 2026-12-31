-- ═══════════════════════════════════════════════════════════════════════
-- QFaith · Migraciones desde la 0048
--
-- ARCHIVO GENERADO. No lo edites: se regenera desde supabase/migrations/.
-- Solo las migraciones 0048 en adelante. Para una base que ya tiene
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
  if not exists (select 1 from public.schema_migrations where version = '0047_acompanar_en_dos') then
    raise exception 'Antes de esto falta aplicar la migración 0047_acompanar_en_dos. No se ha cambiado nada.';
  end if;
  if exists (select 1 from public.schema_migrations where version = '0048_finanzas') then
    raise exception 'Estas migraciones ya están puestas. No hay que hacer nada más.';
  end if;
end $$;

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
  ('0048_finanzas')
on conflict (version) do nothing;

select 'LISTO: la base de datos está al día.' as que_ha_pasado, '0048_finanzas' as la_ultima;
