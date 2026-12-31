// De qué lectura es el capítulo que se tiene abierto en la Biblia, y cuál viene después.
//
// Con esto se lee entera sin volver a la lista entre un capítulo y el siguiente.
import type { Referencia } from '@shared/services/contenido/referencia';

import { claveDeDia, claveDePasaje, comoReferencia, type DiaPlan } from '../models/plan';
import { lecturasParaElDia, type PlanConRecorrido } from './recorrido';

/**
 * Un capítulo de la lectura. En los del catálogo puede haber dos pasajes del mismo: en la
 * Biblia es una sola parada, y al acabarla están leídos los dos.
 */
export interface Parada extends Pick<Referencia, 'libro' | 'capitulo'> {
  /** Por cuál se abre, si no es por el principio. */
  readonly versiculo: number | null;
  /** Con qué se marcan (`claveDePasaje`). */
  readonly claves: readonly string[];
}

export interface LecturaDelCapitulo {
  readonly inscripcionId: string;
  readonly numero: number;
  readonly paradas: readonly Parada[];
  /** La del capítulo que se tiene abierto. */
  readonly parada: Parada;
  /** Qué puesto ocupa, contando desde 1. */
  readonly cual: number;
  /** Es la que toca hoy, o la que se ha leído hoy. */
  readonly deHoy: boolean;
  readonly leida: boolean;
  /** Es de un día guiado: acabarla no acaba el día, que sigue en su plan. */
  readonly guiada: boolean;
}

export function paradasDe({ referencias }: Pick<DiaPlan, 'referencias'>): readonly Parada[] {
  const paradas: (Parada & { readonly claves: string[] })[] = [];
  for (const pasaje of referencias) {
    const { libro, capitulo, versiculoInicio } = comoReferencia(pasaje);
    const clave = claveDePasaje(pasaje);
    const ya = paradas.find((una) => una.libro === libro && una.capitulo === capitulo);
    if (ya === undefined) {
      paradas.push({ libro, capitulo, versiculo: versiculoInicio, claves: [clave] });
    } else ya.claves.push(clave);
  }
  return paradas;
}

/**
 * La lectura a la que pertenece un capítulo, o `null` si no es de ninguna.
 *
 * Si se abrió desde el plan es la que se pidió, sea del día que sea. Si se llegó por la Biblia,
 * solo la que toca hoy y no se ha leído: de las demás no viene a cuento decir nada.
 */
export function lecturaDelCapitulo(
  planes: readonly PlanConRecorrido[],
  { libro, capitulo }: Pick<Referencia, 'libro' | 'capitulo'>,
  { hoy, pedida }: { readonly hoy: string; readonly pedida?: string | undefined },
): LecturaDelCapitulo | null {
  const lasDeHoy = lecturasParaElDia(planes, hoy);
  const laPedida = planes.flatMap(({ inscripcion: { id }, plan, dias, recorrido }) =>
    dias.flatMap((lectura) =>
      claveDeDia(id, lectura.numero) === pedida
        ? [{ inscripcionId: id, plan, lectura, leida: recorrido.leidas.has(lectura.numero) }]
        : [],
    ),
  );
  for (const { inscripcionId, plan, lectura, leida } of [
    ...laPedida,
    ...lasDeHoy.filter((una) => !una.leida),
  ]) {
    const paradas = paradasDe(lectura);
    const parada = paradas.find((una) => una.libro === libro && una.capitulo === capitulo);
    if (parada === undefined) continue;
    const { numero } = lectura;
    return {
      inscripcionId,
      numero,
      paradas,
      parada,
      cual: paradas.indexOf(parada) + 1,
      deHoy: lasDeHoy.some((una) => una.inscripcionId === inscripcionId && una.numero === numero),
      leida,
      guiada: plan.guia !== undefined,
    };
  }
  return null;
}

/**
 * A cuál se pasa al acabar esta, o `null` si con ella se acaba la lectura.
 *
 * Quien empezó por la segunda va después a la primera, que es la que le queda. Al releer una ya
 * leída se va en orden, y se para en la última.
 */
export function laQueSigue(
  { paradas, cual, leida }: LecturaDelCapitulo,
  hechos: readonly string[],
): Parada | null {
  const despues = paradas.slice(cual);
  if (leida) return despues[0] ?? null;
  const falta = (una: Parada): boolean => !estaLeida(una, hechos);
  return despues.find(falta) ?? paradas.slice(0, cual - 1).find(falta) ?? null;
}

export const estaLeida = ({ claves }: Parada, hechos: readonly string[]): boolean =>
  claves.every((clave) => hechos.includes(clave));
