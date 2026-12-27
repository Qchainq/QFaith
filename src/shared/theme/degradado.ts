// El color exacto del fondo a una altura dada. Hace falta para que algo pueda
// desvanecerse sobre él sin dejar una franja de otro tono.
import { canales } from '@shared/theme/contraste';

/** El fondo de pantalla: siempre tres colores, de arriba abajo. */
export type DegradadoDeFondo = readonly [string, string, string];

/** A qué altura cae cada uno, de 0 a 1. */
export const PARADAS_DEL_FONDO = [0, 0.42, 1] as const;

/** `parte` va de 0, arriba, a 1, abajo. */
export function colorDelFondo(colores: DegradadoDeFondo, parte: number, alfa = 1): string {
  const [arriba, medio, abajo] = colores;
  const [, mitad] = PARADAS_DEL_FONDO;
  const donde = Math.min(1, Math.max(0, parte));

  const [desde, hasta, avance] =
    donde <= mitad ? [arriba, medio, donde / mitad] : [medio, abajo, (donde - mitad) / (1 - mitad)];

  const uno = canales(desde);
  const otro = canales(hasta);
  // Un color que no se sepa leer no puede dejar la pantalla sin pintar.
  if (uno === null || otro === null) return desde;
  const mezcla = uno.map((canal, i) => Math.round(canal + ((otro[i] ?? canal) - canal) * avance));
  return `rgba(${mezcla.join(', ')}, ${alfa})`;
}
