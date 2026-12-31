// Lo vivido estos días, contado como lo contaría una persona: «Leíste la Biblia 4 días, estuviste
// dos veces con alguien y escribiste en tu diario».
//
// De la oración se dice lo que se dio por respondido o, si no lo hubo, lo que se escribió. Cuánto
// se ora no se mide.
import type { TFunction } from 'i18next';

import { enumerar } from '@shared/i18n/enumerar';

import { diasConAlgo, type CosaHecha, type Hecho } from '../models/progreso';

/** Con más de cuatro ya no se lee como una frase. Lo demás está debajo, en su línea. */
const SE_DICEN = 4;

/**
 * En el orden en que se cuentan. Lo que es de cada día se dice en días: que cinco hábitos en una
 * tarde no parezcan una semana entera.
 */
const PARTES = [
  { parte: 'lectura', de: ['lecturas', 'capitulos'], enDias: true },
  { parte: 'respondidas', de: ['oraciones'], enDias: false },
  { parte: 'peticiones', de: ['peticiones'], enDias: false },
  { parte: 'personas', de: ['encuentros'], enDias: false },
  { parte: 'diario', de: ['diario'], enDias: false },
  { parte: 'habitos', de: ['habitos'], enDias: true },
  { parte: 'planes', de: ['planes'], enDias: false },
  { parte: 'sermones', de: ['sermones'], enDias: false },
  // Lo que alguien se propuso en un sermón también está en sus tareas.
  { parte: 'tareas', de: ['tareas', 'propositos'], enDias: false },
  { parte: 'memoriales', de: ['memoriales'], enDias: false },
  { parte: 'metas', de: ['metas'], enDias: true },
] as const satisfies readonly {
  readonly parte: string;
  readonly de: readonly CosaHecha[];
  readonly enDias: boolean;
}[];
export type ParteDeLaSemana = (typeof PARTES)[number]['parte'];

export interface Vivido {
  readonly parte: ParteDeLaSemana;
  /** Nunca cero. */
  readonly cuantos: number;
}

/** `hechos` son ya los de estos días. */
export const loVivido = (hechos: readonly Hecho[]): readonly Vivido[] =>
  PARTES.flatMap(({ parte, de, enDias }) => {
    if (parte === 'peticiones' && hechos.some(({ que }) => que === 'oraciones')) return [];
    const suyos = hechos.filter(({ que }) => (de as readonly CosaHecha[]).includes(que));
    const cuantos = enDias ? diasConAlgo(suyos).size : suyos.length;
    return cuantos === 0 ? [] : [{ parte, cuantos }];
  }).slice(0, SE_DICEN);

/** `null` si aún no hay nada que contar. */
export const fraseDeLoVivido = (
  t: TFunction,
  idioma: string,
  vivido: readonly Vivido[],
): string | null =>
  vivido.length === 0
    ? null
    : t('semana.vivido.frase', {
        lista: enumerar(
          vivido.map(({ parte, cuantos }) =>
            t(`semana.vivido.partes.${parte}`, { count: cuantos }),
          ),
          idioma,
        ),
      });
