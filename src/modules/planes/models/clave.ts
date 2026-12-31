// Qué se abre al llegar a Planes desde fuera, escrito en una clave: la de un aviso, una meta,
// lo encontrado al buscar o lo que se dejó a medias.
//
//   · `nuevo`: crear un plan a medida.
//   · `<inscripción>`: ese plan por dentro.
//   · `<inscripción>:12`: su lectura 12 (`claveDeDia`).
//   · `ajustar:<inscripción>`: cambiar ese plan. Es como se guarda si se deja a medias.
//   · `casa:19`: la ficha de un plan de la casa, para verlo antes de empezarlo.
//   · `grupo:…`: algo de la lectura en grupo. Qué es lo que sigue lo sabe su contenedor.
import { CLAVE_NUEVO } from '@modules/borradores/models/borrador';

import { diaDeClave } from './plan';

const DEL_GRUPO = 'grupo:';
const DE_AJUSTAR = 'ajustar:';
const DE_LA_CASA = 'casa:';

/** La ficha de un plan de la casa, en el idioma que tenga la aplicación. */
export const claveDeLaFicha = (numero: number): string => DE_LA_CASA + String(numero);

/** Sin nada, la puerta de «Leer en grupo». */
export const claveDelGrupo = (destino = ''): string => DEL_GRUPO + destino;

/** La del formulario de ajustar un plan, y de qué inscripción es. */
export const claveDeAjustes = (inscripcionId: string): string => DE_AJUSTAR + inscripcionId;
export const inscripcionDeAjustes = (clave: string): string => clave.slice(DE_AJUSTAR.length);

export type LoPedido =
  | { readonly que: 'crear' }
  | { readonly que: 'plan'; readonly inscripcionId: string }
  | { readonly que: 'ajustar'; readonly inscripcionId: string }
  | { readonly que: 'dia'; readonly inscripcionId: string; readonly numero: number }
  | { readonly que: 'grupo'; readonly destino: string }
  | { readonly que: 'ficha'; readonly numero: number };

export function leerClave(clave: string): LoPedido {
  if (clave === CLAVE_NUEVO) return { que: 'crear' };
  if (clave.startsWith(DEL_GRUPO)) return { que: 'grupo', destino: clave.slice(DEL_GRUPO.length) };
  if (clave.startsWith(DE_LA_CASA)) {
    return { que: 'ficha', numero: Number(clave.slice(DE_LA_CASA.length)) };
  }
  if (clave.startsWith(DE_AJUSTAR)) {
    return { que: 'ajustar', inscripcionId: inscripcionDeAjustes(clave) };
  }
  return clave.includes(':')
    ? { que: 'dia', ...diaDeClave(clave) }
    : { que: 'plan', inscripcionId: clave };
}
