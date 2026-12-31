// Lo que hay detrás de cada barra: qué tiene hora esa semana de cada parte de la vida.
import type { Ambito } from '@shared/services/contenido/agenda';

import { ambitoDe, claveDe, type Renglon } from '../../models/renglon';
import { loOcupado, type Dias } from '../organizar/ocupado';

/** `null` es lo que no se ha dicho. */
export type Parte = Ambito | null;

/** En el orden en que pasa. Lo que sigue de madrugada sale una vez, en el día en que empieza. */
export function loQueHayDetras(
  dias: Dias,
  cuales: readonly string[],
): ReadonlyMap<Parte, readonly Renglon[]> {
  const deCadaParte = new Map<Parte, Renglon[]>();
  const vistos = new Set<string>();
  for (const dia of cuales) {
    for (const { renglon } of loOcupado(dias, dia)) {
      const clave = claveDe(renglon);
      if (vistos.has(clave)) continue;
      vistos.add(clave);
      const parte = ambitoDe(renglon);
      deCadaParte.set(parte, [...(deCadaParte.get(parte) ?? []), renglon]);
    }
  }
  return deCadaParte;
}
