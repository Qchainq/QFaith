// En qué se va el tiempo: cuántas horas de cada parte de la vida.
//
// Se cuenta y se enseña. **No se juzga:** ni «poco tiempo con tu familia», ni una meta que
// cumplir, ni comparaciones con la semana de antes. Lo que haga falta cambiar lo sabe quien lo
// mira (invariante 12).
import { AMBITOS, type Ambito } from '@shared/services/contenido/agenda';

import { ambitoDe } from '../../models/renglon';
import { loOcupado, type Dias } from './ocupado';
import { juntarRatos, loQueDura, type Rato } from './ratos';

export interface RepartoDeHoras {
  readonly minutos: Readonly<Record<Ambito, number>>;
  /** Lo que no se ha dicho de qué es. */
  readonly sinDecir: number;
}

/** Lo que coincide a la misma hora y es de lo mismo cuenta una vez. */
export function repartoDeHoras(dias: Dias, cuales: readonly string[]): RepartoDeHoras {
  const minutos: Record<Ambito, number> = { ministerio: 0, familia: 0, personal: 0, trabajo: 0 };
  let sinDecir = 0;
  const suma = (ratos: readonly Rato[]): number =>
    juntarRatos(ratos).reduce((total, uno) => total + loQueDura(uno), 0);
  for (const dia of cuales) {
    const ocupado = loOcupado(dias, dia);
    for (const ambito of AMBITOS) {
      minutos[ambito] += suma(ocupado.filter(({ renglon }) => ambitoDe(renglon) === ambito));
    }
    sinDecir += suma(ocupado.filter(({ renglon }) => ambitoDe(renglon) === null));
  }
  return { minutos, sinDecir };
}

/** Las citas y las tareas que no dicen de qué son, para poder decirlo. */
export const cuantasSinDecir = (dias: Dias, cuales: readonly string[]): number =>
  new Set(
    cuales
      .flatMap((dia) => dias.get(dia) ?? [])
      .filter((uno) => (uno.de === 'cita' || uno.de === 'tarea') && ambitoDe(uno) === null)
      .map(({ id }) => id),
  ).size;
