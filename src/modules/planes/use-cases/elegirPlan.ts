// Encontrar un plan entre cuarenta: por lo que se puede filtrar, y por lo que se busca.
//
// Lo que se contesta en «Encuentra el tuyo» no se guarda ni sale de aquí: dice mucho de lo que
// alguien está viviendo. Tampoco se mira el Pulso ni nada de lo que haya escrito. Se elige con lo
// que acaba de decir, y se le explica por qué sale cada uno.
import type { PlanDeLaCasa } from '../contenido/planesDeLaCasa';
import {
  COLECCIONES,
  type Coleccion,
  type MinutosDeUnDia,
  type Nivel,
  type ParaQuien,
} from '../models/guia';

export interface FiltroDePlanes {
  readonly minutos: MinutosDeUnDia | null;
  readonly nivel: Nivel | null;
  readonly para: ParaQuien | null;
}

export const SIN_FILTRO: FiltroDePlanes = { minutos: null, nivel: null, para: null };

/**
 * Los que cumplen todo lo que se ha elegido. Uno para todos no sale al buscar para alguien.
 *
 * Salen juntos los de cada tema, y los temas en el orden de la portada: cuarenta títulos por
 * número no dicen nada, y así se recorren de un vistazo.
 */
export const filtrarPlanes = <P extends PlanDeLaCasa>(
  planes: readonly P[],
  { minutos, nivel, para }: FiltroDePlanes,
): readonly P[] =>
  planes
    .filter(
      ({ guia }) =>
        (minutos === null || guia.minutos === minutos) &&
        (nivel === null || guia.nivel === nivel) &&
        (para === null || guia.para.includes(para)),
    )
    .sort((a, b) => COLECCIONES.indexOf(a.guia.coleccion) - COLECCIONES.indexOf(b.guia.coleccion));

/** Lo que hay de cada cosa, para no ofrecer un filtro que no deja nada. */
export const hayCon = (
  planes: readonly PlanDeLaCasa[],
  filtro: FiltroDePlanes,
  cambio: Partial<FiltroDePlanes>,
): boolean => filtrarPlanes(planes, { ...filtro, ...cambio }).length > 0;

// ── «Encuentra el tuyo» ──────────────────────────────────────────────────

export const BUSCO = [
  'orar',
  'conocerAJesus',
  'conocerLaBiblia',
  'cambiar',
  'momentoDificil',
  'pareja',
  'familia',
  'etapa',
  'servir',
  'ensenar',
] as const;
export type LoQueSeBusca = (typeof BUSCO)[number];

/** Cómo se lleva cada quien con la Biblia. Dice de qué nivel conviene que sea. */
export const TRATO_CON_LA_BIBLIA = ['empezando', 'aVeces', 'aMenudo'] as const;
export type TratoConLaBiblia = (typeof TRATO_CON_LA_BIBLIA)[number];

export interface Respuestas {
  readonly minutos: MinutosDeUnDia;
  readonly busco: LoQueSeBusca;
  readonly trato: TratoConLaBiblia;
}

/** Los que mejor contestan a cada cosa, el primero antes. Después, los de esas colecciones. */
const RESPONDEN: Readonly<
  Record<
    LoQueSeBusca,
    { readonly planes: readonly number[]; readonly colecciones: readonly Coleccion[] }
  >
> = {
  orar: { planes: [19, 14, 22], colecciones: ['transformacion'] },
  conocerAJesus: { planes: [21, 20, 13, 42], colecciones: ['primeros'] },
  conocerLaBiblia: { planes: [12, 13, 14, 15, 37, 42], colecciones: ['biblia'] },
  cambiar: { planes: [24, 23, 22, 19, 26, 25], colecciones: ['transformacion'] },
  momentoDificil: { planes: [31, 1, 11, 25, 2, 10], colecciones: ['dificiles'] },
  pareja: { planes: [33, 3, 32], colecciones: ['familia'] },
  familia: { planes: [36, 4, 34, 35], colecciones: ['familia'] },
  etapa: { planes: [8, 27, 28, 29, 30], colecciones: ['etapas'] },
  servir: { planes: [18, 38, 7, 5, 6, 39], colecciones: ['lideres', 'ministerio'] },
  ensenar: { planes: [40, 41, 39, 37], colecciones: ['ministerio', 'lideres'] },
};

const NIVEL_PARA: Readonly<Record<TratoConLaBiblia, readonly Nivel[]>> = {
  empezando: ['principiante'],
  aVeces: ['principiante', 'intermedio'],
  aMenudo: ['intermedio', 'profundo'],
};

/** Por qué sale. Se dice con palabras debajo de cada uno. */
export const MOTIVOS = ['busco', 'tiempo', 'nivel'] as const;
export type Motivo = (typeof MOTIVOS)[number];

export interface Recomendado {
  readonly plan: PlanDeLaCasa;
  readonly motivos: readonly Motivo[];
}

const CUANTOS = 3;

/**
 * Los tres que mejor van con lo que se ha contestado, el mejor antes.
 *
 * Manda lo que se busca. Después, que quepa en el tiempo que hay: a quien tiene cinco minutos no
 * se le propone uno de treinta salvo que no haya otro. Y por último, el nivel.
 */
export function recomendarPlanes(
  planes: readonly PlanDeLaCasa[],
  { minutos, busco, trato }: Respuestas,
): readonly Recomendado[] {
  const { planes: primero, colecciones } = RESPONDEN[busco];
  return planes
    .flatMap((plan) => {
      const { numero, coleccion, minutos: suyos, nivel } = plan.guia;
      const puesto = primero.indexOf(numero);
      if (puesto < 0 && !colecciones.includes(coleccion)) return [];
      const cabe = suyos <= minutos;
      const suNivel = NIVEL_PARA[trato].includes(nivel);
      const vale =
        (puesto < 0 ? 0 : 6 - puesto / 2) +
        (suyos === minutos ? 4 : cabe ? 2 : -6) +
        (suNivel ? 3 : 0);
      const motivos = MOTIVOS.filter((cual) =>
        cual === 'busco' ? true : cual === 'tiempo' ? cabe : suNivel,
      );
      return [{ plan, motivos, vale }];
    })
    .sort((a, b) => b.vale - a.vale || a.plan.guia.numero - b.plan.guia.numero)
    .slice(0, CUANTOS)
    .map(({ plan, motivos }) => ({ plan, motivos }));
}

/**
 * El que viene bien detrás de uno terminado, sin repetir lo que ya se hizo. Primero los que se
 * eligieron a mano al escribirlo (de la oración se pasa a los salmos, no al dinero); si ya se
 * hicieron, el que más se le parece.
 */
export function elSiguiente(
  planes: readonly PlanDeLaCasa[],
  terminado: number,
  hechos: ReadonlySet<number>,
): PlanDeLaCasa | null {
  const este = planes.find(({ guia }) => guia.numero === terminado)?.guia;
  const quedan = planes.filter(
    // Los de una fecha se buscan cuando toca: nadie quiere el de Navidad en mayo.
    ({ guia: { numero, coleccion } }) =>
      numero !== terminado && coleccion !== 'fechas' && !hechos.has(numero),
  );
  if (este === undefined) return null;
  for (const numero of este.luego) {
    const elegido = quedan.find(({ guia }) => guia.numero === numero);
    if (elegido !== undefined) return elegido;
  }
  const parecido = ({ guia }: PlanDeLaCasa): number =>
    (guia.coleccion === este.coleccion ? 4 : 0) +
    (guia.para.some((quien) => quien !== 'todos' && este.para.includes(quien)) ? 2 : 0) +
    (guia.minutos === este.minutos ? 1 : 0) +
    (guia.nivel === este.nivel ? 1 : 0);
  return (
    [...quedan].sort((a, b) => parecido(b) - parecido(a) || a.guia.numero - b.guia.numero)[0] ??
    null
  );
}
