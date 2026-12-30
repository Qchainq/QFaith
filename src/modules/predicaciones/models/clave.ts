// Cómo se nombra desde fuera algo de una predicación.
//
// El identificador solo señala la predicación. Con la parada delante señala lo que se quedó
// sin guardar en ella, que es lo que Inicio ofrece terminar.
import { CLAVE_INTERNA } from '@modules/borradores/models/borrador';

import { PARTES_DEL_TALLER, type ParteDelTaller } from './predicacion';

const DEL_TALLER = 'taller:';

export const claveDeParte = (id: string, parte: ParteDelTaller): string =>
  `${DEL_TALLER}${parte}:${id}`;

/** De qué predicación y de qué parada es, o `null` si lo que se nombra es otra cosa. */
export function leerClaveDeParte(
  clave: string,
): { readonly id: string; readonly parte: ParteDelTaller } | null {
  if (!clave.startsWith(DEL_TALLER)) return null;
  const [parte = '', ...id] = clave.slice(DEL_TALLER.length).split(':');
  return parte in PARTES_DEL_TALLER ? { id: id.join(':'), parte: parte as ParteDelTaller } : null;
}

const ILUSTRACION = 'ilustracion:';

/** Una historia suelta: está con las predicaciones, y se abre en otra pantalla. */
export const claveDeIlustracion = (id: string): string => `${ILUSTRACION}${id}`;

/** El identificador de la ilustración, o `null` si lo que se nombra es otra cosa. */
export const leerClaveDeIlustracion = (clave: string): string | null =>
  clave.startsWith(ILUSTRACION) ? clave.slice(ILUSTRACION.length) : null;

const EN_EL_PULPITO = 'pulpito:';

/** Una que se estaba dando: se abre donde se iba, y no en su camino. */
export const claveDelPulpito = (id: string): string => `${EN_EL_PULPITO}${id}`;

export const leerClaveDelPulpito = (clave: string): string | null =>
  clave.startsWith(EN_EL_PULPITO) ? clave.slice(EN_EL_PULPITO.length) : null;

const DE_UN_PASO = '#paso:';

/** Un paso de los que están en la agenda: lleva dentro de qué predicación es. */
export const claveDePaso = (predicacionId: string, pasoId: string): string =>
  `${predicacionId}${DE_UN_PASO}${pasoId}`;

export function leerClaveDePaso(
  clave: string,
): { readonly predicacionId: string; readonly pasoId: string } | null {
  const donde = clave.indexOf(DE_UN_PASO);
  return donde === -1
    ? null
    : {
        predicacionId: clave.slice(0, donde),
        pasoId: clave.slice(donde + DE_UN_PASO.length),
      };
}

/** Dónde se recuerda el cronómetro que está en marcha. Solo puede haber uno. */
export const CLAVE_DEL_CRONOMETRO = `${CLAVE_INTERNA}cronometro`;

/** Y si el atril se quiere claro u oscuro en este teléfono. */
export const CLAVE_DEL_ATRIL = `${CLAVE_INTERNA}atril`;
