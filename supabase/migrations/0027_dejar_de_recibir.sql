-- Migración 0027 — Dejar de recibir de una persona, y avisar de un abuso.
--
-- Desde la 0026 unas personas leen lo que escriben otras. Quien recibe tiene que
-- poder decir que no, y las tiendas lo exigen para publicar.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Quien envía no se entera.** Dejar de recibir se aplica al leer, no al
--    enviar: si esa persona desapareciera de los destinatarios, a quien comparte le
--    bastaría contar para saberlo. Lo mismo con quitar algo de la lista.
--
-- 2. **Es para los dos lados.** Quien deja de recibir de alguien tampoco le envía,
--    y lo que ya le había compartido se retira. Eso sí se nota, y es igual que
--    retirarlo a mano. Si una acompañaba a la otra, se termina.
--
-- 3. **No toca la vida de la iglesia.** Quien lidera sigue viendo quién pide
--    entrar, y nadie deja de figurar en ningún sitio.
--
-- 4. **El aviso no lleva el texto.** Va cifrado para quien lo recibió y aquí no se
--    puede leer; pedirlo abierto rompería lo que se promete al compartir. Lleva
--    quién, por dónde, por qué y cuándo. La persona de la que se avisa la pone el
--    servidor a partir de la copia: nadie puede señalar a quien no le ha escrito.
--
-- 5. **Suspender es solo para compartir.** Quien está suspendido no envía, y lo
--    que envió deja de verse. Su diario y lo demás no se tocan: moderar no puede
--    servir para quitarle a nadie lo suyo. No se usa `profiles.account_status`
--    porque esa columna la puede cambiar cada persona en su fila.
--
-- Reversión: devolver `fn_llega_por`, `destinatarios_de_comparticion`,
-- `fn_limpiar_comparticiones` y las tres políticas a como las deja la 0026, y borrar
-- las cuatro tablas y las cuatro funciones nuevas. Se perdería a quién se había
-- dejado de recibir.

-- ── Tablas ───────────────────────────────────────────────────────────────

create table public.user_blocks (
  user_id uuid not null references auth.users (id) on delete cascade,
  blocked_user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),

  primary key (user_id, blocked_user_id),
  constraint user_blocks_distintos check (user_id <> blocked_user_id)
);

create index user_blocks_blocked_idx on public.user_blocks (blocked_user_id);

comment on table public.user_blocks is
  'De quién no se quiere recibir nada. Solo lo ve quien lo decide.';

create table public.hidden_prayer_shares (
  user_id uuid not null references auth.users (id) on delete cascade,
  prayer_share_id uuid not null references public.prayer_shares (id) on delete cascade,
  created_at timestamptz not null default now(),

  primary key (user_id, prayer_share_id)
);

create index hidden_prayer_shares_share_idx on public.hidden_prayer_shares (prayer_share_id);

comment on table public.hidden_prayer_shares is
  'Copias recibidas que se han quitado de la lista. Quien las compartió no lo ve.';

create table public.abuse_reports (
  id uuid primary key default gen_random_uuid(),
  -- Quien avisa puede irse sin llevarse el aviso; con la otra cuenta, sobra.
  reporter_user_id uuid references auth.users (id) on delete set null,
  reported_user_id uuid not null references auth.users (id) on delete cascade,
  -- Sin clave ajena: la copia se borra antes de que se mire el aviso.
  prayer_id uuid not null,
  shared_via varchar(20),
  shared_via_id uuid,
  reason varchar(20) not null,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,

  constraint abuse_reports_uno_por_peticion unique (reporter_user_id, prayer_id),
  constraint abuse_reports_motivo_valido
    check (reason in ('harassment', 'hate', 'sexual', 'privacy', 'fraud', 'other'))
);

create index abuse_reports_por_revisar_idx
  on public.abuse_reports (created_at) where reviewed_at is null;
create index abuse_reports_reported_idx on public.abuse_reports (reported_user_id);

comment on table public.abuse_reports is
  'Avisos de abuso, sin el texto. Se revisan desde el panel; la aplicación no los lee.';

create table public.sharing_suspensions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  -- Sin fecha, hasta que se quite.
  suspended_until timestamptz
);

comment on table public.sharing_suspensions is
  'Quién no puede compartir. Se escribe desde el panel. No afecta a nada privado.';

do $$
declare
  v_tabla text;
begin
  foreach v_tabla in array array[
    'user_blocks', 'hidden_prayer_shares', 'abuse_reports', 'sharing_suspensions'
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

-- Las dos primeras se leen y nada más: se escriben con las funciones de abajo. Las
-- otras dos no tienen ni política ni privilegio.
grant select on public.user_blocks, public.hidden_prayer_shares to authenticated;

create policy user_blocks_lectura_propia on public.user_blocks
  for select using (user_id = (select auth.uid()));
create policy hidden_prayer_shares_lectura_propia on public.hidden_prayer_shares
  for select using (user_id = (select auth.uid()));

-- ── Qué cambia al compartir ──────────────────────────────────────────────

create or replace function public.fn_puede_compartir(p_quien uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select not exists (
    select 1 from public.sharing_suspensions
     where user_id = p_quien and (suspended_until is null or suspended_until > now()));
$$;

-- Solo la usan otras funciones: suelta, serviría para preguntar por cualquiera.
revoke all on function public.fn_puede_compartir(uuid) from public, anon, authenticated;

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

drop policy prayer_shares_lectura_destinatario on public.prayer_shares;
create policy prayer_shares_lectura_destinatario on public.prayer_shares
  for select using (
    recipient_user_id = (select auth.uid())
    and public.fn_comparticion_vigente(revoked_at, expires_at)
    and public.fn_llega_por(shared_via, shared_via_id, owner_user_id, recipient_user_id)
    and not exists (
      select 1 from public.user_blocks b
       where b.user_id = (select auth.uid()) and b.blocked_user_id = owner_user_id
    )
    and not exists (
      select 1 from public.hidden_prayer_shares h
       where h.user_id = (select auth.uid()) and h.prayer_share_id = prayer_shares.id
    )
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
    and not exists (
      select 1 from public.user_blocks b
       where b.user_id = (select auth.uid()) and b.blocked_user_id = recipient_user_id
    )
  );

-- Lo que pide alguien de quien no se quiere recibir nada no llega. A quien lo pide
-- le sigue apareciendo sin contestar, que es lo que pasaría si nadie contestara.
drop policy mentor_relationships_lectura on public.mentor_relationships;
create policy mentor_relationships_lectura on public.mentor_relationships
  for select using (
    mentee_user_id = (select auth.uid())
    or (
      mentor_user_id = (select auth.uid())
      and not (
        status = 'pending'
        and exists (
          select 1 from public.user_blocks b
           where b.user_id = (select auth.uid()) and b.blocked_user_id = mentee_user_id
        )
      )
    )
  );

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
  -- Se dice, en vez de enseñar una lista vacía que haría pensar que no hay nadie.
  if not public.fn_puede_compartir(auth.uid()) then
    raise exception using errcode = 'PT403', message = 'compartir está suspendido';
  end if;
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
       and not exists (
         select 1 from public.user_blocks b
          where b.user_id = auth.uid() and b.blocked_user_id = personas.id)
     order by personas.id
     limit 501;
end
$$;

-- ── Lo que hace quien recibe ─────────────────────────────────────────────
--
-- Todo parte de una copia recibida y se puede repetir sin que cambie nada: la
-- respuesta se puede perder por el camino. Vale también si la copia ya se retiró:
-- retirar deprisa no puede impedir que se avise.

create or replace function public.quitar_de_mi_lista(p_copias uuid[])
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.fn_dispositivo_autorizado();
  insert into public.hidden_prayer_shares (user_id, prayer_share_id)
    select auth.uid(), s.id from public.prayer_shares s
     where s.id = any (p_copias[1:200]) and s.recipient_user_id = auth.uid()
    on conflict do nothing;
end
$$;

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

  insert into public.user_blocks (user_id, blocked_user_id) values (v_yo, v_otra)
    on conflict do nothing;
  update public.mentor_relationships set status = 'ended', ended_at = now()
   where status in ('pending', 'active')
     and ((mentor_user_id = v_yo and mentee_user_id = v_otra)
       or (mentor_user_id = v_otra and mentee_user_id = v_yo));
  update public.prayer_shares set revoked_at = now()
   where owner_user_id = v_yo and recipient_user_id = v_otra and revoked_at is null;
end
$$;

create or replace function public.volver_a_recibir(p_persona uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.fn_dispositivo_autorizado();
  delete from public.user_blocks where user_id = auth.uid() and blocked_user_id = p_persona;
end
$$;

-- Lo avisado deja de verse también, y todo va junto: o se hace entero o no se hace.
create or replace function public.avisar_de_abuso(
  p_copia uuid,
  p_motivo text,
  p_dejar_de_recibir boolean
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := auth.uid();
  v_copia public.prayer_shares;
begin
  perform public.fn_dispositivo_autorizado();
  select * into v_copia from public.prayer_shares
   where id = p_copia and recipient_user_id = v_yo;
  if v_copia.id is null then
    raise exception using errcode = 'PT404', message = 'esa copia ya no está';
  end if;

  insert into public.abuse_reports
      (reporter_user_id, reported_user_id, prayer_id, shared_via, shared_via_id, reason)
    values (v_yo, v_copia.owner_user_id, v_copia.prayer_id,
            v_copia.shared_via, v_copia.shared_via_id, p_motivo)
    on conflict (reporter_user_id, prayer_id) do update set reason = excluded.reason;

  insert into public.hidden_prayer_shares (user_id, prayer_share_id)
    select v_yo, id from public.prayer_shares
     where prayer_id = v_copia.prayer_id and recipient_user_id = v_yo
    on conflict do nothing;

  if p_dejar_de_recibir then
    perform public.dejar_de_recibir(p_copia);
  end if;
end
$$;

revoke all on function public.quitar_de_mi_lista(uuid[]) from public, anon;
revoke all on function public.dejar_de_recibir(uuid) from public, anon;
revoke all on function public.volver_a_recibir(uuid) from public, anon;
revoke all on function public.avisar_de_abuso(uuid, text, boolean) from public, anon;
grant execute on function public.quitar_de_mi_lista(uuid[]) to authenticated;
grant execute on function public.dejar_de_recibir(uuid) to authenticated;
grant execute on function public.volver_a_recibir(uuid) to authenticated;
grant execute on function public.avisar_de_abuso(uuid, text, boolean) to authenticated;

-- ── Los avisos viejos ────────────────────────────────────────────────────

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
$$;
