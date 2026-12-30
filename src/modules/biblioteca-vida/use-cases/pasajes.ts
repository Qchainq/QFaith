// Los pasajes de lo que alguien escribe: los que enlazó, el de su nota y los que nombra.
import type { TFunction } from 'i18next';

import { crearBuscadorDePasajes } from '@modules/biblia/use-cases/pasajesCitados';
import { claveDeReferencia, type Referencia } from '@shared/services/contenido/referencia';

/**
 * Libros que se llaman como una persona o como algo corriente. «Vi a Juan 3 veces» o «los
 * números 5 y 8» no son un pasaje: de estos se pide también el versículo.
 */
const SE_CONFUNDEN: ReadonlySet<string> = new Set([
  ...['NUM', 'JOS', 'JDG', 'RUT', 'EZR', 'NEH', 'EST', 'JOB', 'ISA', 'JER', 'EZK', 'DAN', 'HOS'],
  ...['JOL', 'AMO', 'OBA', 'JON', 'MIC', 'NAM', 'HAB', 'ZEP', 'HAG', 'ZEC', 'MAL', 'MAT', 'MRK'],
  ...['LUK', 'JHN', 'ACT', 'TIT', 'PHM', 'JAS', 'JUD'],
]);

export type CitasDe = (texto: string) => readonly Referencia[];

/** Encuentra los que se nombran en un texto. Se prepara una vez: son los nombres de 66 libros. */
export function crearCitasDe(t: TFunction): CitasDe {
  const buscar = crearBuscadorDePasajes(t);
  return (texto) =>
    // Sin un número no hay cita, y buscar uno cuesta mucho menos que buscar 66 nombres.
    /\d/.test(texto)
      ? buscar(texto).filter(
          ({ libro, versiculoInicio }) => versiculoInicio !== null || !SE_CONFUNDEN.has(libro),
        )
      : [];
}

/** Sin repetir el mismo dos veces. */
export const sinRepetir = (pasajes: readonly Referencia[]): readonly Referencia[] => [
  ...new Map(pasajes.map((uno) => [claveDeReferencia(uno), uno])).values(),
];
