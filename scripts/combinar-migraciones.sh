#!/usr/bin/env bash
# Regenera supabase/esquema-completo.sql a partir de las migraciones, y
# opcionalmente un archivo con solo las que faltan por aplicar.
#
# Estos archivos existen solo por comodidad, para pegarlos de una vez en el
# editor SQL del panel de Supabase. La fuente de verdad son siempre los
# archivos de supabase/migrations/.
#
# Uso:
#   npm run sql:combinar              → esquema completo, desde cero
#   npm run sql:pendientes 0006       → solo de la 0006 en adelante
#
# El editor de Supabase ejecuta todo lo pegado en una única transacción: si
# una sola sentencia falla, no se aplica nada. Por eso volver a pegar el
# esquema completo sobre una base que ya tiene parte aplicada no rompe nada,
# pero tampoco avanza: falla en el primer `create type` que ya existe.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

DESDE="${1:-}"

if [[ -z "$DESDE" ]]; then
  DESTINO=supabase/esquema-completo.sql
  TITULO='QFaith · Esquema completo'
  DETALLE='Concatenación de todos los archivos de supabase/migrations/ en orden.'
else
  DESTINO=supabase/migraciones-pendientes.sql
  TITULO="QFaith · Migraciones desde la $DESDE"
  DETALLE="Solo las migraciones $DESDE en adelante. Para una base que ya tiene
-- aplicadas las anteriores. Comprueba en cuál estás con:
--
--   select version from public.schema_migrations order by version;"
fi

# Entre qué va cada migración en el archivo de las pendientes.
ETIQUETA='$migracion$'

ARCHIVOS=()
ANTERIOR=""
for archivo in supabase/migrations/*.sql; do
  nombre="$(basename "$archivo")"
  if [[ -n "$DESDE" && "${nombre%%_*}" < "$DESDE" ]]; then
    ANTERIOR="${nombre%.sql}"
    continue
  fi
  ARCHIVOS+=("$archivo")
done

if [[ ${#ARCHIVOS[@]} -eq 0 ]]; then
  echo "✗ No hay migraciones desde la $DESDE" >&2
  exit 1
fi
ULTIMA="$(basename "${ARCHIVOS[${#ARCHIVOS[@]} - 1]}" .sql)"

{
  printf -- '-- ═══════════════════════════════════════════════════════════════════════\n'
  printf -- '-- %s\n' "$TITULO"
  printf -- '--\n'
  printf -- '-- ARCHIVO GENERADO. No lo edites: se regenera desde supabase/migrations/.\n'
  printf -- '-- %s\n' "$DETALLE"
  printf -- '--\n'
  printf -- '-- No incluye supabase/tests/00_sustituto_auth.sql, que solo sirve para\n'
  printf -- '-- ejecutar las migraciones en un PostgreSQL local: en Supabase, el esquema\n'
  printf -- '-- `auth` y la función `auth.uid()` los proporciona la propia plataforma.\n'
  printf -- '-- ═══════════════════════════════════════════════════════════════════════\n'

  # Saltarse una no da ningún error al aplicar las siguientes: se nota semanas
  # después, cuando falla lo que dependía de ella.
  if [[ -n "$ANTERIOR" ]]; then
    printf '\ndo $$\nbegin\n'
    printf "  if not exists (select 1 from public.schema_migrations where version = '%s') then\n" "$ANTERIOR"
    printf "    raise exception 'Antes de esto falta aplicar la migración %s. No se ha cambiado nada.';\n" "$ANTERIOR"
    printf '  end if;\n'
    # Pegarlas dos veces pararía igual, en la primera cosa que ya existe, pero con un error
    # que parece una avería.
    printf "  if exists (select 1 from public.schema_migrations where version = '%s') then\n" "$ULTIMA"
    printf "    raise exception 'Estas migraciones ya están puestas. No hay que hacer nada más.';\n"
    printf '  end if;\nend $$;\n'
  fi

  for archivo in "${ARCHIVOS[@]}"; do
    printf '\n-- ───────────────────────────────────────────────────────────\n'
    printf -- '-- %s\n' "$(basename "$archivo")"
    printf -- '-- ───────────────────────────────────────────────────────────\n\n'
    if [[ -z "$ANTERIOR" ]]; then
      cat "$archivo"
      continue
    fi
    # Quien pegó la entrega anterior tiene ya alguna de estas, y no todas. Cada una se mira y se
    # salta si está: si no, pararía en su primera tabla con un error que parece una avería.
    if grep -qF "$ETIQUETA" "$archivo"; then
      echo "✗ $archivo lleva $ETIQUETA dentro, y con eso se cortaría a la mitad" >&2
      exit 1
    fi
    printf 'do $poner$\nbegin\n'
    printf "  if exists (select 1 from public.schema_migrations where version = '%s') then return; end if;\n" "$(basename "$archivo" .sql)"
    printf '  execute %s\n' "$ETIQUETA"
    cat "$archivo"
    printf '\n%s;\nend $poner$;\n' "$ETIQUETA"
  done

  # Registro de lo aplicado. Va al final para que, si algo falla antes, la
  # transacción se deshaga entera y el registro no mienta.
  printf '\n-- ───────────────────────────────────────────────────────────\n'
  printf -- '-- Registro de migraciones aplicadas\n'
  printf -- '-- ───────────────────────────────────────────────────────────\n\n'
  printf -- 'create table if not exists public.schema_migrations (\n'
  printf -- '  version text primary key,\n'
  printf -- '  applied_at timestamptz not null default now()\n'
  printf -- ');\n\n'
  printf -- 'alter table public.schema_migrations enable row level security;\n'
  printf -- '-- Sin políticas y sin privilegios: es información de operación, no del\n'
  printf -- '-- usuario. Solo la ve quien entra por el panel o con la clave de servicio.\n'
  printf -- 'revoke all on public.schema_migrations from anon, authenticated;\n\n'
  printf -- 'insert into public.schema_migrations (version) values\n'
  for indice in "${!ARCHIVOS[@]}"; do
    nombre="$(basename "${ARCHIVOS[$indice]}" .sql)"
    if [[ $indice -eq $(( ${#ARCHIVOS[@]} - 1 )) ]]; then
      printf -- "  ('%s')\n" "$nombre"
    else
      printf -- "  ('%s'),\n" "$nombre"
    fi
  done
  printf -- 'on conflict (version) do nothing;\n'

  # Lo último que contesta es lo que enseña el panel.
  printf "\nselect 'LISTO: la base de datos está al día.' as que_ha_pasado, '%s' as la_ultima;\n" "$ULTIMA"
} > "$DESTINO"

echo "✓ $DESTINO regenerado ($(wc -l < "$DESTINO") líneas, ${#ARCHIVOS[@]} migraciones)"
