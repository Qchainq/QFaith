// Cuánto dura tener a alguien más presente, y cada cuánto se repasa una nota protegida.
import { moverDia } from '@shared/i18n/calendario';

import type { ContenidoNota } from '../models/registros';
import { leerClaveDeAcompanar } from '../models/claves';

/** En semanas enteras. `sinFecha` es hasta que se quite. */
const SEMANAS = { semana: 1, dosSemanas: 2, mes: 4, sinFecha: null } as const;
export type HastaCuando = keyof typeof SEMANAS;

export const hastaCuando = (
  hoy: string,
): readonly { readonly cual: HastaCuando; readonly dia: string | null }[] =>
  (Object.keys(SEMANAS) as HastaCuando[]).map((cual) => {
    const semanas = SEMANAS[cual];
    return { cual, dia: semanas === null ? null : moverDia(hoy, semanas * 7) };
  });

const TRES_MESES = 13 * 7;

/** Cuándo mirar si una nota todavía hace falta. */
export const repasarMasAdelante = (hoy: string): string => moverDia(hoy, TRES_MESES);

/** Se quedó en mirarla, y ya es el día. Nada se borra solo: se pregunta. */
export const tocaRepasar = ({ repasar }: Pick<ContenidoNota, 'repasar'>, hoy: string): boolean =>
  repasar !== null && repasar <= hoy;

/** Lo que quedó a medias de una nota protegida, por la clave de su formulario. */
export const esDeUnaNota = (clave: string): boolean => leerClaveDeAcompanar(clave)?.que === 'nota';

/**
 * De las notas de alguien, lo que quedó a medias: una nueva, y las que se estaban corrigiendo.
 * Solo se dice con las notas ya abiertas: en Inicio no se anuncia.
 */
export function aMediasDe(
  pendientes: readonly { readonly clave: string }[],
  personaId: string,
): { readonly nueva: boolean; readonly deCuales: ReadonlySet<string> } {
  const suyas = pendientes.flatMap(({ clave }) => {
    const lugar = leerClaveDeAcompanar(clave);
    return lugar?.que === 'nota' && lugar.de === personaId ? [lugar.id] : [];
  });
  return {
    nueva: suyas.includes(null),
    deCuales: new Set(suyas.filter((id) => id !== null)),
  };
}
