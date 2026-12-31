-- ═══════════════════════════════════════════════════════════════════════
-- QFaith · Migraciones desde la 0045
--
-- ARCHIVO GENERADO. No lo edites: se regenera desde supabase/migrations/.
-- Solo las migraciones 0045 en adelante. Para una base que ya tiene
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
  if not exists (select 1 from public.schema_migrations where version = '0044_lectura_en_grupo_a_prueba') then
    raise exception 'Antes de esto falta aplicar la migración 0044_lectura_en_grupo_a_prueba. No se ha cambiado nada.';
  end if;
  if exists (select 1 from public.schema_migrations where version = '0045_topes') then
    raise exception 'Estas migraciones ya están puestas. No hay que hacer nada más.';
  end if;
end $$;

-- ───────────────────────────────────────────────────────────
-- 0045_topes.sql
-- ───────────────────────────────────────────────────────────

-- Migración 0045 — Topes: que una sola cuenta no pueda dejar sin servicio a las demás.
--
-- Nada de esto dejaba leer algo de otra persona. Dejaba **gastar lo de todos**, a quien se
-- hiciera una cuenta y escribiera las peticiones a mano:
--
--   a. Las consultas a API.Bible son 5.000 al mes para todas las personas. Una sola podía
--      acabarlas en unos minutos, y nadie más leía esas traducciones hasta el mes siguiente.
--   b. Un registro podía medir lo que fuera, y se podían mandar sin parar. La base de datos
--      tiene un tamaño: llena, deja de guardar lo de todo el mundo.
--   c. Los archivos tenían tope cada uno, y ninguno entre todos.
--   d. Los códigos de iglesia se podían probar sin fin.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Los topes están muy por encima de lo que gasta nadie.** Están para que un programa no
--    pueda, no para medir a las personas. Quien usa la aplicación no llega nunca.
--
-- 2. **Se guarda un número por cosa, y solo el de hoy**, como el del asistente (0032): ni qué
--    capítulo, ni qué se escribió, ni a qué hora, ni otros días. No lo lee nadie.
--
-- 3. **Al llegar a un tope no se pierde nada.** Lo escrito sigue en el teléfono, que es donde
--    se guarda primero, y se vuelve a intentar: `PT429` es «demasiadas peticiones», y la
--    sincronización corta la ronda y prueba más tarde. Un archivo que no cabe queda por subir.
--
-- 4. **El tamaño se mide en bytes de lo cifrado**, que es lo que ocupa. Dos millones son más de
--    un millón de letras en una sola entrada. Las restricciones van con `not valid`: valen
--    para lo que se escriba desde ahora, y no pueden hacer fallar esta migración por algo que
--    ya estuviera.
--
-- 5. **Lo que hace el servidor por su cuenta no cuenta.** Solo se mide lo que llega de la
--    aplicación: la purga, la limpieza y el panel siguen igual.
--
-- Compatible con todas las versiones de la aplicación, y con la función `Biblia` de antes y la de
-- ahora: la de ahora, si no encuentra `fn_contar_consulta_biblia`, contesta sin contar.
--
-- Reversión: borrar los disparadores `…_medida`, las restricciones `…_tope`, la política
-- `archivos_privados_tope`, las cuatro funciones nuevas y la tabla `daily_usage`, y volver a crear
-- `iglesia_por_codigo` como está en la 0039.

-- ── Lo que se lleva hoy ──────────────────────────────────────────────────

create table public.daily_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind varchar(20) not null,
  -- En UTC, como todo.
  usage_date date not null,
  amount bigint not null,
  primary key (user_id, kind),
  constraint daily_usage_clase check (kind in ('biblia', 'codigo', 'escrito')),
  constraint daily_usage_positivo check (amount >= 1)
);

comment on table public.daily_usage is
  'Cuánto lleva hoy cada persona de lo que tiene tope: consultas de la Biblia, códigos de '
  'iglesia probados y bytes escritos. Solo el número de hoy, y no lo lee nadie.';

alter table public.daily_usage enable row level security;
alter table public.daily_usage force row level security;

-- Sin ninguna otra política: desde la aplicación no se lee ni se escribe.
create policy dispositivo_autorizado on public.daily_usage
  as restrictive for all to authenticated
  using ((select public.fn_dispositivo_autorizado()));

revoke all on public.daily_usage from anon, authenticated;

/**
 * Suma a lo de hoy y dice si cabe. Lo que no cabe no suma.
 *
 * Sumar y mirar el tope van en la misma sentencia: con muchas peticiones a la vez no se cuela
 * ninguna.
 */
create function public.fn_cabe_hoy(p_quien uuid, p_clase text, p_cuanto bigint, p_tope bigint)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_hoy date := (now() at time zone 'utc')::date;
begin
  if p_cuanto > p_tope then
    return false;
  end if;
  insert into public.daily_usage as uso (user_id, kind, usage_date, amount)
  values (p_quien, p_clase, v_hoy, p_cuanto)
  on conflict (user_id, kind) do update
    set amount = case when uso.usage_date = v_hoy then uso.amount else 0 end + p_cuanto,
        usage_date = v_hoy
    where uso.usage_date <> v_hoy or uso.amount + p_cuanto <= p_tope;
  return found;
end
$$;

-- Dice de quién se cuenta: con ella, cualquiera gastaría lo de otra persona.
revoke all on function public.fn_cabe_hoy(uuid, text, bigint, bigint)
  from public, anon, authenticated;

-- ── a. Las consultas de la Biblia ────────────────────────────────────────

create function public.fn_contar_consulta_biblia(p_tope integer)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_tope is null or p_tope < 1 then
    perform public.fn_quien_llama();
    return false;
  end if;
  return public.fn_cabe_hoy(public.fn_quien_llama(), 'biblia', 1, p_tope);
end
$$;

comment on function public.fn_contar_consulta_biblia(integer) is
  'Apunta una consulta a API.Bible y dice si cabe en el tope de hoy. La llama la función Edge '
  '`Biblia` con la sesión de quien lee. Ni qué capítulo, ni qué se busca.';

revoke all on function public.fn_contar_consulta_biblia(integer) from public, anon;
grant execute on function public.fn_contar_consulta_biblia(integer) to authenticated;

-- ── b. Lo que se escribe ─────────────────────────────────────────────────

-- Todo lo que la aplicación escribe directamente en una tabla, con su tope. La batería 45
-- falla si una columna nueva se queda sin él.
do $$
declare
  c_contenido constant integer := 2000000;
  -- Una versión en conflicto lleva dentro el registro entero, vuelto a cifrar.
  c_version constant integer := 3000000;
  -- Lo que se comparte, y lo que lleva un sermón. En letras ya tenían el suyo.
  c_publicado constant integer := 24000;
  -- El nombre de un archivo lleva al lado, cifrada con él, su miniatura.
  c_ficha constant integer := 200000;
  -- Claves, sorteos, resúmenes y nombres de aparato.
  c_lo_demas constant integer := 4000;
  v_una record;
begin
  for v_una in
    select c.table_name, c.column_name
      from information_schema.columns c
     where c.table_schema = 'public'
       and c.data_type in ('text', 'jsonb')
       and (has_column_privilege('authenticated',
              format('public.%I', c.table_name)::regclass, c.column_name, 'insert')
            or has_column_privilege('authenticated',
              format('public.%I', c.table_name)::regclass, c.column_name, 'update'))
     order by c.table_name, c.ordinal_position
  loop
    execute format(
      'alter table public.%I add constraint %I check (octet_length(%I::text) <= %s) not valid',
      v_una.table_name,
      left(v_una.table_name || '_' || v_una.column_name, 58) || '_tope',
      v_una.column_name,
      case
        when v_una.column_name = 'encrypted_payload' then c_contenido
        when v_una.table_name = 'sync_conflicts' then c_version
        when v_una.column_name = 'encrypted_original_name' then c_ficha
        when v_una.table_name = 'sermons'
          or v_una.column_name = 'encrypted_shared_payload' then c_publicado
        else c_lo_demas
      end);
  end loop;
end
$$;

/** Lo que alguien escribe hoy, en bytes, con lo que ocupa apuntarlo. */
create function public.fn_medir_lo_escrito()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  -- Veinte megas al día: más de lo que se escribe a mano en años.
  c_al_dia constant bigint := 20 * 1024 * 1024;
  -- Lo que ocupan sus índices y su apunte en el registro de cambios.
  c_por_registro constant bigint := 1024;
begin
  -- El papel con el que entra la aplicación, también dentro de las funciones que hacen algo por
  -- ella. La purga y el panel entran con otro.
  if current_setting('role', true) = 'authenticated' and auth.uid() is not null
     and not public.fn_cabe_hoy(auth.uid(), 'escrito', pg_column_size(new) + c_por_registro,
                                c_al_dia) then
    raise exception using errcode = 'PT429', message = 'demasiado escrito por hoy';
  end if;
  return new;
end
$$;

revoke all on function public.fn_medir_lo_escrito() from public, anon, authenticated;

-- En todas las que la aplicación puede escribir.
do $$
declare
  v_tabla name;
begin
  for v_tabla in
    select c.relname from pg_class c
     where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
       and (has_any_column_privilege('authenticated', c.oid, 'insert')
            or has_any_column_privilege('authenticated', c.oid, 'update'))
     order by 1
  loop
    execute format(
      'create trigger %I before insert or update on public.%I
         for each row execute function public.fn_medir_lo_escrito()',
      v_tabla || '_medida', v_tabla);
  end loop;
end
$$;

-- ── c. Los archivos ──────────────────────────────────────────────────────

/**
 * Si a quien pregunta le queda sitio para otro archivo. Un giga entre todos los suyos: son unas
 * dos mil fotos, o más de mil minutos de voz.
 *
 * Se mira antes de subir y no después, así que el último puede pasarse. Cada uno tiene su tope.
 */
create function public.fn_cabe_otro_archivo()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(sum((objeto.metadata ->> 'size')::bigint), 0) < 1024 * 1024 * 1024
         and count(*) < 20000
    from storage.objects objeto
   where objeto.bucket_id = 'archivos-privados'
     -- Lo de su carpeta: de «…/» a «…0», que es la letra siguiente. Así usa el índice.
     and objeto.name collate "C" >= (select auth.uid())::text || '/'
     and objeto.name collate "C" < (select auth.uid())::text || '0'
$$;

revoke all on function public.fn_cabe_otro_archivo() from public, anon;
grant execute on function public.fn_cabe_otro_archivo() to authenticated;

create policy archivos_privados_tope on storage.objects
  as restrictive for insert to authenticated
  with check (bucket_id <> 'archivos-privados' or (select public.fn_cabe_otro_archivo()));

-- ── d. Los códigos de iglesia ────────────────────────────────────────────

/**
 * Lo único que se ve de una iglesia sin estar en ella, y hay que traer su código.
 *
 * La de la 0039, con un tope al día. Se cuentan todos y no solo los que fallan: acertar también
 * enseña una iglesia. Preguntar sin código no cuenta: la aplicación lo hace para saber si el
 * servidor tiene esta función.
 */
create or replace function public.iglesia_por_codigo(p_codigo text)
returns table (
  id uuid,
  name text,
  slug text,
  description text,
  city text,
  country_code text
)
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  c_al_dia constant integer := 60;
  v_yo uuid := public.fn_quien_llama();
  v_codigo text := lower(public.fn_texto(p_codigo));
begin
  if coalesce(v_codigo, '') = '' then
    return;
  end if;
  if not public.fn_cabe_hoy(v_yo, 'codigo', 1, c_al_dia) then
    raise exception using errcode = 'PT429', message = 'demasiados códigos por hoy';
  end if;
  return query
    select i.id, i.name, i.slug, i.description, i.city, i.country_code::text
      from public.churches i
     where i.slug = v_codigo and i.status = 'active';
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
  ('0045_topes')
on conflict (version) do nothing;

select 'LISTO: la base de datos está al día.' as que_ha_pasado, '0045_topes' as la_ultima;
