// Pregunta al servidor si una eliminación de cuenta se ha ejecutado.
//
// Va **sin sesión**, porque la cuenta ya no existe y no hay forma de tenerla.
// Lo que da derecho a la respuesta es el identificador de la solicitud, que
// solo ha visto su dueño (migración 0021).
import { configuracion } from '@shared/constants/configuracion';

import { crearClienteRest, type OpcionesRest } from './rest';

export async function eliminacionesCompletadas(
  solicitudes: readonly string[],
  opciones: Omit<OpcionesRest, 'proveerToken'> = {},
): Promise<readonly string[]> {
  const claveAnonima = opciones.claveAnonima ?? configuracion.supabase.claveAnonima;
  const rest = crearClienteRest({ ...opciones, proveerToken: async () => claveAnonima });
  const respuesta = await rest.peticion<string>({
    metodo: 'POST',
    ruta: '/rpc/fn_eliminaciones_completadas',
    cuerpo: { p_solicitudes: solicitudes },
  });
  if (respuesta.estado >= 400) {
    throw rest.comoError(respuesta, 'leer:completed_account_deletions');
  }
  return respuesta.filas;
}
