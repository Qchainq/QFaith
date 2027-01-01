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
