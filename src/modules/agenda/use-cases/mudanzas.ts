// Qué días ha ido dejando libres una cita al moverse, y de qué serie se quedó con las que venían.
//
// Lo que se habla de una vez se guarda con el día que tenía. Otro teléfono que aún no sabe que se
// movió, o algo que se dejó a medias, la sigue nombrando por donde estaba. Lo busca
// `crearDondeEsta`; aquí está lo que se anota.
import { moverDia } from '@shared/i18n/calendario';

import {
  mudanzasDe,
  MUDANZAS_QUE_SE_RECUERDAN,
  seRepite,
  serieDe,
  type Apunte,
  type ContenidoApunte,
  type Mudanza,
} from '../models/apunte';
import { caeEn } from '../models/repeticion';

/** Desde qué vez se cambia una serie, y a qué día se ha llevado esa. */
export interface VezCambiada {
  readonly dia: string;
  readonly elegido: string;
}

type Cuando = Pick<ContenidoApunte, 'fecha' | 'repeticion' | 'saltadas'>;

/**
 * De dónde vienen las veces de lo nuevo, con la que ahora se mueve. Sin `id`, lo nuevo es otra
 * cita, y de las mudanzas de antes solo le tocan las de esa vez.
 *
 * Lo que la serie de antes llevaba de otra pasa también, desde esa vez: aquella ha podido irse a
 * la papelera, y nadie más sabría de cuál salió.
 *
 * Cuando no queda ninguna se dice con `null`, también en la que deja de repetirse: así se sabe
 * que lo de sus otros días no es de esta.
 */
export function deDondeViene(
  antes: Apunte,
  id: string | undefined,
  nueva: Cuando,
  vez: VezCambiada | null,
): Pick<ContenidoApunte, 'vieneDe'> {
  const serie = serieDe(nueva);
  // De lo que deja de repetirse no queda más que esa vez.
  const siSigue = (siguen = false): true | undefined =>
    siguen && nueva.repeticion !== null ? true : undefined;

  const enLoNuevo = (una: Mudanza): readonly Mudanza[] => {
    const siguen = siSigue(una.siguen);
    if (vez !== null && una.a === vez.dia) return [{ ...una, a: vez.elegido, siguen }];
    if (vez !== null && una.siguen && una.dia < vez.dia) {
      return [{ de: una.de, dia: vez.dia, a: vez.elegido, siguen }];
    }
    if (vez !== null && siguen && una.a < una.dia) {
      // La primera que se llevó de aquella la adelantó, y no es de esta. Las de después, sí.
      const desde = moverDia(una.dia, 1);
      return [{ ...una, dia: desde, a: desde }];
    }
    const sigueAhi = id !== undefined && una.a !== vez?.elegido && caeEn(serie, una.a);
    return siguen || sigueAhi ? [{ ...una, siguen }] : [];
  };
  const todas = mudanzasDe(antes).flatMap(enLoNuevo);

  if (vez !== null) {
    const { dia, elegido } = vez;
    const siguen = siSigue(seRepite(antes));
    todas.push({ de: antes.id, dia, a: elegido, siguen: id === undefined ? siguen : undefined });
    // Retrasada hasta otra de sus veces, ese día es de las dos. Adelantada, la otra es de antes.
    if (siguen && dia < elegido && caeEn(serieDe(antes), elegido)) {
      const deQuien = todas.filter((una) => una.siguen || una.de === antes.id);
      todas.push(...deQuien.map(({ de }) => ({ de, dia: elegido, a: elegido })));
    }
  }
  // El día que la cita sigue teniendo no lo ha dejado libre: es de otra de sus veces, o ha vuelto
  // a él. Anotado, lo de ese día se iría con esta en cuanto dejara de tenerlo.
  const libres = todas.filter(({ de, dia }) => de !== id || !caeEn(serie, dia));
  if (libres.length > 0) return { vieneDe: libres.slice(-MUDANZAS_QUE_SE_RECUERDAN) };
  const dejaDeRepetirse = seRepite(antes) && nueva.repeticion === null;
  return antes.vieneDe !== undefined || dejaDeRepetirse ? { vieneDe: null } : {};
}

type DondeEstuvo = Parameters<typeof mudanzasDe>[0];

/**
 * Los días de una cita suelta y además los de otra versión de ella: lo que se habló ha podido
 * guardarse con cualquiera. `null` si no hay ninguno que añadir.
 */
export function conLosDiasDeOtra(queda: DondeEstuvo, otra: DondeEstuvo): Mudanza[] | null {
  const a = queda.fecha;
  if (seRepite(queda) || seRepite(otra) || a === null || otra.fecha === null) return null;
  const suyas = mudanzasDe(queda);
  const nuevas = [...mudanzasDe(otra), { de: otra.id, dia: otra.fecha }].filter(
    ({ de, dia }) =>
      !(de === queda.id && dia === a) && !suyas.some((una) => una.de === de && una.dia === dia),
  );
  if (nuevas.length === 0) return null;
  return [...nuevas.map(({ de, dia }) => ({ de, dia, a })), ...suyas].slice(
    -MUDANZAS_QUE_SE_RECUERDAN,
  );
}
