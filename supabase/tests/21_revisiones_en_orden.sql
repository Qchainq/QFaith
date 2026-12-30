-- Las revisiones de una persona se ven en el orden en que se dan.
--
-- Para verlo desordenarse harían falta dos conexiones a la vez, y aquí hay una. Lo que se
-- comprueba es lo que lo impide: que quien escribe tiene el turno de esa persona, y solo el
-- suyo, hasta que confirma; y que nadie reparte revisiones por otro lado.

\set ON_ERROR_STOP on

-- ── Una sola función las reparte ─────────────────────────────────────────

do $$
declare
  v_funciones text;
  v_cuerpo text;
begin
  select string_agg(proname, ', ' order by proname) into v_funciones
    from pg_proc where prosrc like '%sync_revision_seq%';
  if v_funciones <> 'fn_siguiente_revision' then
    raise exception 'Se reparten revisiones sin pedir el turno: %', v_funciones;
  end if;

  -- Recibirla y esperar después dejaría el mismo hueco.
  select prosrc into v_cuerpo from pg_proc where proname = 'fn_siguiente_revision';
  if strpos(v_cuerpo, 'pg_advisory_xact_lock') not between 1 and strpos(v_cuerpo, 'nextval') then
    raise exception 'La revisión se recibe antes de tener el turno';
  end if;

  if has_function_privilege('authenticated', 'public.fn_siguiente_revision(uuid)', 'EXECUTE')
     or has_function_privilege('anon', 'public.fn_siguiente_revision(uuid)', 'EXECUTE') then
    raise exception 'FALLO GRAVE: cualquiera puede dejar esperando a otra persona';
  end if;
end $$;

-- ── Reparto ──────────────────────────────────────────────────────────────
--
-- Irene y Bruno escriben cada uno lo suyo. Datos ficticios (invariante 15).

insert into auth.users (id, email) values
  ('0de00000-0000-4000-8000-000000000001', 'irene.orden@ejemplo.invalid'),
  ('0de00000-0000-4000-8000-000000000002', 'bruno.orden@ejemplo.invalid');

create function pg_temp.turnos() returns bigint language sql as $$
  select count(*) from pg_locks
   where locktype = 'advisory' and mode = 'ExclusiveLock' and granted and pid = pg_backend_pid()
$$;
create function pg_temp.escribir(p_quien uuid) returns uuid language sql as $$
  insert into public.prayers (user_id, encrypted_payload, key_id, nonce)
  values (p_quien, 'criptograma', gen_random_uuid(), 'n') returning id
$$;

-- ── El turno es de cada uno y dura hasta confirmar ───────────────────────

begin;
do $$
declare
  v_irene constant uuid := '0de00000-0000-4000-8000-000000000001';
begin
  if pg_temp.turnos() <> 0 then raise exception 'Se empieza con un turno puesto'; end if;
  perform pg_temp.escribir(v_irene);
  if pg_temp.turnos() <> 1 then raise exception 'Se escribe sin pedir el turno'; end if;
  update public.prayers set nonce = 'n2' where user_id = v_irene;
  if pg_temp.turnos() <> 1 then raise exception 'Una persona tiene más de un turno'; end if;
  perform pg_temp.escribir('0de00000-0000-4000-8000-000000000002');
  if pg_temp.turnos() <> 2 then raise exception 'Dos personas distintas se esperan'; end if;
end $$;
commit;

do $$
begin
  if pg_temp.turnos() <> 0 then raise exception 'El turno no se suelta al confirmar'; end if;
end $$;

-- ── También al purgar ────────────────────────────────────────────────────

begin;
do $$
declare
  v_irene constant uuid := '0de00000-0000-4000-8000-000000000001';
  v_ultima bigint;
begin
  select max(revision) into v_ultima from public.sync_change_log where user_id = v_irene;
  delete from public.prayers where user_id = v_irene;
  if pg_temp.turnos() <> 1 then raise exception 'Se purga sin pedir el turno'; end if;
  if (select max(revision) from public.purged_records where user_id = v_irene) <= v_ultima then
    raise exception 'El aviso de purga no va detrás de los cambios';
  end if;
end $$;
rollback;

-- ── Lo demás sigue igual ─────────────────────────────────────────────────

do $$
begin
  if exists (
    select 1 from public.prayers p
     where user_id in ('0de00000-0000-4000-8000-000000000001',
                       '0de00000-0000-4000-8000-000000000002')
       and sync_revision is distinct from (select max(revision) from public.sync_change_log c
                                            where c.entity_id = p.id and c.user_id = p.user_id)
  ) then
    raise exception 'La fila no lleva la revisión que consta en la bitácora';
  end if;
end $$;

delete from auth.users where email in ('irene.orden@ejemplo.invalid', 'bruno.orden@ejemplo.invalid');
