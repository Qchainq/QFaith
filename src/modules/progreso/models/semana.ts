// «Tu semana»: lo de los últimos siete días, en dos segundos.
//
// Se elige solo y solo sale lo que hay: un «0» no se enseña nunca, y nadie ve qué es lo que
// no ha hecho (invariante 12).
import { desdeCuando, diasDelPeriodo, type Hecho } from './progreso';

/** En el orden en que se eligen. */
export const COSAS_DE_LA_SEMANA = [
  'habitos',
  'lectura',
  'personas',
  'tareas',
  'respondidas',
  'diario',
] as const;
export type CosaDeLaSemana = (typeof COSAS_DE_LA_SEMANA)[number];

export const INDICADORES_COMO_MUCHO = 3;

export interface Indicador {
  readonly que: CosaDeLaSemana;
  /** Nunca cero. De la lectura son días; de lo demás, veces. */
  readonly cuantos: number;
}

export interface DiaDeLaSemana {
  readonly dia: string;
  readonly conAlgo: boolean;
}

export interface Semana {
  /** Tres como mucho. Vacío si aún no hay nada que contar. */
  readonly indicadores: readonly Indicador[];
  /** Siete, con hoy al final. */
  readonly dias: readonly DiaDeLaSemana[];
}

/** De dónde sale. De cada cosa, los días en que la hubo: uno por cada vez. */
export interface LoDeEstosDias {
  /** De `repositorioProgreso`. */
  readonly hechos: readonly Hecho[];
  /** Los días en que se dio por leído algún capítulo de la Biblia, sin plan. */
  readonly capitulos: readonly string[];
  /** Citas con alguien que ya pasaron. */
  readonly encuentros: readonly string[];
  /** Tareas de la agenda hechas, sin las que tiene otra persona. */
  readonly tareas: readonly string[];
}

export function contarLaSemana(hay: LoDeEstosDias, hoy: string): Semana {
  const desde = desdeCuando('semana', hoy) ?? '';
  const deEstos = (dias: readonly string[]) => dias.filter((dia) => dia >= desde && dia <= hoy);
  const de = (que: Hecho['que']) =>
    deEstos(hay.hechos.filter((hecho) => hecho.que === que).map(({ dia }) => dia));

  const veces: Readonly<Record<CosaDeLaSemana, number>> = {
    habitos: de('habitos').length,
    lectura: new Set([...de('lecturas'), ...deEstos(hay.capitulos)]).size,
    personas: deEstos(hay.encuentros).length,
    // Lo que alguien se propuso en un sermón también está en sus tareas.
    tareas: deEstos(hay.tareas).length + de('propositos').length,
    respondidas: de('oraciones').length,
    diario: de('diario').length,
  };

  const conAlgo = new Set([
    ...hay.hechos.map(({ dia }) => dia),
    ...hay.capitulos,
    ...hay.encuentros,
    ...hay.tareas,
  ]);
  return {
    indicadores: COSAS_DE_LA_SEMANA.filter((que) => veces[que] > 0)
      .slice(0, INDICADORES_COMO_MUCHO)
      .map((que) => ({ que, cuantos: veces[que] })),
    dias: diasDelPeriodo('semana', hoy).map((dia) => ({ dia, conAlgo: conAlgo.has(dia) })),
  };
}
