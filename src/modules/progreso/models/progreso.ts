// Lo que la persona ha ido haciendo, contado.
//
// Solo lo hecho. Nada de lo que falta, ni porcentajes, ni que esta semana fue peor que la otra:
// eso sería una nota, y aquí no se ponen notas (invariante 12). Un tiempo solo se pone al lado
// de otro para decir lo que ha crecido (`loQueCrece`). Los estados del Pulso tampoco entran:
// cómo ha estado alguien no es un progreso.
import { moverDia } from '@shared/i18n/calendario';
import type { TipoContenido } from '@shared/services/contenido/catalogo';
import type { Referencia } from '@shared/services/contenido/referencia';

/** En el orden en que se enseña. */
export const COSAS_HECHAS = [
  'habitos',
  /** Las de un plan. */
  'lecturas',
  /** Capítulos de la Biblia dados por leídos, sean o no de un plan. */
  'capitulos',
  'planes',
  /** Ratos con alguien: las citas que ya pasaron, y los apuntados a mano en una meta. */
  'encuentros',
  'tareas',
  /** Las que se han escrito. Cuánto se ora no se mide, ni aquí ni en ningún sitio. */
  'peticiones',
  /** Las que se dieron por respondidas. */
  'oraciones',
  'memoriales',
  'diario',
  'sermones',
  'propositos',
  /** Lo que se apunta en una meta propia. Lo de las demás sale de donde se hace. */
  'metas',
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
  /** Cómo se llama, si ya se sabe sin volver a abrir nada. */
  readonly nombre?: string;
  /** El que se leyó, si es uno de la Biblia. Cómo se llama depende del idioma. */
  readonly capitulo?: Pick<Referencia, 'libro' | 'capitulo'>;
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

/** Lo de esos días, los dos incluidos. Uno que aún no ha llegado puede venir de otro huso. */
export const entreDias = (
  hechos: readonly Hecho[],
  desde: string | null,
  hasta: string,
): readonly Hecho[] => hechos.filter(({ dia }) => (desde === null || dia >= desde) && dia <= hasta);

/** Cuántas veces cada cosa. Lo que no se ha hecho no sale. */
export function contar(hechos: readonly Hecho[]): readonly Cuenta[] {
  const cuentas = new Map<CosaHecha, Cuenta>();
  for (const hecho of hechos) {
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
export const diasConAlgo = (hechos: readonly Hecho[]): ReadonlySet<string> =>
  new Set(hechos.map(({ dia }) => dia));
