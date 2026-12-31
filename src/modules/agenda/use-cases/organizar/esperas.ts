// Las tareas que no se pueden empezar hasta que otra acabe.
//
// **Espera, no prohíbe.** Se dice a qué espera y se pone aparte, pero quien quiera marcarla la
// marca: la vida no siempre va en orden.
//
// Solo se espera a lo que se hace una vez: de lo de cada semana no se sabría a cuál.
import { seRepite, type Apunte } from '../../models/apunte';

type Tarea = Pick<
  Apunte,
  'id' | 'clase' | 'titulo' | 'repeticion' | 'completadaEn' | 'esperaA' | 'encargadaA'
>;

/** A qué espera todavía. Vacío si ya se puede empezar. */
export type LoQueEspera = (tarea: Pick<Tarea, 'esperaA'>) => readonly Tarea[];

const sePuedeEsperar = (una: Tarea): boolean => una.clase === 'tarea' && !seRepite(una);

/** De lo que ya no está, o ya se hizo, no se espera nada. */
export function crearLoQueEspera(apuntes: readonly Tarea[]): LoQueEspera {
  // Casi nadie las usa: sin ninguna, no se prepara nada.
  if (apuntes.every(({ esperaA }) => esperaA.length === 0)) return () => [];
  const porHacer = new Map(
    apuntes
      .filter((una) => sePuedeEsperar(una) && una.completadaEn === null)
      .map((una) => [una.id, una]),
  );
  return ({ esperaA }) =>
    esperaA.flatMap((id) => {
      const una = porHacer.get(id);
      return una === undefined ? [] : [una];
    });
}

/**
 * A cuáles puede esperar una tarea: a las que no la estén esperando a ella, ni directamente ni
 * por medio de otras. Si no, ninguna de las dos empezaría nunca.
 */
export function aCualesPuedeEsperar<T extends Tarea>(
  id: string | undefined,
  apuntes: readonly T[],
): readonly T[] {
  const tareas = apuntes.filter((una) => sePuedeEsperar(una) && una.completadaEn === null);
  if (id === undefined) return tareas;
  const laEsperan = new Set([id]);
  // Se da otra vuelta mientras aparezca alguna: son pocas, y así no importa el orden.
  for (let antes = 0; antes !== laEsperan.size;) {
    antes = laEsperan.size;
    for (const una of apuntes) {
      if (una.esperaA.some((otra) => laEsperan.has(otra))) laEsperan.add(una.id);
    }
  }
  return tareas.filter((una) => !laEsperan.has(una.id));
}

/** Las que se pueden empezar ahora que esa está hecha, y antes no. */
export function lasQueYaPueden(hecha: string, apuntes: readonly Tarea[]): readonly Tarea[] {
  const loQueEspera = crearLoQueEspera(
    apuntes.map((una) => (una.id === hecha ? { ...una, completadaEn: 'ya' } : una)),
  );
  return apuntes.filter(
    (una) =>
      una.clase === 'tarea' &&
      una.completadaEn === null &&
      una.esperaA.includes(hecha) &&
      loQueEspera(una).length === 0,
  );
}
