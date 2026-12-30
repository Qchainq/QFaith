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
