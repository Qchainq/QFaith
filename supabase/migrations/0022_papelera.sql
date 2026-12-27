-- Migración 0022 — La papelera se vacía a los 30 días (Documentos 4, 7 y 12).
--
-- Lo que se borra se marca con `deleted_at` desde la 0003, y los documentos
-- dicen que a los 30 días desaparece. Nadie lo hacía desaparecer: el servidor
-- lo guardaba para siempre, y en la aplicación tampoco se podía recuperar.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **La fecha la pone el servidor.** La mandaba el cliente. Mientras nadie
--    purgaba daba igual; ahora, un teléfono con el reloj adelantado —o quien
--    robara una sesión— podría hacer que lo borrado desapareciera esa misma
--    noche. Y una vez puesta no se mueve: corregir algo que ya estaba en la
--    papelera no le alarga ni le acorta la espera.
--
-- 2. **Lo que ya estaba en la papelera cumple el plazo entero desde hoy.**
--    Nunca hubo dónde recuperarlo. Contar desde que se borró sería destruirlo
--    sin haber dado la oportunidad que se prometió.
--
-- 3. **De lo purgado queda el identificador, y nada más.** Los demás
--    dispositivos tienen su copia cifrada y hay que decirles que la quiten: un
--    registro que ya no está no aparece en ninguna descarga. Solo lo lee su
--    dueño, no dice qué era, y se va con la cuenta.
--
-- 4. **Se anota con un disparador y no en la función que purga.** Borrar una
--    petición se lleva sus avances en cascada, y de esos también hay que
--    avisar. El disparador los ve todos, vengan de donde vengan.
--
-- 5. **Cada tabla va por separado.** Que una falle no puede dejar las demás
--    sin purgar. Lo que falte se reintenta al día siguiente.
--
-- 6. **Los archivos van aparte**, como en la 0021: SQL no puede borrarlos de
--    Storage. Se borran los de las fichas **purgadas**, no los que no tienen
--    ficha: un archivo sin ficha puede ser uno que está terminando de subir.
--
-- Reversión: `select cron.unschedule('qfaith-purgar-papelera');` detiene el
-- proceso. Lo ya purgado no se puede recuperar, que es de lo que se trata.

-- ── La fecha la pone el servidor ─────────────────────────────────────────

create or replace function public.fn_fechar_papelera()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.deleted_at is null then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    if old.deleted_at is not null then
      new.deleted_at := old.deleted_at;
      return new;
    end if;
  end if;
  new.deleted_at := now();
  return new;
end
$$;

-- ── Lo que queda después ─────────────────────────────────────────────────

create table public.purged_records (
  user_id uuid not null references auth.users (id) on delete cascade,
  entity_type varchar(40) not null,
  entity_id uuid not null,
  -- De la misma secuencia que los registros: con un solo cursor, cada
  -- dispositivo sabe hasta dónde ha leído de lo uno y de lo otro.
  revision bigint not null,
  purged_at timestamptz not null default now(),
  -- Lo mismo se puede purgar dos veces: alguien lo recupera desde un teléfono
  -- que llevaba meses sin conexión y lo vuelve a borrar. Vale el último aviso.
  primary key (user_id, entity_type, entity_id)
);

comment on table public.purged_records is
  'Qué registros han desaparecido de la papelera, para que los demás dispositivos '
  'quiten su copia. Solo identificadores: nunca qué decían.';

create index purged_records_user_revision_idx on public.purged_records (user_id, revision);

alter table public.purged_records enable row level security;
alter table public.purged_records force row level security;
revoke all on public.purged_records from anon, authenticated;
grant select on public.purged_records to authenticated;

create policy purged_records_lectura_propia on public.purged_records
  for select using (user_id = (select auth.uid()));

create or replace function public.fn_anotar_purga()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  -- Si es la cuenta entera la que se va, no queda nadie a quien avisar.
  if exists (select 1 from auth.users where id = old.user_id) then
    insert into public.purged_records (user_id, entity_type, entity_id, revision)
    values (old.user_id, tg_table_name, old.id, nextval('public.sync_revision_seq'))
    on conflict (user_id, entity_type, entity_id)
      do update set revision = excluded.revision, purged_at = now();
  end if;
  return null;
end
$$;

revoke all on function public.fn_anotar_purga() from public, anon, authenticated;

-- ── En cada tabla ────────────────────────────────────────────────────────
--
-- Una tabla sincronizable nueva necesita sus dos disparadores. Si se olvidan,
-- lo dice la batería 10.

do $$
declare
  v_tabla text;
begin
  foreach v_tabla in array array[
    'journal_entries', 'prayers', 'prayer_updates', 'habits', 'habit_logs',
    'bible_notes', 'bible_highlights', 'bible_bookmarks', 'life_library_items',
    'memorials', 'ai_conversations', 'ai_messages', 'sermon_notes', 'sermon_actions',
    'spiritual_pulses', 'user_reading_plans', 'reading_progress', 'private_media'
  ] loop
    -- Ver decisión 2. Antes de poner el disparador, que ya no dejaría mover la
    -- fecha. La revisión sube sola, así que los dispositivos se enteran.
    execute format(
      'update public.%I set deleted_at = now() where deleted_at is not null', v_tabla);

    execute format(
      'create trigger %I before insert or update on public.%I
         for each row execute function public.fn_fechar_papelera()',
      v_tabla || '_papelera', v_tabla);
    execute format(
      'create trigger %I after delete on public.%I
         for each row execute function public.fn_anotar_purga()',
      v_tabla || '_purga', v_tabla);

    -- Sin él, la purga recorrería cada noche todo lo de todo el mundo para
    -- encontrar lo poco que hay borrado.
    execute format(
      'create index if not exists %I on public.%I (deleted_at) where deleted_at is not null',
      v_tabla || '_papelera_idx', v_tabla);
  end loop;
end
$$;

-- Purgar una petición se lleva en cascada lo que se compartió de ella, y este
-- era el único de esos enlaces que se buscaba recorriendo la tabla entera.
create index if not exists prayer_shares_prayer_idx on public.prayer_shares (prayer_id);

-- ── La purga ─────────────────────────────────────────────────────────────

create or replace function public.fn_purgar_papelera(p_maximo integer default 5000)
returns table (purgados bigint, tablas_fallidas integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tabla regclass;
  v_filas bigint;
begin
  purgados := 0;
  tablas_fallidas := 0;

  -- Las tablas son las que avisan de lo que purgan. Purgar una que no avisara
  -- dejaría la copia de los demás dispositivos donde está.
  for v_tabla in
    select tgrelid::regclass
      from pg_trigger
     where tgfoid = 'public.fn_anotar_purga()'::regprocedure
     order by tgrelid::regclass::text
  loop
    begin
      -- `for update`: quien lo esté sacando de la papelera en este momento
      -- llega antes o después, nunca a medias. `skip locked`: si está en ello
      -- ahora mismo, se le deja.
      execute format(
        'with vencidos as (
           select id from %1$s
            where deleted_at <= now() - interval ''30 days''
            order by deleted_at
            limit $1
              for update skip locked
         )
         delete from %1$s registro using vencidos where registro.id = vencidos.id',
        v_tabla) using p_maximo;
      get diagnostics v_filas = row_count;
      purgados := purgados + v_filas;
    exception
      when others then
        tablas_fallidas := tablas_fallidas + 1;
        -- Solo la tabla y el código. El texto del error puede llevar datos de
        -- la fila (invariante 2).
        raise warning 'No se pudo purgar % (%)', v_tabla, sqlstate;
    end;
  end loop;

  return next;
end
$$;

comment on function public.fn_purgar_papelera(integer) is
  'Borra lo que lleva 30 días en la papelera. El plazo es el mismo que enseña la '
  'aplicación (DIAS_DE_PAPELERA): si cambia aquí, cambia allí.';

-- Nadie con sesión: lo que alguien borra puede sacarlo de la papelera, y si
-- pudiera vaciarla, quien robara la sesión también.
revoke all on function public.fn_purgar_papelera(integer) from public, anon, authenticated;
grant execute on function public.fn_purgar_papelera(integer) to service_role;

-- ── Los archivos de las fichas purgadas ──────────────────────────────────
--
-- La misma función que ya llama `limpieza`, con el mismo nombre para no tener
-- que volver a desplegarla.

create or replace function public.fn_archivos_sin_cuenta(p_maximo integer default 500)
returns setof text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select objeto.name
    from storage.objects objeto
   where objeto.bucket_id = 'archivos-privados'
     and (
       not exists (
         select 1 from auth.users usuario
          where usuario.id::text = split_part(objeto.name, '/', 1)
       )
       or (
         -- La ruta es siempre {user_id}/{id} (0016).
         objeto.name in (
           select purgado.user_id::text || '/' || purgado.entity_id::text
             from public.purged_records purgado
            where purgado.entity_type = 'private_media'
         )
         -- Purgada y vuelta a subir desde otro dispositivo: vuelve a usarse.
         and not exists (
           select 1 from public.private_media ficha where ficha.storage_path = objeto.name
         )
       )
     )
   order by objeto.name
   limit p_maximo;
$$;

comment on function public.fn_archivos_sin_cuenta(integer) is
  'Archivos cuyo dueño ya no existe o cuya ficha se purgó. Los borra la función '
  'Edge `limpieza`.';

revoke all on function public.fn_archivos_sin_cuenta(integer) from public, anon, authenticated;
grant execute on function public.fn_archivos_sin_cuenta(integer) to service_role;

-- ── Todos los días ───────────────────────────────────────────────────────
--
-- Después de eliminar cuentas (03:17) y antes de que `limpieza` pase por los
-- archivos (03:47). Igual que en la 0021: en local se salta con un aviso, y en
-- el proyecto real la migración falla entera si no se puede programar.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule(
      'qfaith-purgar-papelera',
      '37 3 * * *',
      'select * from public.fn_purgar_papelera()'
    );
  else
    raise notice 'pg_cron no está disponible: la papelera no se vaciará sola.';
  end if;
end
$$;
