-- Los tipos de aviso apagados: quien no toca nada no cambia, solo entra lo de la lista, la
-- seguridad no se puede apagar, y nadie ve ni toca lo de otra persona.

\set ON_ERROR_STOP on

reset role;

insert into auth.users (id, email)
  select ('24000000-0000-4000-8000-00000000000' || n)::uuid, 'persona-24-' || n || '@ejemplo.invalid'
    from generate_series(1, 2) n;

create or replace function pg_temp.soy(p_quien int) returns void language sql as $$
  select set_config('request.jwt.claim.sub',
    '24000000-0000-4000-8000-00000000000' || p_quien, false);
$$;
create or replace function pg_temp.debe(p_que text, p_bien boolean) returns void
language plpgsql as $$
begin
  if p_bien is not true then
    raise exception 'No se cumple: %', p_que;
  end if;
end $$;
/** Como lo pide la aplicación: crear y cambiar son lo mismo. */
create or replace function pg_temp.apagar(p_cuales text[]) returns void language sql as $$
  insert into public.user_settings (user_id, muted_notification_categories)
    values (auth.uid(), p_cuales)
    on conflict (user_id) do update
      set muted_notification_categories = excluded.muted_notification_categories;
$$;
create or replace function pg_temp.no_entra(p_que text, p_cuales text[]) returns void
language plpgsql as $$
begin
  begin
    perform pg_temp.apagar(p_cuales);
  exception
    when check_violation or not_null_violation then return;
  end;
  raise exception 'FALLO GRAVE: %', p_que;
end $$;
create or replace function pg_temp.apagados() returns text[] language sql as $$
  select muted_notification_categories from public.user_settings where user_id = auth.uid();
$$;

set role authenticated;

-- ── Lo que se puede apagar ───────────────────────────────────────────────

select pg_temp.soy(1);
insert into public.user_settings (user_id) values (auth.uid());
select pg_temp.debe('quien no ha elegido nada los tiene todos', pg_temp.apagados() = '{}');

select pg_temp.apagar(array['habito', 'oracion']);
select pg_temp.debe('se guardan los que se apagan', pg_temp.apagados() = array['habito', 'oracion']);
select pg_temp.apagar(array[
  'habito', 'oracion', 'devocional', 'lectura', 'sermon', 'agenda', 'finanzas',
  'evento', 'iglesia', 'respaldo', 'resumen', 'promocional'
]);
select pg_temp.debe('se pueden apagar todos los que hay', cardinality(pg_temp.apagados()) = 12);

select pg_temp.no_entra('se pudo apagar la seguridad', array['seguridad']);
select pg_temp.no_entra('se pudo apagar la seguridad entre otros', array['habito', 'seguridad']);
select pg_temp.no_entra('entró un tipo que no existe', array['Por la salud de Marta']);
select pg_temp.no_entra('entró un hueco', array['habito', null]);
select pg_temp.no_entra('entró un nulo en vez de una lista', null);
select pg_temp.no_entra('entró el mismo sin fin', array_fill('habito'::text, array[13]));
select pg_temp.debe('lo que no entra no cambia nada', cardinality(pg_temp.apagados()) = 12);

select pg_temp.apagar('{}');
select pg_temp.debe('se pueden volver a encender', pg_temp.apagados() = '{}');

-- ── De quién es ──────────────────────────────────────────────────────────

select pg_temp.apagar(array['agenda']);
select pg_temp.soy(2);
select pg_temp.debe('nadie ve lo que ha apagado otra persona',
  not exists (select 1 from public.user_settings where 'agenda' = any (muted_notification_categories)));
update public.user_settings set muted_notification_categories = '{}'
 where user_id = '24000000-0000-4000-8000-000000000001';
select pg_temp.soy(1);
select pg_temp.debe('ni se lo enciende', pg_temp.apagados() = array['agenda']);

reset role;
delete from auth.users where email like 'persona-24-%';
