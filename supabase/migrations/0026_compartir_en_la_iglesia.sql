-- Migración 0026 — Compartir una petición con la iglesia (Documentos 8 y 12).
--
-- Compartir es sellar una copia para cada persona, así que lo primero es que sea
-- cierto quién está en cada sitio. No lo era: las políticas de la 0012 comprueban
-- de quién es la fila, pero no qué se escribe en ella, y cualquiera con cuenta
-- podía apuntarse a una iglesia como pastor en activo, a un grupo como líder, o
-- declararse mentor de alguien que nunca lo aceptó.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Entrar en un sitio son dos actos de dos personas.** Quien entra lo pide y
--    quien lidera lo acepta; un acompañamiento lo pide quien va a ser acompañado y
--    lo acepta quien acompaña. Lo comprueban disparadores, porque una política no
--    ve a la vez la fila de antes y la de después.
--
-- 2. **Los roles no se dan desde la aplicación.** No hay pantalla para hacerlo, y
--    sin pantalla no hay motivo para que una petición suelta pueda. Quien lidera
--    tampoco puede sacar a otra persona que lidera.
--
-- 3. **Cada copia dice por dónde llega**: la iglesia, el grupo, el acompañamiento o
--    el pastor. Se lee solo mientras las dos personas sigan allí. Si alguien se va,
--    deja de leer, y lo que esa persona compartió por ese camino se retira.
--
-- 4. **Retirar borra.** Hasta ahora ponía una fecha y dejaba la copia guardada, con
--    lo que retirar dependía de que una política siguiera bien escrita. Ahora la
--    copia desaparece en ese momento, y no tiene vuelta atrás.
--
-- 5. **Las claves públicas dejan de poder listarse.** Con ellas iba el identificador
--    de todas las cuentas. Se entregan con una función, y solo las de las personas a
--    las que quien pregunta puede compartir algo por ese camino.
--
-- 6. **El nombre es el que cada persona pone para esa iglesia.** Hace falta para
--    saber a quién se acepta y de quién es una petición. No se abre `profiles`, que
--    lleva además el país y el año de nacimiento. Al salir se borra.
--
-- Lo que esto **no** resuelve: las claves públicas las reparte el servidor, y un
-- servidor que mintiera podría dar la suya en lugar de la de alguien. Afecta solo a
-- lo que se comparta a partir de ahí, nunca a lo privado. Está anotado en la skill
-- `qfaith-seguridad`.
--
-- Reversión: borrar los disparadores y las funciones de este archivo, y volver a
-- crear las políticas de la 0012. Lo retirado no se recupera.

-- ── Pertenecer a una iglesia ─────────────────────────────────────────────

alter table public.church_memberships
  add column display_name text,
  add constraint church_memberships_nombre_valido
    check (display_name is null or length(trim(display_name)) between 1 and 80);

comment on column public.church_memberships.display_name is
  'Con qué nombre quiere que le vean en esta iglesia. Lo escribe la propia persona.';

create or replace function public.fn_proteger_membresia()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  -- El panel de Supabase y los procesos del servidor no pasan por aquí: es donde
  -- se nombra a la primera persona que lidera una iglesia.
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
  elsif old.membership_status = 'left'
        or old.role in ('leader', 'pastor', 'administrator')
        or new.membership_status not in ('active', 'inactive')
        or new.display_name is distinct from old.display_name then
    raise insufficient_privilege using message = 'eso lo decide la otra persona';
  end if;

  if new.membership_status = 'active' and old.membership_status <> 'active' then
    new.joined_at := now();
  elsif new.membership_status in ('left', 'inactive') then
    -- Quien vuelva lo hará como cualquiera, no con el rol que tuvo.
    new.role := 'member';
  end if;
  if new.membership_status = 'left' then
    new.display_name := null;
  end if;
  return new;
end
$$;

create trigger church_memberships_proteger
  before insert or update on public.church_memberships
  for each row execute function public.fn_proteger_membresia();

-- Quien está dentro ve a quien está dentro. Quien ha pedido entrar solo lo ven las
-- personas que tienen que contestar, y quien se fue, nadie.
drop policy church_memberships_lectura on public.church_memberships;
create policy church_memberships_lectura on public.church_memberships
  for select using (
    user_id = (select auth.uid())
    or (membership_status = 'active' and public.fn_es_miembro_activo(church_id))
    or (membership_status <> 'left' and public.fn_lidera_iglesia(church_id))
  );

-- ── Pertenecer a un grupo ────────────────────────────────────────────────

create or replace function public.fn_lidera_grupo(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.church_groups g
     where g.id = p_group_id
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

comment on function public.fn_lidera_grupo(uuid) is
  'Permite aceptar a quien pide entrar. NUNCA leer contenido privado de nadie.';

revoke all on function public.fn_lidera_grupo(uuid) from public, anon;
grant execute on function public.fn_lidera_grupo(uuid) to authenticated;

create or replace function public.fn_proteger_membresia_de_grupo()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.role := 'member';
    new.status := 'pending';
    new.joined_at := null;
    return new;
  end if;

  if (new.group_id, new.user_id, new.role, new.joined_at)
     is distinct from (old.group_id, old.user_id, old.role, old.joined_at) then
    raise insufficient_privilege using message = 'eso no se cambia desde la aplicación';
  end if;

  if new.user_id = (select auth.uid()) then
    if old.status = 'active' and new.status = 'pending' then
      new.status := 'active';
    elsif new.status is distinct from old.status and new.status = 'active' then
      raise insufficient_privilege using message = 'nadie se acepta a sí mismo';
    end if;
  elsif old.status = 'left' or old.role = 'leader' or new.status = 'pending' then
    raise insufficient_privilege using message = 'eso lo decide la otra persona';
  end if;

  if new.status = 'active' and old.status <> 'active' then
    new.joined_at := now();
  elsif new.status = 'left' then
    new.role := 'member';
  end if;
  return new;
end
$$;

create trigger group_memberships_proteger
  before insert or update on public.group_memberships
  for each row execute function public.fn_proteger_membresia_de_grupo();

drop policy group_memberships_lectura on public.group_memberships;
create policy group_memberships_lectura on public.group_memberships
  for select using (
    user_id = (select auth.uid())
    or (status = 'active' and public.fn_pertenece_al_grupo(group_id))
    or public.fn_lidera_grupo(group_id)
  );

-- Los grupos solo los ve quien está en la iglesia, así que esto lo exige.
drop policy group_memberships_insercion_propia on public.group_memberships;
create policy group_memberships_insercion_propia on public.group_memberships
  for insert with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.church_groups g where g.id = group_id and g.status = 'active')
  );

drop policy group_memberships_actualizacion_propia on public.group_memberships;
create policy group_memberships_actualizacion on public.group_memberships
  for update using (user_id = (select auth.uid()) or public.fn_lidera_grupo(group_id))
  with check (user_id = (select auth.uid()) or public.fn_lidera_grupo(group_id));

-- ── Acompañar a alguien ──────────────────────────────────────────────────

create unique index mentor_relationships_una_abierta
  on public.mentor_relationships (mentor_user_id, mentee_user_id)
  where status in ('pending', 'active');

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
    return new;
  end if;

  if (new.church_id, new.mentor_user_id, new.mentee_user_id, new.started_at)
     is distinct from (old.church_id, old.mentor_user_id, old.mentee_user_id, old.started_at) then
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

create trigger mentor_relationships_proteger
  before insert or update on public.mentor_relationships
  for each row execute function public.fn_proteger_mentoria();

-- «Cada usuario podrá elegir un mentor»: lo elige quien va a ser acompañado, entre
-- quienes su iglesia ha nombrado para eso. Las membresías solo las ve quien está en
-- esa iglesia, así que esto exige además estar en ella.
drop policy mentor_relationships_insercion on public.mentor_relationships;
create policy mentor_relationships_insercion on public.mentor_relationships
  for insert with check (
    mentee_user_id = (select auth.uid())
    and exists (
      select 1 from public.church_memberships m
       where m.church_id = mentor_relationships.church_id
         and m.user_id = mentor_relationships.mentor_user_id
         and m.membership_status = 'active'
         and m.role not in ('visitor', 'member')
    )
  );

-- ── Por dónde llega una copia ────────────────────────────────────────────

alter table public.prayer_shares
  add column shared_via varchar(20),
  add column shared_via_id uuid,
  add constraint prayer_shares_via_valida
    check (shared_via is null or shared_via in ('church', 'group', 'mentor', 'pastor')),
  add constraint prayer_shares_via_completa
    check ((shared_via is null) = (shared_via_id is null)),
  -- Va una por persona: lo que se manda a una iglesia entera se multiplica por
  -- quinientas. La aplicación deja escribir 2.200 letras, y esto le sobra.
  add constraint prayer_shares_tamano
    check (length(encrypted_shared_payload) <= 20000);

comment on column public.prayer_shares.shared_via is
  'Por dónde llega: la iglesia, un grupo, un acompañamiento o el pastor. La copia '
  'solo se lee mientras las dos personas sigan ahí.';

create index prayer_shares_via_idx
  on public.prayer_shares (shared_via_id, owner_user_id) where revoked_at is null;

/**
 * ¿Están las dos personas en ese camino, y en la dirección que toca?
 *
 * Solo contesta a una de las dos. Si contestara a cualquiera, serviría para
 * averiguar quién pertenece a qué iglesia.
 */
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
         exists (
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

revoke all on function public.fn_llega_por(text, uuid, uuid, uuid) from public, anon;
grant execute on function public.fn_llega_por(text, uuid, uuid, uuid) to authenticated;

-- Usa la hora, así que no es `immutable`: con esa palabra el servidor puede
-- guardarse la respuesta de una vez para otra.
alter function public.fn_comparticion_vigente(timestamptz, timestamptz) stable;

drop policy prayer_shares_lectura_destinatario on public.prayer_shares;
create policy prayer_shares_lectura_destinatario on public.prayer_shares
  for select using (
    recipient_user_id = (select auth.uid())
    and public.fn_comparticion_vigente(revoked_at, expires_at)
    and public.fn_llega_por(shared_via, shared_via_id, owner_user_id, recipient_user_id)
  );

drop policy prayer_shares_insercion_propia on public.prayer_shares;
create policy prayer_shares_insercion_propia on public.prayer_shares
  for insert with check (
    owner_user_id = (select auth.uid())
    and exists (
      select 1 from public.prayers p
       where p.id = prayer_id and p.user_id = (select auth.uid()) and p.deleted_at is null
    )
    and public.fn_llega_por(shared_via, shared_via_id, owner_user_id, recipient_user_id)
  );

-- Después de enviarla solo se puede retirar o acortar. Si se pudiera cambiar a
-- quién va, lo que comprueba la política anterior no serviría de nada.
revoke insert, update on public.prayer_shares from authenticated;
grant insert (id, prayer_id, owner_user_id, recipient_user_id, shared_via, shared_via_id,
              encrypted_shared_payload, encrypted_content_key, nonce, expires_at)
  on public.prayer_shares to authenticated;
grant update (revoked_at, expires_at) on public.prayer_shares to authenticated;

-- ── Retirar ──────────────────────────────────────────────────────────────

create or replace function public.fn_borrar_copia_retirada()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if old.revoked_at is not null then
    return old;
  end if;
  if new.revoked_at is not null then
    new.revoked_at := now();
    new.encrypted_shared_payload := 'retirada';
    new.encrypted_content_key := 'retirada';
    new.nonce := 'retirada';
  end if;
  return new;
end
$$;

-- Las que ya estuvieran retiradas, antes de poner el disparador: después no se tocan.
update public.prayer_shares
   set encrypted_shared_payload = 'retirada', encrypted_content_key = 'retirada', nonce = 'retirada'
 where revoked_at is not null;

create trigger prayer_shares_retirar
  before update on public.prayer_shares
  for each row execute function public.fn_borrar_copia_retirada();

-- Quien sale de un sitio deja de estar en lo que cuelga de él, y retira lo que
-- compartió por ahí. `security definer` porque toca filas de las dos partes.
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
  return null;
end
$$;

create trigger church_memberships_al_salir
  after update or delete on public.church_memberships
  for each row when (old.membership_status = 'active')
  execute function public.fn_al_salir_de_la_iglesia();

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
  return null;
end
$$;

create trigger group_memberships_al_salir
  after update or delete on public.group_memberships
  for each row when (old.status = 'active')
  execute function public.fn_al_salir_del_grupo();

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
  return null;
end
$$;

create trigger mentor_relationships_al_terminar
  after update or delete on public.mentor_relationships
  for each row when (old.status = 'active')
  execute function public.fn_al_terminar_la_mentoria();

-- Una petición en la papelera deja de estar compartida, también si se borró sin
-- conexión y llega más tarde. Sacarla de ahí no la vuelve a compartir.
create or replace function public.fn_al_borrar_la_peticion()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.prayer_shares set revoked_at = now()
   where prayer_id = new.id and revoked_at is null;
  return null;
end
$$;

create trigger prayers_al_borrar
  after update of deleted_at on public.prayers
  for each row when (old.deleted_at is null and new.deleted_at is not null)
  execute function public.fn_al_borrar_la_peticion();

-- Quien pide eliminar su cuenta tiene 30 días para arrepentirse, pero lo que los
-- demás ven de esa persona deja de verse ya.
create or replace function public.fn_al_pedir_la_eliminacion()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.prayer_shares set revoked_at = now()
   where owner_user_id = new.user_id and revoked_at is null;
  return null;
end
$$;

create trigger account_deletion_requests_comparticiones
  after insert on public.account_deletion_requests
  for each row execute function public.fn_al_pedir_la_eliminacion();

revoke all on function public.fn_al_salir_de_la_iglesia() from public, anon, authenticated;
revoke all on function public.fn_al_salir_del_grupo() from public, anon, authenticated;
revoke all on function public.fn_al_terminar_la_mentoria() from public, anon, authenticated;
revoke all on function public.fn_al_borrar_la_peticion() from public, anon, authenticated;
revoke all on function public.fn_al_pedir_la_eliminacion() from public, anon, authenticated;

-- ── A quién se le puede sellar algo ──────────────────────────────────────

drop policy user_sharing_keys_lectura on public.user_sharing_keys;
create policy user_sharing_keys_lectura_propia on public.user_sharing_keys
  for select using (user_id = (select auth.uid()));

-- Devuelve también a quien todavía no tiene clave, para poder decir que a esa
-- persona no le llegará. La persona de más sirve para saber que son demasiadas:
-- cortar la lista sin avisar dejaría fuera a alguien sin que nadie lo supiera.
create or replace function public.destinatarios_de_comparticion(p_via text, p_via_id uuid)
returns table (user_id uuid, public_key text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform public.fn_dispositivo_autorizado();
  return query
    select personas.id, claves.public_key
      from (
        select m.user_id as id from public.church_memberships m
         where p_via in ('church', 'pastor') and m.church_id = p_via_id
        union
        select g.user_id from public.group_memberships g
         where p_via = 'group' and g.group_id = p_via_id
        union
        select r.mentor_user_id from public.mentor_relationships r
         where p_via = 'mentor' and r.id = p_via_id
      ) personas
      left join public.user_sharing_keys claves on claves.user_id = personas.id
     where public.fn_llega_por(p_via, p_via_id, auth.uid(), personas.id)
     order by personas.id
     limit 501;
end
$$;

revoke all on function public.destinatarios_de_comparticion(text, uuid) from public, anon;
grant execute on function public.destinatarios_de_comparticion(text, uuid) to authenticated;

-- ── Inscribirse solo en lo que se puede ver ──────────────────────────────

drop policy event_registrations_insercion_propia on public.event_registrations;
create policy event_registrations_insercion_propia on public.event_registrations
  for insert with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.church_events e where e.id = event_id)
  );

-- ── Lo caducado y lo retirado ────────────────────────────────────────────

create or replace function public.fn_limpiar_comparticiones()
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  update public.prayer_shares set revoked_at = now()
   where revoked_at is null and expires_at <= now();
  delete from public.prayer_shares where revoked_at < now() - interval '30 days';
$$;

revoke all on function public.fn_limpiar_comparticiones() from public, anon, authenticated;
grant execute on function public.fn_limpiar_comparticiones() to service_role;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule(
      'qfaith-limpiar-comparticiones',
      '47 3 * * *',
      'select public.fn_limpiar_comparticiones()'
    );
  else
    raise notice 'pg_cron no está disponible: lo caducado no se borrará solo.';
  end if;
end
$$;
