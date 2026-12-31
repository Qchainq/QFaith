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
