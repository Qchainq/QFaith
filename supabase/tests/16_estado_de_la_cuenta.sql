-- Cada persona rellena su perfil, pero no decide el estado de su cuenta.

\set ON_ERROR_STOP on

insert into auth.users (id, email) values
  ('f1a00000-0000-4000-8000-000000000001', 'gonzalo@ejemplo.invalid'),
  ('f1a00000-0000-4000-8000-000000000002', 'helena@ejemplo.invalid');

begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"f1a00000-0000-4000-8000-000000000001","role":"authenticated"}';

-- Como lo escribe la aplicación: la primera vez inserta, y las demás actualiza.
insert into public.profiles (id, display_name, onboarding_completed)
values ('f1a00000-0000-4000-8000-000000000001', 'Gonzalo', true)
on conflict (id) do update
  set id = excluded.id, display_name = excluded.display_name,
      onboarding_completed = excluded.onboarding_completed;
insert into public.profiles (id, language_code, timezone, country_code, birth_year)
values ('f1a00000-0000-4000-8000-000000000001', 'en', 'America/Bogota', 'CO', 1990)
on conflict (id) do update
  set id = excluded.id, language_code = excluded.language_code, timezone = excluded.timezone,
      country_code = excluded.country_code, birth_year = excluded.birth_year;

do $$
begin
  if not exists (select 1 from public.profiles
                  where display_name = 'Gonzalo' and country_code = 'CO'
                    and account_status = 'active') then
    raise exception 'El perfil no se ha guardado';
  end if;

  begin
    update public.profiles set account_status = 'suspended';
    raise exception 'FALLO: ha cambiado el estado de su cuenta';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.profiles (id, account_status)
    values ('f1a00000-0000-4000-8000-000000000001', 'suspended')
    on conflict (id) do update set account_status = excluded.account_status;
    raise exception 'FALLO: ha cambiado el estado de su cuenta al insertar';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.profiles set deleted_at = now();
    raise exception 'FALLO: ha marcado como borrado su perfil';
  exception when insufficient_privilege then null;
  end;
  -- Poder escribir `id` no es poder quedarse con el perfil de otra persona.
  begin
    update public.profiles set id = 'f1a00000-0000-4000-8000-000000000002';
    raise exception 'FALLO: ha pasado su perfil a otra persona';
  exception when insufficient_privilege then null;
  end;
end $$;
rollback;
