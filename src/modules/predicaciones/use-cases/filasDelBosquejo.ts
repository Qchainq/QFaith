// Lo que se ve en el editor del bosquejo: los bloques y, donde había otro, la vuelta atrás.
import { esLoMismo } from '@shared/services/contenido/juntar';
import type { Bloque } from '@shared/services/contenido/predicacion';

import type { BloqueQuitado, Bloques } from './bloques';
import type { BloquePartido } from './partirBloque';

/** Uno que se acaba de quitar, con el nombre que tenía entonces. */
export interface Quitado extends BloqueQuitado {
  readonly nombre: string;
}

export type FilaDelBosquejo =
  | { readonly que: 'bloque'; readonly bloque: Bloque; readonly puesto: number }
  | { readonly que: 'quitado'; readonly quitado: Quitado }
  | { readonly que: 'partido'; readonly partido: BloquePartido };

/** Con qué se reconoce el aviso de uno que ya no está. */
export const claveDelQuitado = (id: string): string => `quitado:${id}`;
/** Y el del último que se partió. */
export const CLAVE_DEL_PARTIDO = 'partido';
export function claveDeLaFila(fila: FilaDelBosquejo): string {
  switch (fila.que) {
    case 'bloque':
      return fila.bloque.id;
    case 'quitado':
      return claveDelQuitado(fila.quitado.bloque.id);
    case 'partido':
      return CLAVE_DEL_PARTIDO;
  }
}

/**
 * El aviso de que se quitó va en el sitio que ocupaba: es donde se está mirando, y ahí no
 * tapa nada ni desaparece solo a mitad de leerlo. El de que se partió, encima de lo primero
 * que quede de él.
 */
export function filasDelBosquejo(
  bloques: Bloques,
  quitados: readonly Quitado[],
  partido: BloquePartido | null = null,
): readonly FilaDelBosquejo[] {
  const primero =
    partido === null
      ? undefined
      : bloques.find(({ id }) => partido.partes.some((parte) => parte.id === id));
  const estan = new Set(bloques.map(({ id }) => id));
  /** Detrás de cuál va cada aviso; `null`, delante de todos. */
  const tras = new Map<string | null, Quitado[]>();
  for (const quitado of quitados) {
    const cual = quitado.delante.find((id) => estan.has(id)) ?? null;
    tras.set(cual, [...(tras.get(cual) ?? []), quitado]);
  }
  const avisosTras = (cual: string | null): readonly FilaDelBosquejo[] =>
    (tras.get(cual) ?? []).map((quitado) => ({ que: 'quitado', quitado }));
  return [
    ...avisosTras(null),
    ...bloques.flatMap((bloque, puesto): readonly FilaDelBosquejo[] => [
      ...(partido !== null && bloque === primero ? [{ que: 'partido' as const, partido }] : []),
      { que: 'bloque', bloque, puesto },
      ...avisosTras(bloque.id),
    ]),
  ];
}

/**
 * Los de ahora, pero siendo los mismos objetos de antes en los que no ha cambiado nada.
 *
 * Al guardar vuelve una copia de todos. Sin esto, cada guardado volvería a pintar treinta
 * tarjetas y a contar todas las palabras, justo mientras se escribe.
 */
export function losMismos(antes: Bloques, ahora: Bloques): Bloques {
  if (antes === ahora) return antes;
  const previos = new Map(antes.map((bloque) => [bloque.id, bloque]));
  const quedan = ahora.map((bloque) => {
    const previo = previos.get(bloque.id);
    return previo !== undefined && esLoMismo(previo, bloque) ? previo : bloque;
  });
  const iguales =
    quedan.length === antes.length && quedan.every((bloque, i) => bloque === antes[i]);
  return iguales ? antes : quedan;
}

/** ¿Nadie ha escrito nada aún? Entonces se puede cambiar de forma sin perder nada. */
export const sinEstrenar = (bloques: Bloques): boolean =>
  bloques.every(({ titulo, texto }) => titulo.trim() === '' && texto.trim() === '');
