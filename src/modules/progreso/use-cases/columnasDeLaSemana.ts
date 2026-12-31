// Qué tres cosas se ven de la semana en Inicio.
//
// Antes lo que la persona ha elegido cuidar, que es lo que tiene un «de cuántos». Donde no llega,
// lo que ha ido haciendo sin proponérselo.
import { EN_INICIO_COMO_MUCHO, type ClaseDeMeta } from '@modules/metas/models/meta';
import type { MetaContada } from '@modules/metas/use-cases/avance';

import type { CosaDeLaSemana, Indicador } from '../models/semana';

export type Columna =
  | { readonly de: 'meta'; readonly contada: MetaContada }
  | { readonly de: 'indicador'; readonly indicador: Indicador };

/** Lo que ya cuenta una meta de esa clase: dos columnas de lectura dirían lo mismo dos veces. */
const LO_CUENTA: Readonly<Partial<Record<ClaseDeMeta, CosaDeLaSemana>>> = {
  leer: 'lectura',
  plan: 'lectura',
  habito: 'habitos',
  personas: 'personas',
  diario: 'diario',
};

export function columnasDeLaSemana(
  metas: readonly MetaContada[],
  indicadores: readonly Indicador[],
): readonly Columna[] {
  const contado = new Set(metas.map(({ meta }) => LO_CUENTA[meta.clase]));
  return [
    ...metas.map((contada) => ({ de: 'meta', contada }) as const),
    ...indicadores
      .filter(({ que }) => !contado.has(que))
      .map((indicador) => ({ de: 'indicador', indicador }) as const),
  ].slice(0, EN_INICIO_COMO_MUCHO);
}
