// Lo que la persona ha ido haciendo, contado.
//
// Solo lo hecho. Nada de lo que falta, ni porcentajes, ni comparar un tiempo con otro: eso
// sería una nota, y aquí no se ponen notas (invariante 12). Los estados del Pulso tampoco
// entran: cómo ha estado alguien no es un progreso.
import { moverDia } from '@shared/i18n/calendario';

/** En el orden en que se enseña. */
export const COSAS_HECHAS = [
  'habitos',
  'lecturas',
  'planes',
  'oraciones',
  'memoriales',
  'diario',
  'sermones',
  'propositos',
] as const;
export type CosaHecha = (typeof COSAS_HECHAS)[number];

export interface Hecho {
  readonly que: CosaHecha;
  /** `AAAA-MM-DD`, en el calendario de quien lo hizo. */
  readonly dia: string;
}

export interface Cuenta {
  readonly que: CosaHecha;
  readonly veces: number;
}

export const PERIODOS = ['semana', 'mes', 'todo'] as const;
export type Periodo = (typeof PERIODOS)[number];

const DIAS: Readonly<Record<Exclude<Periodo, 'todo'>, number>> = { semana: 7, mes: 30 };

/**
 * El primer día que entra, con hoy incluido. `null` si entran todos.
 *
 * Son los últimos siete días, y no la semana del calendario: esa volvería a cero cada
 * lunes, como si lo del domingo ya no contara.
 */
export const desdeCuando = (periodo: Periodo, hoy: string): string | null =>
  periodo === 'todo' ? null : moverDia(hoy, 1 - DIAS[periodo]);

/** Cuántas veces cada cosa. Lo que no se ha hecho no sale. */
export function contar(hechos: readonly Hecho[], desde: string | null): readonly Cuenta[] {
  const veces = new Map<CosaHecha, number>();
  for (const { que, dia } of hechos) {
    if (desde === null || dia >= desde) veces.set(que, (veces.get(que) ?? 0) + 1);
  }
  return COSAS_HECHAS.flatMap((que) => {
    const cuantas = veces.get(que);
    return cuantas === undefined ? [] : [{ que, veces: cuantas }];
  });
}
