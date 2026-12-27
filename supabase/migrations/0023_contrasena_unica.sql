-- Migración 0023 — El contenido se abre con la contraseña (Documento 5).
--
-- Antes la clave maestra se cerraba con una frase de 24 palabras. Ahora se
-- cierra con una llave que sale de la contraseña, en el teléfono.
--
-- ── Decisiones de diseño (Opus) ──────────────────────────────────────────
--
-- 1. **El servidor sigue sin poder abrir nada.** Lo que recibe Supabase Auth ya
--    no es la contraseña de la persona, sino un secreto derivado de ella, y con
--    ese secreto no se puede calcular la llave del sobre. Ver
--    `src/shared/services/crypto/contrasena.ts`.
--
-- 2. **`frase` se sigue admitiendo.** Rechazarla haría fallar esta migración si
--    queda alguna cuenta de prueba, y esa fila se sustituye sola la primera vez
--    que su dueño entra.
--
-- 3. **Los mínimos de Argon2id no se tocan.** Ahora importan más: la contraseña
--    la elige una persona y la frase la elegía el azar.
--
-- Reversión: volver a poner la restricción con solo 'frase' exige que antes no
-- quede ninguna fila con 'contrasena'. No se debe hacer con cuentas reales.

alter table public.recovery_configurations
  drop constraint recovery_configurations_metodo_valido;

alter table public.recovery_configurations
  add constraint recovery_configurations_metodo_valido
    check (recovery_method in ('contrasena', 'frase'));

alter table public.recovery_configurations
  alter column recovery_method set default 'contrasena';

comment on table public.recovery_configurations is
  'La clave maestra cerrada con la contraseña, y cómo se derivó. Nunca la contraseña.';
comment on column public.recovery_configurations.encrypted_recovery_envelope is
  'Lo abre una llave derivada de la contraseña que nunca sale del teléfono.';
comment on column public.user_key_envelopes.key_type is
  'contenido: clave de un tipo de contenido. maestra_envuelta: una clave maestra anterior cerrada con la actual.';
