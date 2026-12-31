// Decir de qué es lo que no lo dice, varias cosas seguidas y de un toque cada una.
import type { Ambito } from '@shared/services/contenido/agenda';

import type { Apunte } from '../../models/apunte';
import { ambitoDe } from '../../models/renglon';
import type { RepositorioAgenda } from '../../repositories/repositorioAgenda';
import { crearRaizDe } from '../encuentros';
import { guardarApunte } from '../gestionAgenda';

/** Una cosa por la que se pregunta una vez, aunque esté apuntada en varias. */
export interface PorDecir {
  readonly apunte: Apunte;
  readonly ids: readonly string[];
}

const noLoDice = ({ clase, ambito, bloque }: Apunte): boolean =>
  ambito === null && ambitoDe({ de: clase, ...(bloque === null ? {} : { bloque }) }) === null;

/**
 * De esas, por las que hay que preguntar. Cambiar una vez de la reunión de los martes guarda otra
 * cita aparte, pero es la misma reunión: se pregunta una vez, y vale para todas.
 */
export function porDecir(
  apuntes: readonly Apunte[],
  cuales: readonly string[],
): readonly PorDecir[] {
  if (cuales.length === 0) return [];
  const raizDe = crearRaizDe(apuntes);
  const lasDe = new Map<string, Apunte[]>();
  for (const apunte of apuntes.filter(noLoDice)) {
    const raiz = raizDe(apunte.id);
    lasDe.set(raiz, [...(lasDe.get(raiz) ?? []), apunte]);
  }
  const porId = new Map(apuntes.map((apunte) => [apunte.id, apunte]));
  return [...new Set(cuales.map(raizDe))].flatMap((raiz) => {
    const suyas = lasDe.get(raiz) ?? [];
    const visto = cuales.find((id) => raizDe(id) === raiz);
    const apunte = visto === undefined ? undefined : porId.get(visto);
    return apunte === undefined || suyas.length === 0
      ? []
      : [{ apunte, ids: suyas.map(({ id }) => id) }];
  });
}

/** Lo que se haya borrado mientras se elegía no vuelve. */
export async function decirDeQueEs(
  repositorio: RepositorioAgenda,
  { ids, ambito }: { readonly ids: readonly string[]; readonly ambito: Ambito },
): Promise<void> {
  for (const id of ids) {
    const apunte = await repositorio.obtener(id);
    if (apunte !== null) await guardarApunte(repositorio, { ...apunte, ambito });
  }
}
