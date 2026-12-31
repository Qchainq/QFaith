// Por cuáles de sus peticiones se ora al final. Pocas, y otras cada día: si fueran siempre las
// primeras, las demás no llegarían nunca.
import type { Peticion } from '@modules/oracion/models/peticion';

export const CUANTAS_PETICIONES = 3;
const UN_DIA = 86_400_000;

export function peticionesDeHoy(peticiones: readonly Peticion[], hoy: string): readonly Peticion[] {
  const activas = peticiones
    .filter(({ estado }) => estado === 'active')
    .sort((a, b) => a.creadaEn.localeCompare(b.creadaEn) || a.id.localeCompare(b.id));
  if (activas.length <= CUANTAS_PETICIONES) return activas;
  const dia = Math.floor(Date.parse(`${hoy}T00:00:00.000Z`) / UN_DIA);
  const desde = (dia * CUANTAS_PETICIONES) % activas.length;
  return [...activas, ...activas].slice(desde, desde + CUANTAS_PETICIONES);
}
