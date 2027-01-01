// A quién se puede tener presente esta semana.
//
// Sale de quien ha pedido hablar, de lo que la propia persona dijo —a quién quiere cuidar más, y
// cada cuánto quiere ver a alguien— y de lo que ya está apuntado: un cumpleaños, un objetivo que
// mirar, una oración, algo que se le encargó. **Nunca dice cuánto hace.** Es una lista para
// acordarse de gente a la que se quiere, no una cuenta de a quién se ha dejado de lado
// (invariante 12). Quien no ha pedido nada de esto solo ve cumpleaños y oraciones.
//
// **Lo de un grupo es del grupo.** Coincidir en una reunión no es haberse visto con ella, ni tener
// ya algo con ella: si lo fuera, de quien está en un grupo semanal nadie volvería a acordarse.
import type { Acompanamiento } from '@modules/acompanamiento/models/hojas';
import {
  pideHablar,
  tocaMirarObjetivo,
  type PideHablar,
} from '@modules/acompanamiento/use-cases/loQuePide';
import {
  pideAtencion,
  type LoDeUnaPersona,
  type LosAcompanamientos,
} from '@modules/acompanamiento/use-cases/reunir';
import { proximaVez, serieDelCumple } from '@modules/agenda/models/repeticion';
import { moverDia } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';
import type { CadaCuanto } from '@shared/services/contenido/lider';

import type { Persona } from '../models/persona';
import { fueConElla } from './compromisosCon';
import { charlasDe, citasDe, type Citas, type Momento } from './loQueViene';
import type { LoSuyo, Reparto } from './repartir';

/** Por qué se propone a alguien, por orden: quien lo pide, lo que tiene día y lo demás. */
export const PORQUES = [
  'pidioHablar',
  'atencion',
  'cumple',
  'toca',
  'objetivo',
  'oracion',
  'encargo',
] as const;
export type Porque = (typeof PORQUES)[number];

export interface PorAcompanar {
  readonly persona: Persona;
  readonly porque: Porque;
  /** De un cumpleaños, su día. */
  readonly dia: string | null;
  /** Ya hay algo apuntado con ella, y no con su grupo: no hace falta proponer nada más. */
  readonly conAlgo: boolean;
}

/** De cada persona, su acompañamiento, y si ha pedido hablar. */
export interface SusAcompanamientos {
  readonly de: (personaId: string) => LoDeUnaPersona;
  readonly pideHablar: (personaId: string) => PideHablar | null;
}

export const susAcompanamientos = (
  { de }: Pick<LosAcompanamientos, 'de'>,
  enMarcha: readonly Acompanamiento[],
): SusAcompanamientos => ({
  de,
  pideHablar: (personaId) => pideHablar(de(personaId).vinculo, enMarcha),
});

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

/**
 * El último día en que se tuvo algo con ella: una cita, una charla o una tarea que la nombra. Ni la
 * reunión del grupo ni lo que se escribió de ella.
 */
function ultimoDia(suyo: LoSuyo, { pasadas }: Citas, momento: Momento): string | null {
  const dias = [
    charlasDe(suyo, momento.hoy).find(fueConElla)?.dia,
    pasadas.find(({ apunte }) => fueConElla(apunte))?.dia,
    ...suyo.tareas.map(({ completadaEn }) =>
      completadaEn === null ? undefined : diaDe(completadaEn),
    ),
  ].filter((dia) => dia !== undefined);
  return dias.sort().at(-1) ?? null;
}

/** ¿Hay ya algo apuntado con ella hasta ese día? La reunión del grupo no lo es. */
const yaTiene = (suyo: LoSuyo, { proximas }: Citas, hasta: string): boolean =>
  proximas.some(({ apunte, dia }) => dia <= hasta && fueConElla(apunte)) ||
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

/** Lo que está por encima de lo demás, y se dice aunque ya haya algo apuntado con ella. */
function loPrimero(
  { atencion }: LoDeUnaPersona,
  pide: PideHablar | null,
  hoy: string,
): { readonly porque: Porque; readonly turno: string } | null {
  if (pide !== null) return { porque: 'pidioHablar', turno: pide.dia };
  if (!pideAtencion(atencion, hoy)) return null;
  return { porque: 'atencion', turno: atencion?.desde ?? '' };
}

export interface QueSeTiene {
  readonly reparto: Reparto;
  readonly acompanamientos: SusAcompanamientos;
}

/** A quién proponer hasta ese día. A cada una, una sola vez. */
export function paraAcompanar(
  personas: readonly Persona[],
  { reparto, acompanamientos }: QueSeTiene,
  momento: Momento,
  {
    hasta,
    conLoApuntado = false,
  }: {
    readonly hasta: string;
    /** También quien pide hablar, o a quien se quiere cuidar más, con algo ya apuntado. */
    readonly conLoApuntado?: boolean;
  },
): readonly PorAcompanar[] {
  const todas = personas.flatMap((persona): readonly EnTurno[] => {
    const suyo = reparto.de(persona.id);
    const suAcompanamiento = acompanamientos.de(persona.id);
    const primero = loPrimero(
      suAcompanamiento,
      acompanamientos.pideHablar(persona.id),
      momento.hoy,
    );
    if (primero !== null) {
      const conAlgo = yaTiene(suyo, citasDe(suyo, momento), hasta);
      return conAlgo && !conLoApuntado ? [] : [{ persona, dia: null, conAlgo, ...primero }];
    }
    const cumple =
      persona.cumple === null ? null : proximaVez(serieDelCumple(persona.cumple), momento.hoy);
    if (cumple !== null && cumple <= hasta) {
      return [{ persona, porque: 'cumple', dia: cumple, conAlgo: false, turno: cumple }];
    }
    const mirar = tocaMirarObjetivo(suAcompanamiento.proceso, hasta);
    const seOra = suyo.peticiones.some(({ estado }) => estado === 'active');
    const conEncargo = suyo.encargos.some(({ completadaEn }) => completadaEn === null);
    // De casi nadie hay nada que decir: sus citas de años no se miran para eso.
    if (persona.cadaCuanto === null && mirar === null && !seOra && !conEncargo) return [];
    const citas = citasDe(suyo, momento);
    // Con algo ya apuntado, ya se ha acordado de ella.
    if (yaTiene(suyo, citas, hasta)) return [];
    const nada = { persona, dia: null, conAlgo: false };
    const toca = tocaVerla(persona, suyo, momento, citas);
    if (toca !== null && toca <= hasta) return [{ ...nada, porque: 'toca', turno: toca }];
    if (mirar !== null) return [{ ...nada, porque: 'objetivo', turno: mirar }];
    // Dijo cada cuánto, y todavía no.
    if (toca !== null) return [];
    return [{ ...nada, porque: seOra ? 'oracion' : 'encargo', turno: '' }];
  });
  return todas
    .sort(
      (uno, otro) =>
        PORQUES.indexOf(uno.porque) - PORQUES.indexOf(otro.porque) ||
        uno.turno.localeCompare(otro.turno) ||
        uno.persona.nombre.localeCompare(otro.persona.nombre),
    )
    .slice(0, COMO_MUCHO)
    .map(({ turno: _, ...una }) => una);
}
