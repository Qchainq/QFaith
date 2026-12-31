-- ═══════════════════════════════════════════════════════════════════════
-- QFaith · Migraciones desde la 0047
--
-- ARCHIVO GENERADO. No lo edites: se regenera desde supabase/migrations/.
-- Solo las migraciones 0047 en adelante. Para una base que ya tiene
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
  if not exists (select 1 from public.schema_migrations where version = '0046_organizar_el_tiempo') then
    raise exception 'Antes de esto falta aplicar la migración 0046_organizar_el_tiempo. No se ha cambiado nada.';
  end if;
  if exists (select 1 from public.schema_migrations where version = '0047_acompanar_en_dos') then
    raise exception 'Estas migraciones ya están puestas. No hay que hacer nada más.';
  end if;
end $$;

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
  ('0047_acompanar_en_dos')
on conflict (version) do nothing;

select 'LISTO: la base de datos está al día.' as que_ha_pasado, '0047_acompanar_en_dos' as la_ultima;
