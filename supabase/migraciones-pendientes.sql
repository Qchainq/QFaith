-- ═══════════════════════════════════════════════════════════════════════
-- QFaith · Migraciones desde la 0035
--
-- ARCHIVO GENERADO. No lo edites: se regenera desde supabase/migrations/.
-- Solo las migraciones 0035 en adelante. Para una base que ya tiene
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
  if not exists (select 1 from public.schema_migrations where version = '0034_al_salir_de_la_iglesia') then
    raise exception 'Antes de esto falta aplicar la migración 0034_al_salir_de_la_iglesia. No se ha cambiado nada.';
  end if;
  if exists (select 1 from public.schema_migrations where version = '0044_lectura_en_grupo_a_prueba') then
    raise exception 'Estas migraciones ya están puestas. No hay que hacer nada más.';
  end if;
end $$;

-- ───────────────────────────────────────────────────────────
-- 0035_avisos_por_tipo.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0035 — Elegir los avisos por tipo (Documento 13, criterio 1).
--
-- Solo había un interruptor para todos. Quien quería los de su agenda y no los de sus
-- hábitos tenía que quitar el recordatorio a cada hábito, o quedarse sin ninguno.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Se guarda lo apagado, y no lo encendido.** Vacío es «nada apagado», que es como
--    está hoy todo el mundo: nadie nota el cambio. Y un tipo de aviso que se invente
--    mañana nace encendido, en vez de callado sin que nadie lo haya pedido.
--
-- 2. **Va aquí y no solo en el teléfono**, como lo demás de la 0020: quien los elige
--    espera encontrárselos igual al cambiar de dispositivo.
--
-- 3. **La lista es cerrada, y la de seguridad no está.** De que alguien ha entrado en tu
--    cuenta te enteras siempre. Son las categorías de `politica.ts`, también las que
--    todavía no avisan de nada: añadir una allí pide una migración que la añada aquí, y
--    hay una prueba que lo mira.
--
-- 4. **Qué revela.** Que a alguien no le interesan los avisos de oración, por ejemplo. No
--    dice nada de lo que escribe, y es menos que las horas de sus hábitos, que ya van en
--    claro para poder programarlos.
--
-- 5. **Nada de esto abre una puerta nueva.** La tabla ya tiene su RLS desde la 0004 y la
--    columna la hereda.
--
-- Compatible con las versiones anteriores de la aplicación: nombran sus columnas una a una
-- y esta no la conocen, así que ni la piden ni la pisan. Tampoco hace falta aplicarla antes
-- de publicar la nueva, que mientras no esté guarda lo elegido en el teléfono.
--
-- Reversión: `alter table public.user_settings drop column muted_notification_categories`.
-- Se lleva su restricción y lo que cada cual hubiera apagado: volverían a sonar todos.

alter table public.user_settings
  add column muted_notification_categories text[] not null default '{}';

alter table public.user_settings
  add constraint user_settings_apagados_validos
    check (
      muted_notification_categories <@ array[
        'habito', 'oracion', 'devocional', 'lectura', 'sermon', 'agenda',
        'evento', 'iglesia', 'respaldo', 'resumen', 'promocional'
      ]::text[]
      and array_position(muted_notification_categories, null) is null
      -- Una vez cada una como mucho. Sin tope cabría la misma repetida un millón de veces.
      and cardinality(muted_notification_categories) <= 11
    );

comment on column public.user_settings.muted_notification_categories is
  'Los tipos de aviso que la persona ha apagado. Vacío: ninguno. La seguridad no se puede apagar.';

-- ───────────────────────────────────────────────────────────
-- 0036_avisar_de_una_respuesta.sql
-- ───────────────────────────────────────────────────────────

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

-- ───────────────────────────────────────────────────────────
-- 0037_planes_a_medida.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0037 — Planes de lectura a medida, y el aviso de cada plan.
--
-- Hasta ahora un plan solo podía ser del catálogo. Quien quiere leer la Biblia en un año, o
-- Romanos en dos semanas, elige qué leer, a qué ritmo y qué días, y el plan se hace en su
-- teléfono. Falta dónde guardarlo.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Es una inscripción sin `plan_id`, y no una tabla nueva.** El plan es de quien lo
--    hizo y de nadie más: con ponerlo en su inscripción no hace falta nada en el catálogo.
--    Avanzar, pausarlo, dejarlo, repetirlo y escribir cada día es lo mismo que ya había,
--    con sus políticas, su papelera y su purga.
--
-- 2. **Cómo se llama, qué se lee, cuándo y a qué hora avisa va cifrado.** Que alguien esté
--    leyendo Lamentaciones, o que haya llamado a su plan «Para salir de esta», cuenta algo
--    de él. En claro queda lo mismo que en los demás: por qué lectura va, si está en marcha
--    y cuándo lo empezó. Y que es a medida, que es lo que dice no tener `plan_id`.
--
-- 3. **En los del catálogo el sobre es opcional.** Lleva los días y la hora del aviso, que
--    dicen a qué horas está alguien en su casa. Qué plan sigue ya estaba en claro.
--
-- 4. **Uno a medida sin sobre no se admite.** Sería un plan que no dice qué hay que leer, y
--    no habría de dónde sacarlo. Por lo mismo, un sobre sin su clave o su nonce tampoco: no
--    se podría volver a abrir (como la 0017 en `reading_progress`).
--
-- 5. **Se pueden llevar varios a medida a la vez.** El índice que deja una sola inscripción
--    viva por plan no cuenta los nulos, así que sigue valiendo sin tocarlo: es para los del
--    catálogo. Que un mismo plan no se empiece dos veces lo cuida el teléfono, con
--    identificadores que salen iguales en todos los de la persona.
--
-- Compatible con las versiones anteriores de la aplicación. Nombran sus columnas una a una:
-- ni piden las nuevas ni las pisan al cambiar por dónde se va. Uno a medida no lo enseñan,
-- porque no sabrían qué es, y no se les estropea nada. Tampoco hace falta aplicarla antes de
-- publicar la nueva: mientras no esté, lo hecho a medida espera en el teléfono y lo demás
-- se sigue sincronizando.
--
-- Reversión. **El servidor pierde los planes a medida y lo que cada cual haya escrito al
-- leerlos**: sin `plan_id` no caben en la tabla de antes. En los teléfonos siguen, y para eso
-- se borran sin avisar de que se han purgado: con el aviso los quitarían ellos también.
--
--     begin;
--     alter table public.user_reading_plans disable trigger user_reading_plans_purga;
--     alter table public.reading_progress disable trigger reading_progress_purga;
--     delete from public.user_reading_plans where plan_id is null;
--     alter table public.user_reading_plans enable trigger user_reading_plans_purga;
--     alter table public.reading_progress enable trigger reading_progress_purga;
--     alter table public.user_reading_plans
--       drop constraint user_reading_plans_sobre_completo,
--       drop constraint user_reading_plans_que_se_lee,
--       drop column encrypted_payload,
--       drop column encryption_version,
--       drop column key_id,
--       drop column nonce,
--       drop column content_hash,
--       alter column plan_id set not null;
--     commit;

alter table public.user_reading_plans
  alter column plan_id drop not null,
  add column encrypted_payload text,
  add column encryption_version smallint not null default 1,
  add column key_id uuid,
  add column nonce text,
  add column content_hash text,
  add constraint user_reading_plans_sobre_completo check (
    encrypted_payload is null or (key_id is not null and nonce is not null and length(nonce) > 0)
  ),
  add constraint user_reading_plans_que_se_lee check (
    plan_id is not null or encrypted_payload is not null
  );

comment on table public.user_reading_plans is
  'Dónde va cada persona en un plan, del catálogo o hecho a medida. Sin racha, sin días '
  'perdidos y sin porcentaje: no hay columna con la que calcularlos (invariante 12).';
comment on column public.user_reading_plans.plan_id is
  'El plan del catálogo. Nulo si es a medida: entonces qué se lee va en el sobre.';
comment on column public.user_reading_plans.encrypted_payload is
  'Cifrado en el teléfono. En uno a medida, su nombre, sus lecturas, sus días y su aviso. En '
  'uno del catálogo, los días y el aviso, o nulo si no se han elegido.';

-- ───────────────────────────────────────────────────────────
-- 0038_lectura_en_grupo.sql
-- ───────────────────────────────────────────────────────────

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

-- ───────────────────────────────────────────────────────────
-- 0039_organizar_la_iglesia.sql
-- ───────────────────────────────────────────────────────────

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

-- ───────────────────────────────────────────────────────────
-- 0040_biblioteca_al_dia.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0040 — La Biblioteca de Vida, al día (Documento 11, módulo 6).
--
-- La Biblioteca se ordena sola en el teléfono y ya no guarda una ficha por cada cosa. En
-- `life_library_items` solo queda lo que la persona corrige: los temas que pone a mano, en
-- su sobre cifrado.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Un origen más: lo que se escribe al leer un plan.** Hasta ahora no salía en la
--    Biblioteca, y la tabla no lo admitía.
--
-- 2. **Cuando algo se borra del todo, sus temas también.** `source_id` no puede ser una clave
--    ajena, porque apunta a seis tablas distintas, y nadie recogía la ficha. Quedaría para
--    siempre un «esto trataba de…» de algo que su dueño quiso quitar. Se hace al purgar y no
--    al mandarlo a la papelera: quien lo recupera lo encuentra como lo tenía.
--
-- 3. **La ficha se borra como cualquier otra cosa purgada**, y por eso su propio disparador
--    (0022) avisa a los demás dispositivos.
--
-- Compatible con las versiones anteriores de la aplicación: solo admite un valor más. Para
-- volver atrás: `drop function public.fn_retirar_ficha_de_biblioteca() cascade`, y poner otra
-- vez la restricción de la 0009, que obliga a borrar antes las fichas de `lecturaDePlan`.

alter table public.life_library_items
  drop constraint life_library_origen_valido,
  add constraint life_library_origen_valido check (
    source_type in (
      'diario', 'oracion', 'habito', 'notaBiblica', 'memorial', 'notaSermon', 'lecturaDePlan'
    )
  );

create function public.fn_retirar_ficha_de_biblioteca()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  delete from public.life_library_items
   where user_id = old.user_id
     and source_type = tg_argv[0]
     and source_id = old.id;
  return null;
end
$$;

comment on function public.fn_retirar_ficha_de_biblioteca() is
  'Al purgar algo, se va también lo que la Biblioteca de Vida sabía de ello.';

revoke all on function public.fn_retirar_ficha_de_biblioteca() from public, anon, authenticated;

do $$
declare
  v_uno record;
begin
  for v_uno in
    select * from (values
      ('journal_entries', 'diario'),
      ('prayers', 'oracion'),
      ('memorials', 'memorial'),
      ('sermon_notes', 'notaSermon'),
      ('bible_notes', 'notaBiblica'),
      ('reading_progress', 'lecturaDePlan')
    ) as origenes (tabla, origen)
  loop
    execute format(
      'create trigger %I after delete on public.%I
         for each row execute function public.fn_retirar_ficha_de_biblioteca(%L)',
      v_uno.tabla || '_ficha', v_uno.tabla, v_uno.origen);

    -- Las que ya se quedaron sin su original. Solo si consta que se purgó: si no está puede
    -- ser también que todavía no ha subido.
    execute format(
      'delete from public.life_library_items ficha
        using public.purged_records purgado
        where ficha.source_type = %L
          and purgado.user_id = ficha.user_id
          and purgado.entity_type = %L
          and purgado.entity_id = ficha.source_id
          and not exists (select 1 from public.%I original
                           where original.id = ficha.source_id
                             and original.user_id = ficha.user_id)',
      v_uno.origen, v_uno.tabla, v_uno.tabla);
  end loop;
end
$$;

-- ───────────────────────────────────────────────────────────
-- 0041_metas.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0041 — Las metas de cada persona.
--
-- «Leer la Biblia cuatro días por semana», «Terminar el plan de Juan»: algo que alguien
-- elige y cuánto quiere hacerlo. Cómo va no está aquí: se cuenta en el teléfono con lo que
-- ya hay en los demás módulos.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Todo cifrado, y ninguna columna suelta**, como en las tres de la 0031. Ni de qué
--    clase es: una columna `clase` contaría qué le cuesta a cada cual, y otra con el día en
--    que se cumplió diría si lo consigue. El servidor solo sabe cuántas filas hay.
--
-- 2. **De qué hábito, plan o predicación es la meta va dentro.** Enlazada a la vista
--    contaría cuáles le importan más.
--
-- 3. **Lo que se apunta a mano va dentro de la meta**, y no en una tabla de marcas: una
--    fila por cada vez, con su `created_at`, sería un registro de cuándo hace cada cosa.
--    Dos teléfonos que apuntan cada uno la suya se juntan en el teléfono, que es donde se
--    pueden leer.
--
-- 4. **Con la clave de los hábitos.** Son de la misma familia. Otra clave no protegería de
--    nada más, y obligaría a repartirla a las cuentas que ya existen.
--
-- Compatible con las versiones anteriores de la aplicación, que no la conocen. Para volver
-- atrás: `drop table public.goals`, que borra las metas de todos.

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,

  -- Qué es, cuánto y cada cuánto, desde cuándo, por qué la quiere y lo apuntado a mano.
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

  constraint goals_payload_no_vacio check (length(encrypted_payload) > 0),
  constraint goals_nonce_no_vacio check (length(nonce) > 0),
  constraint goals_version_positiva check (version >= 1)
);

comment on table public.goals is
  'Las metas que alguien se pone. Cifradas enteras, también de qué clase son, de qué día y '
  'si se cumplieron. Solo las lee su dueño: ni su iglesia ni la empresa.';

create index goals_user_revision_idx on public.goals (user_id, sync_revision);
create index goals_papelera_idx on public.goals (deleted_at) where deleted_at is not null;

create trigger goals_updated_at before update on public.goals
  for each row execute function public.fn_actualizar_updated_at();
create trigger goals_version before update on public.goals
  for each row execute function public.fn_incrementar_version();
create trigger goals_sync_log before insert or update on public.goals
  for each row execute function public.fn_registrar_cambio_sincronizacion();

-- La papelera, como en todas (0022). La purga encuentra la tabla por este último.
create trigger goals_papelera before insert or update on public.goals
  for each row execute function public.fn_fechar_papelera();
create trigger goals_purga after delete on public.goals
  for each row execute function public.fn_anotar_purga();

-- **No hay política para el liderazgo de la iglesia, y no debe añadirse ninguna.**
alter table public.goals enable row level security;
alter table public.goals force row level security;

create policy goals_lectura_propia on public.goals
  for select using (user_id = (select auth.uid()));
create policy goals_insercion_propia on public.goals
  for insert with check (user_id = (select auth.uid()));
create policy goals_actualizacion_propia on public.goals
  for update using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Un teléfono retirado no entra tampoco aquí (0024).
create policy dispositivo_autorizado on public.goals
  as restrictive for all to authenticated
  using ((select public.fn_dispositivo_autorizado()));

-- Sin `delete`: lo que se borra se marca (invariante 6). `anon`, nada.
revoke all on public.goals from anon, authenticated;
grant select, insert, update on public.goals to authenticated;

-- ───────────────────────────────────────────────────────────
-- 0042_iglesia_a_prueba.sql
-- ───────────────────────────────────────────────────────────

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

-- ───────────────────────────────────────────────────────────
-- 0043_releer_un_capitulo.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0043 — Un capítulo se puede leer más de una vez (Documento 12, §21).
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Una fila por cada día que se leyó.** Había una por capítulo, y releerlo no se podía
--    apuntar: quien vuelve a Juan en enero ya lo tenía marcado desde marzo. Quitar la marca y
--    ponerla otra vez era la única manera, y borraba el día de antes. El día sale de
--    `created_at`, como hasta ahora: no hay columna nueva.
--
-- 2. **De un versículo guardado sigue habiendo uno.** Guardarlo dos veces no es nada distinto
--    de guardarlo una. El índice se queda solo para esos.
--
-- 3. **Que no haya dos del mismo día lo cuida la aplicación**, y no un índice: el servidor no
--    sabe en qué huso está cada quien, y no puede decir de qué día es una hora. El identificador
--    sale del capítulo y del día, así que dos teléfonos que lo marquen sin conexión suben la
--    misma fila.
--
-- Compatible con las versiones anteriores de la aplicación: nunca suben dos del mismo capítulo.
-- La nueva, sin esta migración, vería rechazada la segunda lectura.
--
-- Reversión: borrar las repetidas dejando la más reciente y volver a crear el índice de la 0018.

drop index public.bible_bookmarks_sin_duplicados_idx;

create unique index bible_bookmarks_sin_duplicados_idx
  on public.bible_bookmarks (user_id, translation_id, book_code, chapter_number, verse_number)
  where deleted_at is null and verse_number is not null;

comment on table public.bible_bookmarks is
  'Versículos guardados, y capítulos leídos si `verse_number` es nulo: uno por cada día que se '
  'leyó. Solo ubicación: no hay nada que cifrar porque la persona no escribe nada aquí.';

-- ───────────────────────────────────────────────────────────
-- 0044_lectura_en_grupo_a_prueba.sql
-- ───────────────────────────────────────────────────────────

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
  ('0035_avisos_por_tipo'),
  ('0036_avisar_de_una_respuesta'),
  ('0037_planes_a_medida'),
  ('0038_lectura_en_grupo'),
  ('0039_organizar_la_iglesia'),
  ('0040_biblioteca_al_dia'),
  ('0041_metas'),
  ('0042_iglesia_a_prueba'),
  ('0043_releer_un_capitulo'),
  ('0044_lectura_en_grupo_a_prueba')
on conflict (version) do nothing;

select 'LISTO: la base de datos está al día.' as que_ha_pasado, '0044_lectura_en_grupo_a_prueba' as la_ultima;
