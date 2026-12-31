// A quién se puede tener presente esta semana.
//
// Sale de lo que la propia persona dijo —cada cuánto quiere ver a alguien— y de lo que ya está
// apuntado: un cumpleaños, una oración, algo que se le encargó. **Nunca dice cuánto hace.** Es
// una lista para acordarse de gente a la que se quiere, no una cuenta de a quién se ha dejado de
// lado (invariante 12). Quien no ha pedido nada de esto solo ve cumpleaños y oraciones.
import { proximaVez, serieDelCumple } from '@modules/agenda/models/repeticion';
import { moverDia } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';
import type { CadaCuanto } from '@shared/services/contenido/lider';

import type { Persona } from '../models/persona';
import { charlasDe, citasDe, type Citas, type Momento } from './loQueViene';
import type { LoSuyo, Reparto } from './repartir';

/** Por qué se propone a alguien, por orden: lo que tiene día, lo que se pidió y lo demás. */
export const PORQUES = ['cumple', 'toca', 'oracion', 'encargo'] as const;
export type Porque = (typeof PORQUES)[number];

export interface PorAcompanar {
  readonly persona: Persona;
  readonly porque: Porque;
  /** De un cumpleaños, su día. */
  readonly dia: string | null;
}

interface EnTurno extends PorAcompanar {
  readonly turno: string;
}

/** Más no se acompañan en una semana, y una lista larga pesa. */
const COMO_MUCHO = 8;

/** En semanas: quien ve a alguien los martes, al mes también lo ve un martes. */
const DIAS_ENTRE: Readonly<Record<CadaCuanto, number>> = {
  semana: 7,
  dosSemanas: 14,
  mes: 28,
  tresMeses: 84,
};

/** El último día en que se tuvo algo con ella: una cita, una charla o una tarea que la nombra. */
function ultimoDia(suyo: LoSuyo, { pasadas }: Citas, momento: Momento): string | null {
  const dias = [
    charlasDe(suyo, momento.hoy)[0]?.dia,
    pasadas[0]?.dia,
    ...suyo.tareas.map(({ completadaEn }) =>
      completadaEn === null ? undefined : diaDe(completadaEn),
    ),
  ].filter((dia) => dia !== undefined);
  return dias.sort().at(-1) ?? null;
}

/** ¿Hay ya algo apuntado con ella hasta ese día? */
const yaTiene = (suyo: LoSuyo, { proximas }: Citas, hasta: string): boolean =>
  proximas.some(({ dia }) => dia <= hasta) ||
  suyo.tareas.some(({ completadaEn }) => completadaEn === null);

/**
 * Desde qué día se le quiere volver a ver, o `null` si no se ha dicho cada cuánto. De quien
 * todavía no hay nada, desde que se apuntó.
 */
export function tocaVerla(
  persona: Persona,
  suyo: LoSuyo,
  momento: Momento,
  citas: Citas = citasDe(suyo, momento),
): string | null {
  if (persona.cadaCuanto === null) return null;
  const ultimo = ultimoDia(suyo, citas, momento);
  return ultimo === null
    ? diaDe(persona.creadoEn)
    : moverDia(ultimo, DIAS_ENTRE[persona.cadaCuanto]);
}

/** A quién proponer hasta ese día. A cada una, una sola vez. */
export function paraAcompanar(
  personas: readonly Persona[],
  reparto: Reparto,
  momento: Momento,
  hasta: string,
): readonly PorAcompanar[] {
  const todas = personas.flatMap((persona): readonly EnTurno[] => {
    const suyo = reparto.de(persona.id);
    const cumple =
      persona.cumple === null ? null : proximaVez(serieDelCumple(persona.cumple), momento.hoy);
    if (cumple !== null && cumple <= hasta) {
      return [{ persona, porque: 'cumple', dia: cumple, turno: cumple }];
    }
    const seOra = suyo.peticiones.some(({ estado }) => estado === 'active');
    const conEncargo = suyo.encargos.some(({ completadaEn }) => completadaEn === null);
    // De casi nadie hay nada que decir: sus citas de años no se miran para eso.
    if (persona.cadaCuanto === null && !seOra && !conEncargo) return [];
    const citas = citasDe(suyo, momento);
    // Con algo ya apuntado, ya se ha acordado de ella.
    if (yaTiene(suyo, citas, hasta)) return [];
    const toca = tocaVerla(persona, suyo, momento, citas);
    if (toca !== null) {
      return toca <= hasta ? [{ persona, porque: 'toca', dia: null, turno: toca }] : [];
    }
    return [{ persona, porque: seOra ? 'oracion' : 'encargo', dia: null, turno: '' }];
  });
  return todas
    .sort(
      (uno, otro) =>
        PORQUES.indexOf(uno.porque) - PORQUES.indexOf(otro.porque) ||
        uno.turno.localeCompare(otro.turno) ||
        uno.persona.nombre.localeCompare(otro.persona.nombre),
    )
    .slice(0, COMO_MUCHO)
    .map(({ persona, porque, dia }) => ({ persona, porque, dia }));
}
