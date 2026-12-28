-- Migración 0028 — El estado de una cuenta no lo pone su dueño.
--
-- `profiles` se podía escribir entera, `account_status` incluida: a quien se le
-- suspendiera la cuenta le bastaría con volver a ponerla activa. Hoy ninguna política
-- la mira, así que nadie ha ganado nada con ello, pero el día en que una lo haga
-- tiene que poder fiarse.
--
-- Se conceden una a una las columnas que rellena la persona. `id` está entre las que
-- se pueden actualizar porque la aplicación guarda con «inserta o actualiza», que las
-- reescribe todas; a otra persona no se la puede llevar, porque la política lo impide.
--
-- Compatible con cualquier versión de la aplicación: ninguna escribe las demás.
--
-- Para volver atrás: grant insert, update on public.profiles to authenticated;

revoke insert, update on public.profiles from authenticated;
grant insert (id, display_name, avatar_path, language_code, timezone, country_code,
              birth_year, onboarding_completed)
  on public.profiles to authenticated;
grant update (id, display_name, avatar_path, language_code, timezone, country_code,
              birth_year, onboarding_completed)
  on public.profiles to authenticated;
