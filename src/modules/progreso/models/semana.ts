// «Tu semana»: lo de los últimos siete días, en dos segundos.
//
// Se elige solo y solo sale lo que hay: un «0» no se enseña nunca, y nadie ve qué es lo que
// no ha hecho (invariante 12).
import {
  desdeCuando,
  diasConAlgo,
  diasDelPeriodo,
  entreDias,
  type CosaHecha,
  type Hecho,
} from './progreso';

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

/**
 * Lo de los últimos siete días, contado sobre lo mismo que enseña Progreso: las dos pantallas
 * no pueden decir días distintos.
 */
export function contarLaSemana(hechos: readonly Hecho[], hoy: string): Semana {
  const deEstos = entreDias(hechos, desdeCuando('semana', hoy), hoy);
  const de = (...cuales: readonly CosaHecha[]) => deEstos.filter(({ que }) => cuales.includes(que));

  const veces: Readonly<Record<CosaDeLaSemana, number>> = {
    habitos: de('habitos').length,
    lectura: diasConAlgo(de('lecturas', 'capitulos')).size,
    personas: de('encuentros').length,
    // Lo que alguien se propuso en un sermón también está en sus tareas.
    tareas: de('tareas', 'propositos').length,
    respondidas: de('oraciones').length,
    diario: de('diario').length,
  };

  const conAlgo = diasConAlgo(deEstos);
  return {
    indicadores: COSAS_DE_LA_SEMANA.filter((que) => veces[que] > 0)
      .slice(0, INDICADORES_COMO_MUCHO)
      .map((que) => ({ que, cuantos: veces[que] })),
    dias: diasDelPeriodo('semana', hoy).map((dia) => ({ dia, conAlgo: conAlgo.has(dia) })),
  };
}
