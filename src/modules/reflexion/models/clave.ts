// Con qué clave se guarda a medias una reflexión, y a cuál lleva una clave.
//
// Inicio solo sabe de lo que quedó a medias su tipo y su clave. Con ella se vuelve a la
// pantalla en la que se escribía, y no al diario, que no entiende estas preguntas.
import {
  claveDeReferencia,
  esquemaReferencia,
  type Referencia,
} from '@shared/services/contenido/referencia';
import type { DeQueEsLaReflexion } from '@shared/services/contenido/reflexionGuardada';

/** Sobre qué se reflexiona: un pasaje, o los días que se dejan atrás. */
export type QueReflexion = DeQueEsLaReflexion;

const PREFIJO = 'reflexion:';
const DE_LA_SEMANA = `${PREFIJO}semana`;

export const claveDeReflexion = (que: QueReflexion): string =>
  que.de === 'semana' ? DE_LA_SEMANA : `${PREFIJO}${claveDeReferencia(que.pasaje)}`;

/** Un versículo que no se dice se escribe vacío. */
const numero = (escrito: string | undefined): number | null =>
  escrito === undefined || escrito === '' ? null : Number(escrito);

/** `null` si no es de una reflexión, o si no se entiende de cuál. */
export function leerClaveDeReflexion(clave: string): QueReflexion | null {
  if (clave === DE_LA_SEMANA) return { de: 'semana' };
  if (!clave.startsWith(PREFIJO)) return null;
  const [libro, capitulo, inicio, fin] = clave.slice(PREFIJO.length).split(':');
  const leida = esquemaReferencia.safeParse({
    libro,
    capitulo: numero(capitulo),
    versiculoInicio: numero(inicio),
    versiculoFin: numero(fin),
  });
  if (!leida.success) return null;
  const pasaje: Referencia = leida.data;
  // La que no se escribiría igual tiene algo de más: no es de aquí.
  return claveDeReferencia(pasaje) === clave.slice(PREFIJO.length)
    ? { de: 'pasaje', pasaje }
    : null;
}
