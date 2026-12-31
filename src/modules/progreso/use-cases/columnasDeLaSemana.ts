// Qué tres cosas se ven de la semana en Inicio.
//
// Antes lo que la persona ha elegido cuidar, que es lo que tiene un «de cuántos». Donde no llega,
// lo que ha ido haciendo sin proponérselo, y ahí se reparte el sitio: lo que se lee, lo que se le
// lleva a Dios y lo que se hace. Con una lista fija, a la oración y al diario no les tocaba nunca.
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

/**
 * A cuál se le da sitio antes. La oración y el diario comparten uno: va el que más se haya llevado
 * estos días, y el otro se queda para cuando sobre.
 */
function porTurno(indicadores: readonly Indicador[]): readonly Indicador[] {
  const de = (que: CosaDeLaSemana) => indicadores.filter((uno) => uno.que === que);
  const [loMasEscrito = [], loOtro = []] = [de('respondidas'), de('diario')].sort(
    ([uno], [otro]) => (otro?.cuantos ?? 0) - (uno?.cuantos ?? 0),
  );
  return [
    ...de('lectura'),
    ...loMasEscrito,
    ...de('habitos'),
    ...de('personas'),
    ...de('tareas'),
    ...loOtro,
  ];
}

export function columnasDeLaSemana(
  metas: readonly MetaContada[],
  indicadores: readonly Indicador[],
): readonly Columna[] {
  const contado = new Set(metas.map(({ meta }) => LO_CUENTA[meta.clase]));
  return [
    ...metas.map((contada) => ({ de: 'meta', contada }) as const),
    ...porTurno(indicadores.filter(({ que }) => !contado.has(que))).map(
      (indicador) => ({ de: 'indicador', indicador }) as const,
    ),
  ].slice(0, EN_INICIO_COMO_MUCHO);
}
