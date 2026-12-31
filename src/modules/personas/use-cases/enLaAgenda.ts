// Los que se nombran en una cita, y a quién de Personas lleva cada nombre.
import type { LosAcompanamientos } from '@modules/acompanamiento/use-cases/reunir';

import type { Persona } from '../models/persona';
import type { QuienEs } from './quienEs';

export interface Nombrado {
  /** Como se escribió. */
  readonly nombre: string;
  /** Su ficha. `null` si no la tiene, o si no se sabe de cuál de varias es. */
  readonly id: string | null;
  /** Hay un proceso en marcha con quien es. */
  readonly camina: boolean;
}

/** A la misma persona, dicha de dos maneras, se va una sola vez. */
export function losNombrados(
  nombres: readonly string[],
  quienEs: QuienEs<Persona>,
  los: Pick<LosAcompanamientos, 'de'>,
): readonly Nombrado[] {
  const yaEstan = new Set<string>();
  return nombres.map((nombre) => {
    const [ella, otra] = quienEs(nombre);
    if (ella === undefined || otra !== undefined || yaEstan.has(ella.id)) {
      return { nombre, id: null, camina: false };
    }
    yaEstan.add(ella.id);
    return { nombre, id: ella.id, camina: los.de(ella.id).proceso !== null };
  });
}
