// Lo que va a más. Se mira lo de estos siete días y lo de los siete de antes, y **solo se dice lo
// que ha crecido, lo que ha vuelto y lo que se mantiene**.
//
// Lo que va a menos no se dice, ni siquiera callándolo a la vista: si no hay nada que decir, la
// sección no sale. Una semana floja no es un retroceso, y aquí no se ponen notas (invariante 12).
//
// Se cuentan días, y no veces: empezar tres hábitos más no es cuidarlos más. Las oraciones
// respondidas y las tareas no entran: las primeras no son mérito de nadie, y hacer más cosas no
// es crecer.
import { moverDia } from '@shared/i18n/calendario';

import {
  desdeCuando,
  diasConAlgo,
  entreDias,
  type CosaHecha,
  type Hecho,
} from '../models/progreso';

const SE_MIRAN = {
  lectura: ['lecturas', 'capitulos'],
  habitos: ['habitos'],
  personas: ['encuentros'],
  diario: ['diario'],
} as const satisfies Readonly<Record<string, readonly CosaHecha[]>>;
export type CosaQueCrece = keyof typeof SE_MIRAN;
const COSAS = Object.keys(SE_MIRAN) as readonly CosaQueCrece[];

export interface LoQueCrece {
  readonly que: CosaQueCrece;
  /** Más días que antes, otra vez después de un tiempo sin, o los mismos. */
  readonly como: 'mas' | 'vuelve' | 'sigue';
  /** Los días de estos siete en que lo hubo. */
  readonly dias: number;
  /** Los de los siete anteriores. */
  readonly antes: number;
}

const SE_DICEN = 3;
/** Un día y otro día no son una costumbre. */
const PARA_SEGUIR = 2;
const ORDEN: readonly LoQueCrece['como'][] = ['mas', 'vuelve', 'sigue'];

/** @param hechos Los de los últimos treinta días: `useHechosRecientes`. */
export function loQueCrece(hechos: readonly Hecho[], hoy: string): readonly LoQueCrece[] {
  const anteriores = moverDia(hoy, -7);
  const deEstos = entreDias(hechos, desdeCuando('semana', hoy), hoy);
  const deAntes = entreDias(hechos, desdeCuando('semana', anteriores), anteriores);
  const deMasAtras = entreDias(hechos, null, moverDia(hoy, -14));

  const todo = COSAS.flatMap((que): readonly LoQueCrece[] => {
    const cuales: readonly CosaHecha[] = SE_MIRAN[que];
    const en = (unos: readonly Hecho[]): number =>
      diasConAlgo(unos.filter((hecho) => cuales.includes(hecho.que))).size;
    const dias = en(deEstos);
    const antes = en(deAntes);
    const como =
      antes > 0 && dias > antes
        ? 'mas'
        : // Sin nada de antes no se sabe si es nuevo o ha vuelto: de eso no se dice nada.
          dias > 0 && antes === 0 && en(deMasAtras) > 0
          ? 'vuelve'
          : dias >= PARA_SEGUIR && dias === antes
            ? 'sigue'
            : null;
    return como === null ? [] : [{ que, como, dias, antes }];
  });
  return ORDEN.flatMap((como) => todo.filter((uno) => uno.como === como)).slice(0, SE_DICEN);
}
