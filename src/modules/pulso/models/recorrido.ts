// Lo que se prepara para quien ha dicho cómo está, de una cosa en una.
//
// Leer, pensar, orar, algo pequeño que hacer y un versículo que llevarse; y al final, si se
// quiere, cómo se está. Todo se puede pasar, y se puede salir en cualquier momento.

export const PASOS_DEL_PULSO = [
  'lectura',
  'reflexion',
  'oracion',
  'accion',
  'memorizar',
  'despues',
] as const;

export type PasoDelPulso = (typeof PASOS_DEL_PULSO)[number];

export interface DondeSeVa {
  /** `todo`: las seis cosas juntas, para volver a la que se quiera. */
  readonly en: PasoDelPulso | 'todo';
  /** Se ha abierto desde `todo` para verla otra vez: al acabar se vuelve ahí. */
  readonly suelto?: boolean;
}

export const AL_EMPEZAR: DondeSeVa = { en: 'lectura' };
export const TODO: DondeSeVa = { en: 'todo' };

/**
 * Los que tocan. De otro día no se pregunta cómo se está: se apuntaría en ese día lo que se
 * siente ahora.
 */
export const pasosDelPulso = (deOtroDia: boolean): readonly PasoDelPulso[] =>
  deOtroDia ? PASOS_DEL_PULSO.filter((paso) => paso !== 'despues') : PASOS_DEL_PULSO;

/** El de al lado. Después del último están todos juntos; antes del primero no hay nada. */
export function alLado(
  { en, suelto = false }: DondeSeVa,
  hacia: 1 | -1,
  pasos: readonly PasoDelPulso[],
): DondeSeVa | null {
  if (en === 'todo') return null;
  if (suelto) return TODO;
  const otro = pasos[pasos.indexOf(en) + hacia];
  if (otro !== undefined) return { en: otro };
  return hacia === 1 ? TODO : null;
}
