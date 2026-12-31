// Comprobar lo que se ha escrito en un formulario de la iglesia, antes de mandarlo.
//
// El servidor vuelve a mirarlo todo menos una cosa: si lo escrito puede herir a alguien. Lo que
// pasa por aquí lo ve toda la iglesia, y se mira antes de que salga del teléfono.
import { ErrorApp } from '@shared/errores/erroresApp';
import { exigirQueNoHiera } from '@shared/services/contenido/loQueHiere';
import { igualar } from '@shared/services/contenido/palabras';

import { esquemaNombre } from '../models/iglesia';

export const noVale = (claveMensaje: string): ErrorApp =>
  new ErrorApp({
    codigo: 'IGLESIA_NO_VALE',
    categoria: 'validacion',
    claveMensaje,
    puedeReintentarse: false,
  });

/** Sin los espacios de alrededor. Vacío es que no se ha puesto. */
export const oNada = (escrito: string): string | null => {
  const limpio = escrito.trim();
  exigirQueNoHiera(limpio);
  return limpio === '' ? null : limpio;
};

export function exigirTexto(escrito: string, siFalta: string): string {
  const limpio = oNada(escrito);
  if (limpio === null) throw noVale(siFalta);
  return limpio;
}

/** «Iglesia Bíblica La Paz» → `iglesia-biblica-la-paz`. */
export const comoCodigo = (escrito: string): string =>
  igualar(escrito)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/**
 * El código que hay en lo que se ha escrito para buscar una iglesia.
 *
 * Quien lo oye el domingo escribe «Del Olivo», y quien recibe la invitación la pega entera: el
 * código va al final, detrás de los dos puntos.
 */
export function codigoDeLoEscrito(escrito: string): string {
  const limpio = escrito.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9-]*$/.test(limpio)
    ? limpio
    : comoCodigo(limpio.slice(limpio.lastIndexOf(':') + 1));
}

/** Con el que se ve a alguien en una iglesia. */
export function nombreValido(nombre: string): string {
  const validado = esquemaNombre.safeParse(nombre);
  if (validado.success) {
    exigirQueNoHiera(validado.data);
    return validado.data;
  }
  throw noVale(validado.error.issues[0]?.message ?? 'iglesia.errores.nombreVacio');
}

/** Quien la copia del navegador trae el `https`, y quien la escribe de memoria, no. */
export function direccionWeb(escrita: string, siNoVale: string): string | null {
  const limpia = oNada(escrita);
  if (limpia === null) return null;
  const entera = /^https?:\/\//i.test(limpia)
    ? limpia.replace(/^http:/i, 'https:')
    : `https://${limpia}`;
  // Con un punto y sin espacios. Lo demás lo mira el servidor.
  if (!/^https:\/\/[^\s/.]+(\.[^\s/.]+)+(\/\S*)?$/i.test(entera.replace(/[?#].*$/, ''))) {
    throw noVale(siNoVale);
  }
  return entera;
}
