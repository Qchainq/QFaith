-- Migración 0042 — Lo que faltaba por cerrar al organizar la iglesia (Documentos 8 y 12).
--
-- Con la 0039 puesta se intentó, con una cuenta cualquiera, hacer lo que su tabla no permite.
-- Aguantó en los encargos, y se encontró esto otro.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **La dirección, el correo y la web son para quien está dentro.** Quien pedía entrar, y
--    también a quien se le había dicho que no, los leía en la tabla: bastaba con tener el
--    código. En una iglesia que se reúne en una casa, eso es dónde vive alguien. Sin estar
--    dentro se ve lo mismo que da el código: nombre, ciudad y descripción. El resto lo da
--    `ficha_de_iglesia`. Los códigos que se dejaron no los lee nadie.
--
-- 2. **Lo que se pone tiene un tope.** Un líder, o quien le quitara el teléfono, podía llenar
--    la agenda de toda la iglesia con miles de eventos sin nada que lo parara. Los topes son
--    mucho más de lo que pone una iglesia grande en un día. Se cuentan por iglesia y no por
--    persona: así no se saltan nombrando a otra.
--
-- 3. **Lo que ya pasó no se mueve de día.** Llevando a hoy un evento de hace un mes volvía a
--    verse quién se apuntó y no fue, que es lo que la 0039 deja de enseñar a la semana
--    (su decisión 7). Hay un día de margen, para corregir la hora del que acaba de terminar.
--
-- 4. **Un sermón es de un día posible.** Cabía `infinity`, y esa fecha no la sabe leer nadie.
--
-- Código nuevo que devuelven las funciones de la 0039: `PT413`, ya no cabe más.
--
-- Compatible con las versiones anteriores de la aplicación: ninguna publicada lee esas columnas.
-- La nueva, sin esta migración, sigue leyendo la ficha en la tabla.
--
-- Va detrás de la 0039. Reversión: `grant select on public.churches to authenticated` y borrar
-- `ficha_de_iglesia`, `fn_que_quepa`, `fn_lo_pasado_no_se_mueve` con sus disparadores y la
-- restricción `sermons_dia_posible`.

-- ── Lo que se ve de una iglesia (decisión 1) ─────────────────────────────

revoke select on public.churches from authenticated;
grant select (id, name, slug, description, city, country_code, timezone, status, created_at, updated_at)
  on public.churches to authenticated;

/** Todo lo de una iglesia, para quien está en ella. A quien no, ni que existe. */
create function public.ficha_de_iglesia(p_iglesia uuid)
returns table (
  id uuid,
  name text,
  slug text,
  description text,
  city text,
  country_code text,
  timezone text,
  address text,
  contact_email text,
  website_url text
)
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
    select i.id, i.name, i.slug, i.description, i.city, i.country_code::text, i.timezone,
           i.address, i.contact_email, i.website_url
      from public.churches i
     where i.id = p_iglesia and i.status = 'active';
end
$$;

comment on function public.ficha_de_iglesia(uuid) is
  'La dirección, el correo y la web solo los lee quien está dentro.';

revoke all on function public.ficha_de_iglesia(uuid) from public, anon;
grant execute on function public.ficha_de_iglesia(uuid) to authenticated;

-- ── Lo que cabe (decisión 2) ─────────────────────────────────────────────

/** Se mira al acabar de poner: «cada semana» pone medio año de una vez. */
create function public.fn_que_quepa()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_iglesia uuid;
  v_no_cabe boolean;
begin
  -- Desde el panel no hay tope.
  if (select auth.uid()) is null then
    return null;
  end if;
  for v_iglesia in select distinct church_id from nuevas where church_id is not null loop
    -- De uno en uno por iglesia: contando a la vez, dos no se verían.
    perform pg_advisory_xact_lock(hashtextextended(tg_table_name || ':' || v_iglesia::text, 0));
    v_no_cabe := case tg_table_name
      when 'church_groups' then (
        select count(*) filter (where created_at > now() - interval '1 day') > 50
               or count(*) filter (where status = 'active') > 200
          from public.church_groups where church_id = v_iglesia)
      when 'church_events' then (
        select count(*) filter (where created_at > now() - interval '1 day') > 400
               or count(*) filter (where status = 'scheduled' and starts_at > now()) > 600
          from public.church_events where church_id = v_iglesia)
      else (
        select count(*) filter (where created_at > now() - interval '1 day') > 100
          from public.sermons where church_id = v_iglesia)
    end;
    if v_no_cabe then
      raise exception using errcode = 'PT413', message = 'ya hay demasiado puesto';
    end if;
  end loop;
  return null;
end
$$;

revoke all on function public.fn_que_quepa() from public, anon, authenticated;

create trigger church_groups_caben
  after insert on public.church_groups referencing new table as nuevas
  for each statement execute function public.fn_que_quepa();
create trigger church_events_caben
  after insert on public.church_events referencing new table as nuevas
  for each statement execute function public.fn_que_quepa();
create trigger sermons_caben
  after insert on public.sermons referencing new table as nuevas
  for each statement execute function public.fn_que_quepa();

-- ── Lo que ya pasó (decisión 3) ──────────────────────────────────────────

create function public.fn_lo_pasado_no_se_mueve()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if (select auth.uid()) is not null
     and coalesce(old.ends_at, old.starts_at) < now() - interval '1 day' then
    raise exception using errcode = 'PT410', message = 'ese evento ya pasó';
  end if;
  return new;
end
$$;

revoke all on function public.fn_lo_pasado_no_se_mueve() from public, anon, authenticated;

create trigger church_events_lo_pasado
  before update of starts_at, ends_at on public.church_events
  for each row when (new.starts_at is distinct from old.starts_at
                     or new.ends_at is distinct from old.ends_at)
  execute function public.fn_lo_pasado_no_se_mueve();

-- ── Los sermones (decisión 4) ────────────────────────────────────────────

-- `not valid`, como los de la 0039: lo escrito a mano hasta aquí no para la migración.
alter table public.sermons
  add constraint sermons_dia_posible check (
    church_id is null or sermon_date between '1900-01-01' and '2100-12-31') not valid;
