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
