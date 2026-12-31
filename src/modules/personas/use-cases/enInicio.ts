// Quiénes salen en Inicio, y qué se dice de cada una.
//
// **Inicio se tiene abierto con alguien al lado.** De una persona se dice cuándo se ven o que
// cumple años, y nada más. Quien ha pedido hablar, a quien se quiere tener más presente o por
// quien se ora puede salir, pero con la misma frase que cualquiera: esa frase no puede decir de
// qué se trata.
import { moverDia } from '@shared/i18n/calendario';

import type { Persona } from '../models/persona';
import type { PorAcompanar } from './acompanar';
import { fueConElla } from './compromisosCon';
import type { EnLaLista } from './loQueViene';
import type { Reparto } from './repartir';

/** Lo que se puede leer con cualquiera delante. */
export type LoQueSeDiceEnInicio =
  | { readonly que: 'seVen'; readonly dia: 'hoy' | 'manana'; readonly hora: string | null }
  | { readonly que: 'cumple'; readonly dia: 'hoy' | 'manana' }
  | { readonly que: 'escribirle' };

export interface EnInicio {
  readonly persona: Persona;
  readonly dice: LoQueSeDiceEnInicio;
}

const COMO_MUCHO = 3;

/**
 * Sin las citas de grupo. La agenda de hoy ya las dice una vez, y aquí saldría medio grupo con la
 * misma frase, dejando fuera a quien se ve a solas mañana.
 */
export const sinLasDeGrupo = (reparto: Reparto): Reparto => ({
  ...reparto,
  de: (id) => {
    const suyo = reparto.de(id);
    return { ...suyo, citas: suyo.citas.filter(fueConElla) };
  },
});

/**
 * Con quien se tiene algo hoy o mañana y, detrás, una sola de las que se proponen: con dos ya
 * parecería una lista de pendientes, y el resto está en Personas.
 */
export function quienesEnInicio(
  /** En el orden de la lista: lo más cercano, primero. Con las citas de {@link sinLasDeGrupo}. */
  personas: readonly EnLaLista[],
  propuestas: readonly PorAcompanar[],
  hoy: string,
): readonly EnInicio[] {
  const manana = moverDia(hoy, 1);
  const conDia = personas.flatMap(({ persona, dice, pronto }): readonly EnInicio[] => {
    if (!pronto || dice === null || dice.que === 'charla') return [];
    if (dice.dia !== hoy && dice.dia !== manana) return [];
    const dia = dice.dia === hoy ? 'hoy' : 'manana';
    return dice.que === 'cumple'
      ? [{ persona, dice: { que: 'cumple', dia } }]
      : [{ persona, dice: { que: 'seVen', dia, hora: dice.hora } }];
  });
  const ya = new Set(conDia.map(({ persona: { id } }) => id));
  // Un cumpleaños tiene su día: hasta la víspera no se dice.
  const otra = propuestas.find(({ persona: { id }, porque }) => porque !== 'cumple' && !ya.has(id));
  return [
    ...conDia,
    ...(otra === undefined
      ? []
      : [{ persona: otra.persona, dice: { que: 'escribirle' as const } }]),
  ].slice(0, COMO_MUCHO);
}
