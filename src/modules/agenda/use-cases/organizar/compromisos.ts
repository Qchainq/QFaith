// Lo que quedó acordado y sigue pendiente, venga de la reunión que venga.
//
// Dos listas, porque son dos cosas: lo que alguien se comprometió a hacer, y lo que espera de
// otras personas. De lo segundo se dice quién lo tiene, y no cuánto tarda (invariante 12).
import { seRepite, type Apunte } from '../../models/apunte';
import type { Encuentro } from '../../models/encuentro';
import { diaDe } from '@shared/i18n/fechas';

export interface Compromiso {
  readonly apunte: Apunte;
  /** La reunión de la que salió. `null` si se encargó sin que hubiera ninguna, o ya no está. */
  readonly de: Pick<Encuentro, 'id' | 'apunteId' | 'dia' | 'titulo' | 'personas'> | null;
}

export interface Compromisos {
  readonly mios: readonly Compromiso[];
  /** Por quién lo tiene, en orden de nombre. */
  readonly deOtros: readonly { readonly quien: string; readonly cosas: readonly Compromiso[] }[];
  /** Los que se cumplieron estos días, lo último primero: da gusto verlos. */
  readonly cumplidos: readonly Compromiso[];
}

const esCompromiso = ({ clase, acuerdoDe, encargadaA }: Apunte): boolean =>
  clase === 'tarea' && (acuerdoDe !== '' || encargadaA !== '');

/** Lo que tiene día va antes, por su día. Lo demás, por cuándo se acordó. */
const turno = ({ apunte, de }: Compromiso): string =>
  apunte.fecha === null ? `2${de?.dia ?? diaDe(apunte.creadoEn)}` : `1${apunte.fecha}`;
const porTurno = (uno: Compromiso, otro: Compromiso): number =>
  turno(uno).localeCompare(turno(otro)) || uno.apunte.id.localeCompare(otro.apunte.id);

export function reunirCompromisos(
  apuntes: readonly Apunte[],
  encuentros: readonly Encuentro[],
  /** Desde qué día se enseñan los cumplidos. */
  desde: string,
): Compromisos {
  const porId = new Map(encuentros.map((uno) => [uno.id, uno]));
  const mios: Compromiso[] = [];
  const deOtros = new Map<string, Compromiso[]>();
  const cumplidos: Compromiso[] = [];
  for (const apunte of apuntes.filter(esCompromiso)) {
    const una: Compromiso = { apunte, de: porId.get(apunte.acuerdoDe) ?? null };
    if (apunte.completadaEn !== null) {
      if (diaDe(apunte.completadaEn) >= desde) cumplidos.push(una);
    } else if (apunte.encargadaA === '') mios.push(una);
    else deOtros.set(apunte.encargadaA, [...(deOtros.get(apunte.encargadaA) ?? []), una]);
  }
  return {
    mios: mios.sort(porTurno),
    deOtros: [...deOtros]
      .map(([quien, cosas]) => ({ quien, cosas: cosas.sort(porTurno) }))
      .sort((uno, otro) => uno.quien.localeCompare(otro.quien)),
    cumplidos: cumplidos.sort((uno, otro) =>
      (otro.apunte.completadaEn ?? '').localeCompare(uno.apunte.completadaEn ?? ''),
    ),
  };
}

/** Cuántos hay pendientes, para decirlo en una línea. */
export const cuantosPendientes = ({ mios, deOtros }: Compromisos): number =>
  mios.length + deOtros.reduce((suma, { cosas }) => suma + cosas.length, 0);

/** Lo que se repite no se lleva a otra reunión: ya vuelve solo. */
export const sePuedeLlevar = ({ apunte }: Compromiso): boolean => !seRepite(apunte);
