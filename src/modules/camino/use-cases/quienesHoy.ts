// Con quién son las citas de hoy.
//
// Se mira solo en las de hoy: abrir todo lo que hay de cada persona haría esperar a Inicio.
import type { Apunte } from '@modules/agenda/models/apunte';
import type { Renglon } from '@modules/agenda/models/renglon';
import type { Persona } from '@modules/personas/models/persona';
import { fueConElla } from '@modules/personas/use-cases/compromisosCon';
import { crearQuienEs } from '@modules/personas/use-cases/quienEs';
import { enumerar } from '@shared/i18n/enumerar';

import type { AQuien } from '../models/camino';

export interface QuienesHoy {
  /** Por la cita (`Renglon.id`), a quién se ve a solas. Una pareja va junta. */
  readonly aSolas: ReadonlyMap<string, AQuien>;
  /** Las que son con alguien, tenga ficha o no: una reunión, y no el dentista. */
  readonly conAlguien: ReadonlySet<string>;
}

export const NADIE: QuienesHoy = { aSolas: new Map(), conAlguien: new Set() };

export function quienesHoy(
  deHoy: readonly Renglon[],
  apuntes: readonly Apunte[],
  personas: readonly Persona[],
  idioma: string,
): QuienesHoy {
  const citas = new Set(deHoy.flatMap(({ de, id }) => (de === 'cita' ? [id] : [])));
  if (citas.size === 0) return NADIE;
  const deEsas = apuntes.filter(({ id, personas: con }) => citas.has(id) && con.length > 0);
  const quienEs = crearQuienEs(personas);
  return {
    conAlguien: new Set(deEsas.map(({ id }) => id)),
    aSolas: new Map(
      deEsas.filter(fueConElla).flatMap(({ id, personas: nombradas }) => {
        // De un nombre que tienen dos no se sabe cuál es: entonces es una cita, sin más.
        const suyas = nombradas.map((escrito) => quienEs(escrito));
        const [primera] = suyas[0] ?? [];
        if (primera === undefined || suyas.some(({ length }) => length !== 1)) return [];
        const nombre = enumerar(
          suyas.flatMap((unas) => unas.map((una) => una.nombre)),
          idioma,
        );
        return [[id, { id: primera.id, nombre }] as const];
      }),
    ),
  };
}
