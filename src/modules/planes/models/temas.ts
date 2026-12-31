// De qué va cada plan del catálogo, para no enseñar dieciocho seguidos.
//
// La tabla no guarda el tema, y no hace falta: los planes escritos por QFaith tienen siempre el
// mismo identificador, que sale de su número y del idioma (`supabase/planes/cargar-planes.sql`).
// Uno que aquí no se conozca, de una iglesia o más nuevo que esta versión, se enseña al final.
import type { Plan } from './plan';

const LOS_DE_LA_CASA = /^91a00000-0000-4000-8000-(\d{12})$/;

/** El número con el que se escribió, el mismo en los dos idiomas. `null` si es de otro sitio. */
export function numeroDePlan(id: string): number | null {
  const cola = LOS_DE_LA_CASA.exec(id)?.[1];
  return cola === undefined ? null : Math.floor(Number(cola) / 10_000);
}

/** Los temas, y sus planes en el orden en que conviene verlos. El primero, para quien empieza. */
export const PLANES_DE_CADA_TEMA = {
  /** Para empezar a leer la Biblia, Marcos, los Salmos y los Proverbios. */
  empezar: [12, 13, 14, 15],
  /** Ansiedad, esperanza, fe con preguntas, perdonar, decidir. */
  momentos: [1, 11, 10, 2, 9],
  /** Matrimonio, familia, juventud. */
  familia: [3, 4, 8],
  /** Servir a quienes diriges, liderazgo, servicio, evangelismo. */
  servir: [18, 7, 5, 6],
  /** Navidad y Pascua. */
  fechas: [17, 16],
} as const satisfies Readonly<Record<string, readonly number[]>>;

export type TemaDePlan = keyof typeof PLANES_DE_CADA_TEMA | 'otros';

export interface PlanesDeUnTema {
  readonly tema: TemaDePlan;
  readonly planes: readonly Plan[];
}

/** Los que se pueden empezar, por temas. De un tema sin planes no se dice nada. */
export function planesPorTema(planes: readonly Plan[]): readonly PlanesDeUnTema[] {
  const deLaCasa = new Map(planes.map((plan) => [numeroDePlan(plan.id), plan]));
  const conocidos = new Set<Plan>();
  const temas = (Object.keys(PLANES_DE_CADA_TEMA) as (keyof typeof PLANES_DE_CADA_TEMA)[]).map(
    (tema): PlanesDeUnTema => ({
      tema,
      planes: PLANES_DE_CADA_TEMA[tema].flatMap((numero) => {
        const plan = deLaCasa.get(numero);
        if (plan === undefined) return [];
        conocidos.add(plan);
        return [plan];
      }),
    }),
  );
  return [
    ...temas,
    { tema: 'otros' as const, planes: planes.filter((plan) => !conocidos.has(plan)) },
  ].filter(({ planes: suyos }) => suyos.length > 0);
}
