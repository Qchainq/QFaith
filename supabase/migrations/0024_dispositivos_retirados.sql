-- Migración 0024 — Un dispositivo retirado deja de poder entrar (Documento 5).
--
-- «Un dispositivo revocado no puede sincronizar.» Hasta ahora retirar uno solo
-- cambiaba una palabra en la lista: ese teléfono seguía teniendo su sesión, y con
-- ella leía y escribía igual que antes.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **Se ata cada dispositivo a la sesión con la que habla.** El identificador
--    de la sesión va dentro del token y lo firma Supabase, así que el dispositivo
--    no lo puede inventar ni callar. Un campo mandado por el cliente sí podría.
--
-- 2. **Al retirarlo se borra su sesión.** Con eso no puede renovar el token ni
--    cambiar la contraseña o el correo de la cuenta, que es lo peor que podría
--    hacer quien se encuentre un teléfono.
--
-- 3. **Y además se le cierran las tablas.** Un token ya emitido vale hasta una
--    hora aunque su sesión no exista. La política es restrictiva: se suma a las
--    que hay y no puede abrir nada que ellas cierren.
--
-- 4. **Da un error en lugar de cero filas.** Un teléfono que lee «no hay nada»
--    puede creer que la cuenta está vacía y actuar en consecuencia.
--
-- 5. **Retirar no tiene vuelta atrás.** Quien vuelve a entrar en ese teléfono con
--    la contraseña estrena otra fila. Si se pudiera reactivar, bastaría con que
--    la aplicación se diera de alta otra vez para saltárselo.
--
-- 6. **El teléfono retirado puede preguntarlo sin sesión.** Tiene que saber que no
--    es una sesión caducada sin más, porque entonces además borra la clave que
--    guarda. Pregunta con su identificador, que es aleatorio y solo conocen los
--    dispositivos de esa cuenta.
--
-- Reversión: borrar las políticas `dispositivo_autorizado`, el disparador
-- `devices_sesion` y las tres funciones. Lo retirado sigue marcado.

alter table public.devices add column session_id uuid;

comment on column public.devices.session_id is
  'Sesión de Supabase Auth con la que habló por última vez. Lo pone el servidor.';

-- Para mirar en cada consulta si la sesión es de uno retirado.
create index devices_retirados_idx on public.devices (session_id) where status = 'revoked';

create or replace function public.fn_atar_dispositivo_a_su_sesion()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_sesion uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
begin
  if tg_op = 'INSERT' then
    new.session_id := v_sesion;
    return new;
  end if;

  if old.status = 'revoked' then
    return old;
  end if;

  -- Quien retira un teléfono es otro, y no puede dejarle puesta su sesión. Lo
  -- único que distingue al propio dispositivo es que anuncia que está ahí.
  if v_sesion is not null and new.last_seen_at is distinct from old.last_seen_at then
    new.session_id := v_sesion;
  else
    new.session_id := old.session_id;
  end if;

  if new.status = 'revoked' then
    new.session_id := old.session_id;
    new.push_token := null;
    begin
      delete from auth.sessions where id = old.session_id and user_id = old.user_id;
    exception
      -- Si la plataforma dejara de permitirlo, retirar tiene que seguir
      -- funcionando: las tablas se le cierran igual.
      when insufficient_privilege then null;
    end;
  end if;
  return new;
end
$$;

revoke all on function public.fn_atar_dispositivo_a_su_sesion() from public, anon, authenticated;

create trigger devices_sesion
  before insert or update on public.devices
  for each row execute function public.fn_atar_dispositivo_a_su_sesion();

-- `security definer` porque `devices` tiene esta misma política: preguntarle como
-- usuario volvería a llamar aquí.
create or replace function public.fn_dispositivo_autorizado()
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if exists (
    select 1 from public.devices
     where session_id = nullif(auth.jwt() ->> 'session_id', '')::uuid
       and user_id = auth.uid()
       and status = 'revoked'
  ) then
    -- PostgREST convierte `PTnnn` en ese código HTTP. La aplicación lo reconoce
    -- y cierra la sesión de ese teléfono.
    raise exception using errcode = 'PT401', message = 'dispositivo retirado';
  end if;
  return true;
end
$$;

revoke all on function public.fn_dispositivo_autorizado() from public, anon;
grant execute on function public.fn_dispositivo_autorizado() to authenticated;

create or replace function public.fn_dispositivos_retirados(p_dispositivos uuid[])
returns setof uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select id from public.devices where id = any (p_dispositivos[1:20]) and status = 'revoked';
$$;

revoke all on function public.fn_dispositivos_retirados(uuid[]) from public;
grant execute on function public.fn_dispositivos_retirados(uuid[]) to anon, authenticated;

-- ── En cada tabla ────────────────────────────────────────────────────────
--
-- En todas, también en las que no son privadas: es más fácil comprobar que no
-- falta ninguna que razonar cuáles sobran. Una tabla nueva necesita la suya; si
-- se olvida, lo dice la batería 11.

do $$
declare
  v_tabla text;
begin
  for v_tabla in
    select c.relname from pg_class c
     where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relrowsecurity
  loop
    execute format(
      'create policy dispositivo_autorizado on public.%I as restrictive for all to authenticated '
      'using ((select public.fn_dispositivo_autorizado()))', v_tabla);
  end loop;
end $$;

create policy dispositivo_autorizado on storage.objects
  as restrictive for all to authenticated
  using (bucket_id <> 'archivos-privados' or (select public.fn_dispositivo_autorizado()));
