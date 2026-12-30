-- Migración 0034 — Los eventos de la iglesia: salir de ellos y que quepa quien va.
--
-- Quien salía de su iglesia seguía apuntado a lo que hubiera por delante, y quien la
-- dirige lo seguía viendo. Y el aforo se podía escribir, pero no lo miraba nadie.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Al salir se anula lo que no ha pasado.** Lo pasado se queda: ya ocurrió, y
--    borrarlo cambiaría quién estuvo.
--
-- 2. **El aforo se cuenta con la fila del evento bloqueada.** Sin eso, dos personas que
--    se apuntan a la vez a la última plaza se cuentan sin verse, y entran las dos.
--
-- 3. **Se mira después de escribir, no antes.** Las políticas ya han pasado: a quien no
--    es de esa iglesia se le dice que no puede, y no si quedan plazas.
--
-- 4. **Quien ya estaba apuntado no se cae.** Si después se rebaja el aforo, nadie pierde
--    su sitio: solo no entra nadie más.
--
-- 5. **Se dice cuántas plazas quedan, y no quién va.** Es lo único que devuelve
--    `plazas_libres`, y solo a quien ya ve el evento.
--
-- Reversión: devolver `fn_al_salir_de_la_iglesia` a como la deja la 0026 y borrar los dos
-- disparadores y las dos funciones nuevas. Las inscripciones anuladas se quedan así.

-- ── Al salir de la iglesia ───────────────────────────────────────────────

-- La de la 0026, y al final los eventos.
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
  return null;
end
$$;

-- Quien se fue antes de esto. Quien está esperando a que le acepten tampoco está dentro.
update public.event_registrations r set status = 'cancelled'
  from public.church_events e
 where e.id = r.event_id and r.status = 'registered'
   and coalesce(e.ends_at, e.starts_at) > now()
   and not exists (
     select 1 from public.church_memberships m
      where m.church_id = e.church_id and m.user_id = r.user_id
        and m.membership_status = 'active'
   );

-- ── El aforo ─────────────────────────────────────────────────────────────

create or replace function public.fn_comprobar_aforo()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_aforo integer;
begin
  -- Quien llegue a la vez espera aquí. Al seguir, ya cuenta a quien se le adelantó.
  select capacity into v_aforo from public.church_events
   where id = new.event_id for no key update;
  if v_aforo is not null and v_aforo < (
    select count(*) from public.event_registrations
     where event_id = new.event_id and status in ('registered', 'attended')
  ) then
    raise exception using errcode = 'PT409', message = 'no quedan plazas';
  end if;
  return null;
end
$$;

revoke all on function public.fn_comprobar_aforo() from public, anon, authenticated;

create trigger event_registrations_aforo
  after insert on public.event_registrations
  for each row when (new.status = 'registered')
  execute function public.fn_comprobar_aforo();

-- Volver a apuntarse a lo que se había anulado. Repetirlo estando dentro no cuenta.
create trigger event_registrations_aforo_al_volver
  after update on public.event_registrations
  for each row when (old.status = 'cancelled' and new.status = 'registered')
  execute function public.fn_comprobar_aforo();

/** Cuántas plazas quedan en lo que está por venir. Lo que no tiene aforo no sale. */
create or replace function public.plazas_libres(p_church_id uuid)
returns table (event_id uuid, libres integer)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform public.fn_dispositivo_autorizado();
  if not public.fn_es_miembro_activo(p_church_id) then
    return;
  end if;
  return query
    select e.id, greatest(0, e.capacity - count(r.id))::integer
      from public.church_events e
      left join public.event_registrations r
        on r.event_id = e.id and r.status in ('registered', 'attended')
     where e.church_id = p_church_id
       and e.capacity is not null and e.deleted_at is null and e.status = 'scheduled'
       and coalesce(e.ends_at, e.starts_at) > now() - interval '1 day'
     group by e.id;
end
$$;

comment on function public.plazas_libres(uuid) is
  'Cuántas plazas quedan en cada evento con aforo. Nunca quién las ocupa.';

revoke all on function public.plazas_libres(uuid) from public, anon;
grant execute on function public.plazas_libres(uuid) to authenticated;
