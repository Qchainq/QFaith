// Lo que queda después de darla, o de ensayarla.
import { diaDe } from '@shared/i18n/fechas';
import {
  LARGO_DE_COMO_FUE,
  MAXIMO_DE_ENSAYOS,
  MAXIMO_DE_VECES,
  type Ensayo,
  type Vez,
} from '@shared/services/contenido/predicacion';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';

import type { Predicacion } from '../models/predicacion';
import { enMinutos } from './duracion';
import { pasoSinApuntar, yaPaso, yaSeDio } from './gestionPredicaciones';
import { noVale } from './noVale';

/** Con el que acaba, y sin los más viejos si no caben. */
export const conEnsayo = (ensayos: readonly Ensayo[], nuevo: Ensayo): readonly Ensayo[] =>
  [...ensayos.filter(({ fecha }) => fecha !== nuevo.fecha), nuevo]
    .sort((uno, otro) => (uno.fecha < otro.fecha ? -1 : 1))
    .slice(-MAXIMO_DE_ENSAYOS);

/** Pone una vez que se dio, o cambia la que ya estaba, a mitad de escribirla. */
export const ponerVez = (veces: readonly Vez[], vez: Vez): readonly Vez[] =>
  [...veces.filter(({ id }) => id !== vez.id), vez]
    .sort((una, otra) => (una.fecha < otra.fecha ? -1 : una.fecha > otra.fecha ? 1 : 0))
    .slice(-MAXIMO_DE_VECES);

/** Añade una vez que se dio, o corrige la que ya estaba apuntada. */
export function conVez(veces: readonly Vez[], vez: Vez): readonly Vez[] {
  if (Math.max(vez.comoFue.length, vez.cambiaria.length) > LARGO_DE_COMO_FUE) {
    noVale('comoFueLargo');
  }
  return ponerVez(veces, vez);
}

/**
 * Lo que ya se sabe de la vez que se acaba de dar, para no preguntarlo.
 *
 * El día es el que tuviera puesto si es que ya pasó; si no, hoy. Los minutos, los del púlpito
 * si se usó.
 */
export function vezPorContar(
  predicacion: Pick<Predicacion, 'fecha' | 'hora' | 'lugar'>,
  ahora: Date,
  segundos: number | null = null,
): Vez {
  const { fecha, lugar } = predicacion;
  return {
    id: generarUuid(),
    fecha: fecha !== null && yaPaso(predicacion, ahora) ? fecha : diaDe(ahora.toISOString()),
    lugar,
    minutos: segundos === null || segundos <= 0 ? null : enMinutos(segundos),
    comoFue: '',
    cambiaria: '',
  };
}

/**
 * La última vez que se dio, mientras se prepara para otra. `null` si de aquella no se apuntó
 * nada que sirva para hacerla mejor, o si lo que toca ahora es contar cómo fue.
 */
export function laUltimaVez(
  predicacion: Pick<Predicacion, 'fecha' | 'hora' | 'veces'>,
  ahora: Date,
): Vez | null {
  const ultima = predicacion.veces.at(-1);
  if (ultima === undefined || yaSeDio(predicacion, ahora)) return null;
  return ultima.minutos === null && ultima.cambiaria.trim() === '' ? null : ultima;
}

/** ¿Se puede preguntar cómo fue? Ya pasó, y desde ese día no se ha contado nada. */
export const seQuedoSinContar = pasoSinApuntar;
