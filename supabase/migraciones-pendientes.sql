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
  if exists (select 1 from public.schema_migrations where version = '0049_planes_en_grupo') then
    raise exception 'Estas migraciones ya están puestas. No hay que hacer nada más.';
  end if;
end $$;

-- ───────────────────────────────────────────────────────────
-- 0048_finanzas.sql
-- ───────────────────────────────────────────────────────────

do $poner$
begin
  if exists (select 1 from public.schema_migrations where version = '0048_finanzas') then return; end if;
  execute $migracion$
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

$migracion$;
end $poner$;

-- ───────────────────────────────────────────────────────────
-- 0049_planes_en_grupo.sql
-- ───────────────────────────────────────────────────────────

do $poner$
begin
  if exists (select 1 from public.schema_migrations where version = '0049_planes_en_grupo') then return; end if;
  execute $migracion$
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

$migracion$;
end $poner$;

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
  ('0048_finanzas'),
  ('0049_planes_en_grupo')
on conflict (version) do nothing;

select 'LISTO: la base de datos está al día.' as que_ha_pasado, '0049_planes_en_grupo' as la_ultima;
