// Encontrar un plan entre más de cincuenta: por lo que se puede filtrar, y por lo que se busca.
//
// Lo que se contesta en «Encuentra el tuyo» no se guarda ni sale de aquí: dice mucho de lo que
// alguien está viviendo. Tampoco se mira el Pulso ni nada de lo que haya escrito. Se elige con lo
// que acaba de decir, y se le explica por qué sale cada uno.
import type { PlanDeLaCasa } from '../contenido/planesDeLaCasa';
import {
  COLECCIONES,
  MINUTOS,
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
 * Salen juntos los de cada tema, y los temas en el orden de la portada: cincuenta títulos por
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

/**
 * Lo que se pregunta después a quien busca algo para su etapa, o está pasando un momento difícil.
 * Sin ello no se sabría qué proponer: a quien cría solo no le sirve uno para recién casados.
 */
export const AFINAR = {
  etapa: [
    'juventud',
    'empezarDeAdulto',
    'noviazgo',
    'solteria',
    'recienCasados',
    'criar',
    'criarASolas',
    'mitadDelCamino',
    'anosMaduros',
  ],
  momentoDificil: [
    'ansiedad',
    'desanimo',
    'duelo',
    'separacion',
    'perdonar',
    'volver',
    'cansancio',
    'dudas',
  ],
} as const;
export type Afinado = (typeof AFINAR)['etapa' | 'momentoDificil'][number];

export const seAfina = (busco: LoQueSeBusca): busco is keyof typeof AFINAR => busco in AFINAR;

/** Cómo se lleva cada quien con la Biblia. Dice de qué nivel conviene que sea. */
export const TRATO_CON_LA_BIBLIA = ['empezando', 'aVeces', 'aMenudo'] as const;
export type TratoConLaBiblia = (typeof TRATO_CON_LA_BIBLIA)[number];

export interface Respuestas {
  readonly minutos: MinutosDeUnDia;
  readonly busco: LoQueSeBusca;
  /** Solo si `seAfina(busco)`. */
  readonly afina?: Afinado;
  readonly trato: TratoConLaBiblia;
}

interface LosQueResponden {
  /** El que mejor contesta, antes. */
  readonly planes: readonly number[];
  /** De dónde se completa, si de los suyos no hay bastantes que quepan en el tiempo. */
  readonly colecciones?: readonly Coleccion[];
}

const RESPONDEN: Readonly<Record<Exclude<LoQueSeBusca, keyof typeof AFINAR>, LosQueResponden>> = {
  orar: { planes: [19, 14, 22], colecciones: ['transformacion'] },
  conocerAJesus: { planes: [21, 55, 20, 13, 44, 45], colecciones: ['primeros'] },
  conocerLaBiblia: { planes: [12, 13, 14, 44, 15, 54, 46, 45, 42, 37], colecciones: ['biblia'] },
  cambiar: { planes: [24, 23, 22, 19, 26, 25], colecciones: ['transformacion'] },
  pareja: { planes: [33, 3, 32, 43] },
  familia: { planes: [36, 50, 4] },
  servir: { planes: [18, 47, 38, 7, 5, 48, 6, 39] },
  ensenar: { planes: [41, 48, 40, 53, 39, 37], colecciones: ['ministerio', 'lideres'] },
};

const RESPONDEN_A_LO_SUYO: Readonly<Record<Afinado, readonly number[]>> = {
  juventud: [8, 27, 43],
  empezarDeAdulto: [27, 43, 28],
  noviazgo: [43, 27, 23],
  solteria: [28, 27, 22],
  recienCasados: [32, 3, 33],
  criar: [34, 35, 50, 36],
  criarASolas: [51, 36, 34, 35],
  mitadDelCamino: [29, 47, 25],
  anosMaduros: [30, 49, 14],
  ansiedad: [1, 25, 14],
  desanimo: [11, 14, 54],
  duelo: [31, 11, 14],
  separacion: [52, 11, 14],
  perdonar: [2, 24, 23],
  volver: [24, 21, 20, 54],
  cansancio: [25, 29, 11],
  dudas: [10, 21, 55],
};

const quienesResponden = ({ busco, afina }: Respuestas): LosQueResponden => {
  if (!seAfina(busco)) return RESPONDEN[busco];
  const suyos: readonly Afinado[] = afina === undefined ? AFINAR[busco] : [afina];
  return { planes: suyos.flatMap((uno) => RESPONDEN_A_LO_SUYO[uno]) };
};

const NIVEL_PARA: Readonly<Record<TratoConLaBiblia, readonly Nivel[]>> = {
  empezando: ['principiante'],
  aVeces: ['principiante', 'intermedio'],
  aMenudo: ['intermedio', 'profundo'],
};

/** Por qué sale. Se dice con palabras debajo de cada uno; si pide más tiempo, también se dice. */
export const MOTIVOS = ['busco', 'tiempo', 'pideMas', 'nivel'] as const;
export type Motivo = (typeof MOTIVOS)[number];

export interface Recomendado {
  readonly plan: PlanDeLaCasa;
  readonly motivos: readonly Motivo[];
}

const CUANTOS = 3;

/** El que pide un poco más de tiempo del que se dijo. */
const unPocoMas = (minutos: MinutosDeUnDia): MinutosDeUnDia =>
  MINUTOS[MINUTOS.indexOf(minutos) + 1] ?? minutos;

/**
 * Los tres que mejor van con lo que se ha contestado, el mejor antes.
 *
 *   · Si ha dicho qué vive, delante va el escrito para eso, aunque pida un poco más de tiempo: a
 *     quien se acaba de separar no se le pone antes otro porque sea más corto.
 *   · Luego, los que contestan a lo que busca y caben en su tiempo; los que piden un poco más; los
 *     parecidos que sí caben; y uno de treinta minutos a quien tiene cinco, si no queda otro.
 *   · Los que ya conoce, detrás: busca uno nuevo.
 */
export function recomendarPlanes(
  planes: readonly PlanDeLaCasa[],
  respuestas: Respuestas,
  conocidos: ReadonlySet<string> = new Set(),
): readonly Recomendado[] {
  const { minutos, trato, afina } = respuestas;
  const { planes: primero, colecciones = [] } = quienesResponden(respuestas);
  const todos = planes
    .flatMap((plan) => {
      const { numero, coleccion, minutos: suyos, nivel } = plan.guia;
      const puesto = primero.indexOf(numero);
      const responde = puesto >= 0;
      if (!responde && !colecciones.includes(coleccion)) return [];
      const cabe = suyos <= minutos;
      const casiCabe = suyos <= unPocoMas(minutos);
      const suNivel = NIVEL_PARA[trato].includes(nivel);
      const tanda =
        afina !== undefined && puesto === 0 && casiCabe
          ? 0
          : responde && cabe
            ? 1
            : responde && casiCabe
              ? 2
              : cabe
                ? 3
                : 4;
      const vale =
        (responde ? 6 - puesto / 2 : 0) +
        (suyos === minutos ? 4 : cabe ? 2 : 0) +
        (suNivel ? 5 : 0);
      const es: Readonly<Record<Motivo, boolean>> = {
        busco: responde,
        tiempo: cabe,
        pideMas: !cabe,
        nivel: suNivel,
      };
      return [
        {
          plan,
          motivos: MOTIVOS.filter((cual) => es[cual]),
          responde,
          tanda: tanda + (conocidos.has(plan.id) ? 5 : 0),
          vale,
        },
      ];
    })
    .sort(
      (a, b) => a.tanda - b.tanda || b.vale - a.vale || a.plan.guia.numero - b.plan.guia.numero,
    );
  const vistos = todos.slice(0, CUANTOS);
  // Uno de lo que busca, siempre. Aunque todos pidan más tiempo del que dijo: que lo sepa.
  const suyo = vistos.some(({ responde }) => responde)
    ? undefined
    : todos.find((uno) => uno.responde);
  return [...(suyo === undefined ? vistos : [...vistos.slice(0, -1), suyo])].map(
    ({ plan, motivos }) => ({ plan, motivos }),
  );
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
