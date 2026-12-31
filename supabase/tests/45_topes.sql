-- Los topes de la migración 0045: que una sola cuenta no pueda gastar lo de todas.
--
-- Datos ficticios (invariante 15).

\set ON_ERROR_STOP on

reset role;
select set_config('request.jwt.claims', '', false);
select set_config('request.jwt.claim.sub', '', false);

insert into auth.users (id, email) values
  ('45000000-0000-4000-8000-000000000001', 'una-45@ejemplo.invalid'),
  ('45000000-0000-4000-8000-000000000002', 'otra-45@ejemplo.invalid');
insert into public.churches (id, name, slug) values
  ('45000000-0000-4000-8000-0000000000a1', 'Iglesia cuarenta y cinco', 'cuarenta-y-cinco');

create function pg_temp.persona45(p_quien int) returns uuid language sql immutable as $$
  select ('45000000-0000-4000-8000-00000000000' || p_quien)::uuid;
$$;

create function pg_temp.soy45(p_quien int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', pg_temp.persona45(p_quien)::text, false);
$$;

create function pg_temp.debe45(p_que text, p_bien boolean) returns void
language plpgsql as $$
begin
  if p_bien is distinct from true then
    raise exception 'FALLO: %', p_que;
  end if;
end $$;

/** Lo que se intenta tiene que dar ese error, y no otro ni ninguno. */
create function pg_temp.da45(p_codigo text, p_que text, p_sql text) returns void
language plpgsql as $$
declare
  v_dio text := 'ninguno';
begin
  begin
    execute p_sql;
  exception when others then
    v_dio := sqlstate;
  end;
  if v_dio <> p_codigo then
    raise exception 'FALLO: % (dio %, y tenía que dar %)', p_que, v_dio, p_codigo;
  end if;
end $$;

create function pg_temp.escribe45(p_cuanto int) returns void language sql as $$
  insert into public.journal_entries
    (user_id, encrypted_payload, key_id, nonce, entry_type, entry_date)
  values (auth.uid(), repeat('x', p_cuanto), gen_random_uuid(), 'n', 'reflection', current_date);
$$;

-- ── Nada de lo que escribe la aplicación se queda sin tope ───────────────

do $$
declare
  v_faltan text;
begin
  select string_agg(c.table_name || '.' || c.column_name, ', ') into v_faltan
    from information_schema.columns c
   where c.table_schema = 'public'
     and (c.data_type in ('text', 'jsonb')
          or (c.data_type = 'character varying' and c.character_maximum_length is null))
     and (has_column_privilege('authenticated',
            format('public.%I', c.table_name)::regclass, c.column_name, 'insert')
          or has_column_privilege('authenticated',
            format('public.%I', c.table_name)::regclass, c.column_name, 'update'))
     and not exists (
       select 1 from pg_constraint r
        where r.conrelid = format('public.%I', c.table_name)::regclass
          and r.contype = 'c'
          and pg_get_constraintdef(r.oid) like '%octet_length(' || case
                when c.data_type = 'jsonb' then '(' || c.column_name || ')::text)'
                else c.column_name || ')' end || ' <= %');
  if v_faltan is not null then
    raise exception 'Se puede escribir sin tope de tamaño en: %', v_faltan;
  end if;

  select string_agg(c.relname, ', ') into v_faltan
    from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
     and (has_any_column_privilege('authenticated', c.oid, 'insert')
          or has_any_column_privilege('authenticated', c.oid, 'update'))
     and not exists (
       select 1 from pg_trigger d
        where d.tgrelid = c.oid
          and d.tgfoid = 'public.fn_medir_lo_escrito()'::regprocedure);
  if v_faltan is not null then
    raise exception 'Se puede escribir sin que se mida en: %', v_faltan;
  end if;
end $$;

-- ── Las consultas de la Biblia ───────────────────────────────────────────

set role authenticated;
select pg_temp.soy45(1);
select pg_temp.debe45('caben las dos del tope',
  public.fn_contar_consulta_biblia(2) and public.fn_contar_consulta_biblia(2));
select pg_temp.debe45('y ninguna más', not public.fn_contar_consulta_biblia(2));
select pg_temp.debe45('un tope de cero, negativo o sin tope lo cierra',
  not public.fn_contar_consulta_biblia(0) and not public.fn_contar_consulta_biblia(-1)
  and not public.fn_contar_consulta_biblia(null));
select pg_temp.soy45(2);
select pg_temp.debe45('lo que gasta una persona no se lo quita a otra',
  public.fn_contar_consulta_biblia(1));

select pg_temp.da45('42501', 'alguien leyó los contadores', 'select * from public.daily_usage');
select pg_temp.da45('42501', 'alguien se puso el contador a cero',
  'update public.daily_usage set amount = 1');
select pg_temp.da45('42501', 'alguien borró su contador', 'delete from public.daily_usage');
select pg_temp.da45('42501', 'alguien gastó lo de otra persona',
  $$select public.fn_cabe_hoy(pg_temp.persona45(1), 'biblia', 1, 100)$$);

-- Al día siguiente empieza de cero, y de ayer no queda nada.
reset role;
select pg_temp.debe45('una fila por persona y cosa, y lo que no cupo no suma',
  (select array_agg(amount order by user_id) = array[2, 1]::bigint[] from public.daily_usage
    where kind = 'biblia' and user_id::text like '45000000-%'));
update public.daily_usage set usage_date = usage_date - 1 where user_id = pg_temp.persona45(1);
set role authenticated;
select pg_temp.soy45(1);
select pg_temp.debe45('mañana se puede seguir', public.fn_contar_consulta_biblia(1));
reset role;
select pg_temp.debe45('y no se arrastra lo de ayer',
  (select count(*) = 1 and min(amount) = 1
          and min(usage_date) = (now() at time zone 'utc')::date
     from public.daily_usage where user_id = pg_temp.persona45(1) and kind = 'biblia'));

set role anon;
select pg_temp.da45('42501', 'alguien sin cuenta gastó consultas',
  'select public.fn_contar_consulta_biblia(5)');
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '', false);
select pg_temp.da45('42501', 'alguien sin identificar gastó consultas',
  'select public.fn_contar_consulta_biblia(5)');

-- ── Lo que se escribe ────────────────────────────────────────────────────

select pg_temp.soy45(1);
-- Un millón y medio: una entrada larguísima cabe.
select pg_temp.escribe45(1500000);
select pg_temp.da45('23514', 'cabe un registro sin fin', 'select pg_temp.escribe45(2000001)');
select pg_temp.da45('23514', 'cabe un nombre de aparato sin fin',
  $$insert into public.devices (user_id, device_public_id, device_name, platform)
    values (auth.uid(), 'largo-45', repeat('x', 4001), 'ios')$$);
-- La ficha de una foto lleva dentro su miniatura: con el tope de un nombre no subiría ninguna.
insert into public.private_media
    (id, user_id, owner_type, owner_id, storage_path, encrypted_file_key, file_nonce, mime_type,
     encrypted_original_name, file_size_bytes, content_hash, key_id)
  values ('45000000-0000-4000-8000-0000000000f0', auth.uid(), 'journal', gen_random_uuid(),
    auth.uid()::text || '/45000000-0000-4000-8000-0000000000f0', 'k', 'n', 'image/jpeg',
    repeat('x', 90000), 1, 'h', gen_random_uuid());
select pg_temp.da45('PT429', 'se pudo escribir sin fin en un día',
  'select pg_temp.escribe45(1900000) from generate_series(1, 12)');
select pg_temp.debe45('de lo que no cupo no queda nada',
  (select count(*) = 1 from public.journal_entries));
select pg_temp.soy45(2);
select pg_temp.escribe45(1000);
select pg_temp.debe45('a otra persona no le quita sitio',
  (select count(*) = 1 from public.journal_entries));

-- El servidor, por su cuenta, no gasta lo de nadie.
reset role;
select pg_temp.soy45(2);
create temp table antes45 as select amount from public.daily_usage
  where user_id = pg_temp.persona45(2) and kind = 'escrito';
update public.journal_entries set nonce = 'n2' where user_id = pg_temp.persona45(2);
select pg_temp.debe45('lo que hace el servidor no se apunta',
  (select u.amount = a.amount from public.daily_usage u, antes45 a
    where u.user_id = pg_temp.persona45(2) and u.kind = 'escrito'));
drop table antes45;

-- ── Los archivos ─────────────────────────────────────────────────────────

create function pg_temp.sube45(p_nombre text) returns void language sql as $$
  insert into storage.objects (bucket_id, name, owner)
  values ('archivos-privados', auth.uid()::text || '/' || p_nombre, auth.uid());
$$;

set role authenticated;
select pg_temp.soy45(1);
select pg_temp.sube45('uno');
reset role;
-- El tamaño lo pone Storage. Un giga menos un byte: queda sitio.
update storage.objects set metadata = jsonb_build_object('size', 1024 * 1024 * 1024 - 1)
 where name = pg_temp.persona45(1)::text || '/uno';
set role authenticated;
select pg_temp.soy45(1);
select pg_temp.sube45('dos');
reset role;
update storage.objects set metadata = '{"size": 1}'
 where name = pg_temp.persona45(1)::text || '/dos';
set role authenticated;
select pg_temp.soy45(1);
select pg_temp.da45('42501', 'se subió un archivo sin sitio', $$select pg_temp.sube45('tres')$$);
select pg_temp.debe45('los que ya tenía se siguen viendo',
  (select count(*) = 2 from storage.objects));
select pg_temp.soy45(2);
select pg_temp.sube45('uno');
select pg_temp.debe45('a otra persona no le quita sitio',
  (select count(*) = 1 from storage.objects));
select set_config('request.jwt.claim.sub', '', false);
set role anon;
select pg_temp.da45('42501', 'alguien sin cuenta preguntó por el sitio',
  'select public.fn_cabe_otro_archivo()');
reset role;

-- ── Los códigos de iglesia ───────────────────────────────────────────────

set role authenticated;
select pg_temp.soy45(1);
select pg_temp.debe45('un código que está la encuentra',
  (select name = 'Iglesia cuarenta y cinco' from public.iglesia_por_codigo(' Cuarenta-Y-Cinco ')));
select pg_temp.debe45('uno que no, nada', not exists (select 1 from public.iglesia_por_codigo('no-45')));
select pg_temp.debe45('hasta sesenta al día',
  (select count(*) = 0 from generate_series(1, 58) n,
     lateral public.iglesia_por_codigo('no-45-' || n)));
select pg_temp.da45('PT429', 'se pudieron probar códigos sin fin',
  $$select * from public.iglesia_por_codigo('cuarenta-y-cinco')$$);
select pg_temp.debe45('preguntar sin código no cuenta, ni aun así',
  not exists (select 1 from public.iglesia_por_codigo('')));
select pg_temp.soy45(2);
select pg_temp.debe45('y otra persona sigue pudiendo',
  (select count(*) = 1 from public.iglesia_por_codigo('cuarenta-y-cinco')));

-- ── Con la cuenta se va también esto ─────────────────────────────────────

reset role;
select set_config('request.jwt.claim.sub', '', false);
delete from storage.objects where name like '45000000-%';
delete from auth.users where id::text like '45000000-%';
select pg_temp.debe45('no queda contador de quien ya no tiene cuenta',
  not exists (select 1 from public.daily_usage where user_id::text like '45000000-%'));
delete from public.churches where id = '45000000-0000-4000-8000-0000000000a1';

select 'Los topes: verificado' as resultado;
