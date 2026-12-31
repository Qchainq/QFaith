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

/**
 * `respondidas` son las peticiones de oración de estos días: las que se dieron por respondidas y
 * también las que se escribieron. Lo que se cuenta es lo escrito, y nunca cuánto se ora.
 */
export const COSAS_DE_LA_SEMANA = [
  'habitos',
  'lectura',
  'personas',
  'tareas',
  'respondidas',
  'diario',
] as const;
export type CosaDeLaSemana = (typeof COSAS_DE_LA_SEMANA)[number];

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
  /** Todo lo que hay. Cuáles se ven lo dice `columnasDeLaSemana`. Vacío si no hay nada. */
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
  // La que se escribió y se respondió estos mismos días es una, y no dos.
  const peticiones = new Set(
    de('peticiones', 'oraciones').map((hecho) => hecho.de?.id ?? hecho.cuando),
  );

  const veces: Readonly<Record<CosaDeLaSemana, number>> = {
    habitos: de('habitos').length,
    lectura: diasConAlgo(de('lecturas', 'capitulos')).size,
    personas: de('encuentros').length,
    // Lo que alguien se propuso en un sermón también está en sus tareas.
    tareas: de('tareas', 'propositos').length,
    respondidas: peticiones.size,
    diario: de('diario').length,
  };

  const conAlgo = diasConAlgo(deEstos);
  return {
    indicadores: COSAS_DE_LA_SEMANA.filter((que) => veces[que] > 0).map((que) => ({
      que,
      cuantos: veces[que],
    })),
    dias: diasDelPeriodo('semana', hoy).map((dia) => ({ dia, conAlgo: conAlgo.has(dia) })),
  };
}
