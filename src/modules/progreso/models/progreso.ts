// Lo que la persona ha ido haciendo, contado.
//
// Solo lo hecho. Nada de lo que falta, ni porcentajes, ni comparar un tiempo con otro: eso
// sería una nota, y aquí no se ponen notas (invariante 12). Los estados del Pulso tampoco
// entran: cómo ha estado alguien no es un progreso.
import { moverDia } from '@shared/i18n/calendario';
import type { TipoContenido } from '@shared/services/contenido/catalogo';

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
  /** El instante entero si se sabe, para ordenar lo de un mismo día. */
  readonly cuando: string;
  /** El registro donde está escrito su nombre. Un plan del catálogo no lleva el suyo encima. */
  readonly de: { readonly tipo: TipoContenido; readonly id: string } | null;
  /** De qué plan o de qué hábito es, si es de alguno. */
  readonly parteDe?: string;
}

export interface Cuenta {
  readonly que: CosaHecha;
  readonly veces: number;
  /** Lo más reciente de esa clase. */
  readonly ultimo: Hecho;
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

/** Los siete o los treinta, en orden y con hoy al final. */
export const diasDelPeriodo = (periodo: Exclude<Periodo, 'todo'>, hoy: string): readonly string[] =>
  Array.from({ length: DIAS[periodo] }, (_nada, cual) => moverDia(hoy, cual + 1 - DIAS[periodo]));

const entra = (dia: string, desde: string | null): boolean => desde === null || dia >= desde;

/** Cuántas veces cada cosa. Lo que no se ha hecho no sale. */
export function contar(hechos: readonly Hecho[], desde: string | null): readonly Cuenta[] {
  const cuentas = new Map<CosaHecha, Cuenta>();
  for (const hecho of hechos) {
    if (!entra(hecho.dia, desde)) continue;
    const { que } = hecho;
    const hasta = cuentas.get(que);
    cuentas.set(que, {
      que,
      veces: (hasta?.veces ?? 0) + 1,
      ultimo: hasta === undefined || hecho.cuando > hasta.ultimo.cuando ? hecho : hasta.ultimo,
    });
  }
  return COSAS_HECHAS.flatMap((que) => cuentas.get(que) ?? []);
}

/** Los días en que hubo algo, sea lo que sea y cuantas veces fuera. */
export const diasConAlgo = (hechos: readonly Hecho[], desde: string | null): ReadonlySet<string> =>
  new Set(hechos.flatMap(({ dia }) => (entra(dia, desde) ? [dia] : [])));
