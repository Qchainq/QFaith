// Ver solo una parte de la vida: el ministerio, la familia, lo propio, el trabajo.
//
// **Lo que no se ve se cuenta siempre.** Con un filtro puesto, un día que parece libre puede no
// estarlo: se dice cuántas cosas hay de otras partes y cuántas no dicen de qué son.
import { AMBITOS, type Ambito } from '@shared/services/contenido/agenda';

import { ambitoDe, type Renglon } from '../../models/renglon';
import type { Dias } from '../organizar/ocupado';
import type { LoQueHay, Tareas } from '../reunirDias';

/** `null` es todo. */
export type Filtro = Ambito | null;

const NINGUNO: readonly Ambito[] = [];
const hayAlgo = (lista: readonly unknown[] | undefined): boolean => (lista?.length ?? 0) > 0;

/**
 * Las partes entre las que se puede elegir. Vacío mientras nadie haya dicho de qué es algo suyo:
 * separar los hábitos de los cultos no le sirve a quien no lo ha pedido.
 */
export function entreCualesElegir(hay: LoQueHay): readonly Ambito[] {
  const dichos = new Set<Ambito>();
  for (const { clase, ambito, bloque } of hay.apuntes) {
    const suyo = ambitoDe({
      de: clase,
      ...(ambito === null ? {} : { ambito }),
      ...(bloque === null ? {} : { bloque }),
    });
    if (suyo !== null) dichos.add(suyo);
  }
  if (dichos.size === 0) return NINGUNO;
  if (hayAlgo(hay.eventos) || hayAlgo(hay.predicaciones)) dichos.add('ministerio');
  const propias = [
    hay.habitos,
    hay.planes,
    hay.peticiones,
    hay.acciones,
    hay.pagos?.finanzas.fijos,
  ];
  if (propias.some(hayAlgo)) dichos.add('personal');
  return AMBITOS.filter((ambito) => dichos.has(ambito));
}

const esDe =
  (ambito: Ambito) =>
  (renglon: Renglon): boolean =>
    ambitoDe(renglon) === ambito;

/** Los días con solo lo suyo. Uno que se quede sin nada no está. */
export function losDiasDe(dias: Dias, filtro: Filtro): Dias {
  if (filtro === null) return dias;
  const suyos = new Map<string, readonly Renglon[]>();
  for (const [dia, renglones] of dias) {
    const quedan = renglones.filter(esDe(filtro));
    if (quedan.length > 0) suyos.set(dia, quedan);
  }
  return suyos;
}

export function lasTareasDe(tareas: Tareas, filtro: Filtro): Tareas {
  if (filtro === null) return tareas;
  const suyas = (renglones: readonly Renglon[]): readonly Renglon[] =>
    renglones.filter(esDe(filtro));
  return {
    deAntes: suyas(tareas.deAntes),
    paraHoy: suyas(tareas.paraHoy),
    masAdelante: suyas(tareas.masAdelante),
    sinDia: suyas(tareas.sinDia),
    encargadas: suyas(tareas.encargadas),
    hechas: suyas(tareas.hechas),
  };
}

const noLoDice = (renglon: Renglon): boolean =>
  (renglon.de === 'cita' || renglon.de === 'tarea') && ambitoDe(renglon) === null;

/**
 * Los identificadores de las citas y las tareas que no dicen de qué son. Cada una una vez, por el
 * orden en que salen.
 */
export const sinDecirDeQue = (renglones: readonly Renglon[]): readonly string[] => [
  ...new Set(renglones.filter(noLoDice).map(({ id }) => id)),
];

/** Cuántas cosas son de otras partes. Lo que se repite siete días es una. */
export const deOtrasPartes = (renglones: readonly Renglon[], filtro: Filtro): number =>
  filtro === null
    ? 0
    : new Set(
        renglones
          .filter((uno) => ambitoDe(uno) !== filtro && !noLoDice(uno))
          .map(({ de, id }) => `${de}:${id}`),
      ).size;
