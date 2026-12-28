// De qué sermones se puede escribir en el diario.
//
// Para quien escribe, un sermón es lo que escuchó. Si lo publicó su iglesia, es ese; si no,
// es la nota que tomó. Las notas de uno publicado no salen aparte: serían el mismo dos veces.
import { rotuloDe } from '@shared/services/contenido/describirContenido';
import type { SermonEnlazado } from '@shared/services/contenido/sermonEnlazado';

import type { NotaSermon, Sermon } from '../models/sermon';
import { sueltas } from './gestionSermones';

export interface SermonQueEnlazar {
  readonly enlace: SermonEnlazado;
  /** Vacío si no tiene. */
  readonly titulo: string;
  /** Quién predicó, si se sabe. */
  readonly de: string | null;
  readonly fecha: string | null;
}

const rotuloDeNota = ({ texto }: NotaSermon): string =>
  rotuloDe({ titulo: '', texto, protegida: false }) ?? '';

/** Los más recientes primero. De los que no se sabe cuándo fueron, al final. */
export function sermonesQueEnlazar(
  publicados: readonly Sermon[],
  notas: readonly NotaSermon[],
): readonly SermonQueEnlazar[] {
  return [
    ...publicados.map(({ id, titulo, predicador, fecha }) => ({
      enlace: { sermonId: id, titulo: titulo ?? '' },
      titulo: titulo ?? '',
      de: predicador,
      fecha,
    })),
    ...sueltas(publicados, notas).map((nota) => ({
      enlace: { notaId: nota.id },
      titulo: rotuloDeNota(nota),
      de: null,
      fecha: nota.creadaEn,
    })),
  ].sort((a, b) => (b.fecha ?? '').localeCompare(a.fecha ?? ''));
}

/** La nota propia a la que lleva el enlace: ella misma, o la que se tomó de ese sermón. */
export function notaDe(
  enlace: SermonEnlazado,
  notas: readonly NotaSermon[],
): { readonly id: string; readonly rotulo: string } | null {
  const nota = notas.find((una) =>
    'notaId' in enlace ? una.id === enlace.notaId : una.sermonId === enlace.sermonId,
  );
  return nota === undefined ? null : { id: nota.id, rotulo: rotuloDeNota(nota) };
}
