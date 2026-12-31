// Quienes participan y no se sabe quiénes son de la lista: se quitaron, o lo pidieron por la
// iglesia. Mientras no se diga, no se les enseña nada.
import type { Acompanamiento } from '@modules/acompanamiento/models/hojas';
import type { RegistroDeAcompanamiento } from '@modules/acompanamiento/models/registros';
import { sinEnlazar } from '@modules/acompanamiento/use-cases/entreDos';

import type { Persona } from '../models/persona';

export interface PorEnlazar {
  readonly acompanamientoId: string;
  /** Con el que se presenta, o `null` si todavía no lo ha dicho. */
  readonly nombre: string | null;
}

export function quienesPorEnlazar(
  acompanamientos: readonly Acompanamiento[],
  registros: readonly RegistroDeAcompanamiento[],
  { personas, ilegibles }: { readonly personas: readonly Persona[]; readonly ilegibles: number },
): readonly PorEnlazar[] {
  const estan = new Set(personas.map(({ id }) => id));
  if (ilegibles > 0) {
    // La que falta puede ser una de las que no se pueden abrir. No se da por quitada.
    for (const uno of registros) if (uno.clase === 'vinculo') estan.add(uno.personaId);
  }
  return sinEnlazar(acompanamientos, registros, estan).map(({ id, hoja }) => {
    const nombre = hoja?.nombre.trim() ?? '';
    return { acompanamientoId: id, nombre: nombre === '' ? null : nombre };
  });
}
