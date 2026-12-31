// Qué líneas lleva «Tu día en orden», y cuántas cosas se quedan sin enseñar.
//
// Es un tope para todo junto. Con uno para las citas, otro para las personas y otro para lo que
// se predica, a quien más lleva encima le salía media pantalla de pendientes.
import type { Renglon } from '@modules/agenda/models/renglon';
import type { EnInicio } from '@modules/personas/use-cases/enInicio';
import type { Predicacion } from '@modules/predicaciones/models/predicacion';

import type { LoDeHoy, Siguiente } from './loSiguiente';

export type LineaDelDia =
  | { readonly que: 'siguiente'; readonly siguiente: Siguiente }
  | {
      readonly que: 'renglon';
      readonly renglon: Renglon;
      /** De lo que eligió como lo más importante. */
      readonly importa: boolean;
    }
  | { readonly que: 'predica'; readonly predicacion: Predicacion }
  | { readonly que: 'persona'; readonly quien: EnInicio };

/** Lo que va detrás de lo próximo y de lo elegido: a quien acompaña a otros, las personas. */
export type QueVaAntes = 'agenda' | 'personas';

export interface LoQueHayDelDia {
  readonly hoy: Omit<LoDeHoy, 'habitos'>;
  readonly personas: readonly EnInicio[];
  readonly predica: Predicacion | null;
}

export function loQueCabe(
  { hoy: { siguiente, importan, lista, mas }, personas, predica }: LoQueHayDelDia,
  { caben, antes }: { readonly caben: number; readonly antes: QueVaAntes },
): { readonly lineas: readonly LineaDelDia[]; readonly mas: number } {
  const renglones = (unos: readonly Renglon[], importa: boolean) =>
    unos.map((renglon): LineaDelDia => ({ que: 'renglon', renglon, importa }));
  const lasPersonas = personas.map((quien): LineaDelDia => ({ que: 'persona', quien }));
  const primero: readonly LineaDelDia[] = [
    ...(siguiente === null ? [] : [{ que: 'siguiente' as const, siguiente }]),
    ...renglones(importan, true),
  ];
  const loQueSePredica: readonly LineaDelDia[] =
    predica === null ? [] : [{ que: 'predica', predicacion: predica }];
  const todas = [
    ...primero,
    ...loQueSePredica,
    ...(antes === 'personas'
      ? [...lasPersonas, ...renglones(lista, false)]
      : [...renglones(lista, false), ...lasPersonas]),
  ];
  const lineas = todas.slice(0, caben);
  // Las personas tienen su propio sitio: lo que se cuenta es lo que queda en la agenda.
  const fuera = todas.slice(caben).filter(({ que }) => que !== 'persona');
  // Decir «Y 1 cosa más» ocupa lo mismo que decir cuál es.
  return mas === 0 && fuera.length === 1
    ? { lineas: [...lineas, ...fuera], mas: 0 }
    : { lineas, mas: mas + fuera.length };
}
