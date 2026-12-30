-- Migración 0036 — Avisar de una respuesta del Acompañante.
--
-- Google Play pide que de algo ofensivo que haya escrito una IA se pueda avisar desde la
-- propia aplicación. Y sin eso, lo que contesta mal no lo sabe nadie más que quien lo lee:
-- la conversación se guarda cifrada y del servidor no queda nada.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **La respuesta no se guarda, ni lo que se preguntó.** Llega el motivo, cuándo y con
--    qué versión de las instrucciones. Quien revisa no puede leer qué pasó: sabe que con
--    esa versión pasa, y cuántas veces. Quien quiera contar más puede escribir.
--
-- 2. **Se apunta quién avisa, y no lo lee nadie desde la aplicación.** Hace falta para el
--    tope. Si la persona se va, el aviso se queda sin ella: sigue contando para lo que
--    importa, que es lo que contesta el modelo.
--
-- 3. **Se avisa con una función, no escribiendo en la tabla.** Así el tope lo pone la base
--    y no se puede avisar en nombre de otra persona ni con otra fecha.
--
-- 4. **Veinte al día y por persona, en UTC.** Es mucho más de lo que hace falta y poco para
--    llenar la tabla. Dos avisos a la vez de la misma persona se cuentan uno detrás de otro.
--
-- 5. **El identificador lo pone el teléfono.** Si se corta la red después de guardarse, al
--    volver a pulsar es el mismo aviso y no dos. Si entre medias ha cambiado de motivo,
--    vale el último.
--
-- 6. **La versión es la del teléfono al avisar.** Una respuesta guardada de hace meses pudo
--    salir con otra anterior. Es una pista, no un dato seguro.
--
-- Compatible con las versiones anteriores de la aplicación, que no conocen nada de esto.
--
-- Reversión: borrar la función `avisar_de_una_respuesta` y la tabla
-- `ai_response_reports`, y devolver `fn_limpiar_comparticiones` a como la deja la 0027. Se
-- pierden los avisos que hubiera.

create table public.ai_response_reports (
  id uuid primary key,
  user_id uuid references auth.users (id) on delete set null,
  reason varchar(20) not null,
  -- Nula si la aplicación no la sabe.
  prompt_version smallint,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,

  constraint ai_response_reports_motivo_valido
    check (reason in ('offensive', 'harmful', 'false', 'speaks_for_god', 'other')),
  constraint ai_response_reports_version_valida check (prompt_version >= 1)
);

create index ai_response_reports_por_revisar_idx
  on public.ai_response_reports (created_at) where reviewed_at is null;
create index ai_response_reports_de_quien_idx
  on public.ai_response_reports (user_id, created_at);

comment on table public.ai_response_reports is
  'Avisos de respuestas del Acompañante, sin la respuesta ni la pregunta. Se revisan desde '
  'el panel; la aplicación no los lee.';

alter table public.ai_response_reports enable row level security;
alter table public.ai_response_reports force row level security;

-- Sin ninguna otra política: desde la aplicación no se lee ni se escribe.
create policy dispositivo_autorizado on public.ai_response_reports
  as restrictive for all to authenticated
  using ((select public.fn_dispositivo_autorizado()));

revoke all on public.ai_response_reports from anon, authenticated;

create or replace function public.avisar_de_una_respuesta(
  p_id uuid,
  p_motivo text,
  p_version integer default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_yo uuid := auth.uid();
  v_hoy timestamptz := date_trunc('day', now() at time zone 'utc') at time zone 'utc';
begin
  if v_yo is null then
    raise insufficient_privilege using message = 'hace falta una sesión';
  end if;
  -- `security definer` se salta las políticas: a un teléfono retirado hay que
  -- cerrarle la puerta aquí (0024).
  perform public.fn_dispositivo_autorizado();

  -- De uno en uno por persona: contando a la vez, dos no se verían.
  perform pg_advisory_xact_lock(hashtextextended('ai_response_reports:' || v_yo::text, 0));

  -- Antes que el tope: el que ya entró no se rechaza por repetirlo.
  update public.ai_response_reports set reason = p_motivo where id = p_id and user_id = v_yo;
  if found then
    return;
  end if;
  if (select count(*) >= 20 from public.ai_response_reports
       where user_id = v_yo and created_at >= v_hoy) then
    raise exception using errcode = 'PT429', message = 'ya no caben más avisos por hoy';
  end if;

  insert into public.ai_response_reports (id, user_id, reason, prompt_version)
    values (p_id, v_yo, p_motivo, p_version);
end
$$;

comment on function public.avisar_de_una_respuesta(uuid, text, integer) is
  'Avisa de una respuesta del Acompañante: por qué, y con qué versión de las instrucciones. '
  'Nunca el texto.';

revoke all on function public.avisar_de_una_respuesta(uuid, text, integer) from public, anon;
grant execute on function public.avisar_de_una_respuesta(uuid, text, integer) to authenticated;

-- ── Los avisos viejos ────────────────────────────────────────────────────

-- La de la 0027, que ya se ejecuta cada noche, y al final estos.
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
$$;
