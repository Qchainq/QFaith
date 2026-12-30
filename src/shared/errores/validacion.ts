// Qué se dice cuando lo escrito no vale.
//
// Los esquemas ponen su propia clave de i18n en cada límite. La que falte no puede acabar en
// la pantalla: lo que zod dice por su cuenta está en inglés y habla de tipos.
import type { ZodError } from 'zod';

const ES_UNA_CLAVE = /^\w+(?:\.\w+)+$/;

/** Clave de i18n de lo primero que no vale. */
export function claveDeValidacion(error: ZodError): string {
  const mensaje = error.issues[0]?.message ?? '';
  return ES_UNA_CLAVE.test(mensaje) ? mensaje : 'errores.validacion';
}
