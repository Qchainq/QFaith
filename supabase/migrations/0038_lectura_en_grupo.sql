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
