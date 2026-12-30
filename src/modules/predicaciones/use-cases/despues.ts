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
import { yaSeDio } from './gestionPredicaciones';
import { noVale } from './noVale';

/** Con el que acaba, y sin los más viejos si no caben. */
export const conEnsayo = (ensayos: readonly Ensayo[], nuevo: Ensayo): readonly Ensayo[] =>
  [...ensayos.filter(({ fecha }) => fecha !== nuevo.fecha), nuevo]
    .sort((uno, otro) => (uno.fecha < otro.fecha ? -1 : 1))
    .slice(-MAXIMO_DE_ENSAYOS);

/** Añade una vez que se dio, o corrige la que ya estaba apuntada. */
export function conVez(veces: readonly Vez[], vez: Vez): readonly Vez[] {
  if (Math.max(vez.comoFue.length, vez.cambiaria.length) > LARGO_DE_COMO_FUE) {
    noVale('comoFueLargo');
  }
  const otras = veces.filter(({ id }) => id !== vez.id);
  return [...otras, vez]
    .sort((una, otra) => (una.fecha < otra.fecha ? -1 : una.fecha > otra.fecha ? 1 : 0))
    .slice(-MAXIMO_DE_VECES);
}

/**
 * Lo que ya se sabe de la vez que se acaba de dar, para no preguntarlo.
 *
 * El día y el lugar son los que tuviera puestos si es que ya tocaba; si no, hoy. Los minutos,
 * los del púlpito si se usó.
 */
export function vezPorContar(
  predicacion: Pick<Predicacion, 'fecha' | 'hora' | 'lugar'>,
  ahora: Date,
  segundos: number | null = null,
): Vez {
  const { fecha, lugar } = predicacion;
  return {
    id: generarUuid(),
    fecha: fecha !== null && yaSeDio(predicacion, ahora) ? fecha : diaDe(ahora.toISOString()),
    lugar,
    minutos: segundos === null || segundos <= 0 ? null : enMinutos(segundos),
    comoFue: '',
    cambiaria: '',
  };
}

/** ¿Se puede preguntar cómo fue? Ya pasó, y de ese día todavía no se ha contado nada. */
export const seQuedoSinContar = (
  { fecha, hora, veces }: Pick<Predicacion, 'fecha' | 'hora' | 'veces'>,
  ahora: Date,
): boolean =>
  fecha !== null && yaSeDio({ fecha, hora }, ahora) && !veces.some((una) => una.fecha === fecha);
