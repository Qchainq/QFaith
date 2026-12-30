// El turno de todo lo que mira o cambia con qué se abre la cuenta.
//
// Comprobar la cuenta con el servidor, cambiar la contraseña y cambiar el correo leen lo que
// queda por subir, hablan con el servidor y lo vuelven a escribir. Cruzados, la comprobación
// que se hace al abrir veía a medias un cambio de contraseña, lo daba por resuelto y borraba
// la única copia del sobre nuevo: el servidor se quedaba con el de la contraseña de antes, y
// un teléfono nuevo no se abría con la que la persona cree que es la suya.
//
// **Salir no pide turno.** Tiene que poder hacerse siempre, y quien esté en el suyo ya mira
// si la cuenta sigue siendo la misma antes de escribir.
import { crearTurno } from '@shared/services/concurrencia/turno';

/** Lo que llega a insistir el SDK sin red. Pasado esto, quien iba delante no va a volver. */
const ESPERA_MAXIMA_MS = 30_000;

export const enTurnoDeCuenta = crearTurno({ esperaMaximaMs: ESPERA_MAXIMA_MS });
