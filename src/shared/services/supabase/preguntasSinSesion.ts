// Lo que un teléfono puede preguntar cuando ya no tiene sesión.
//
// Las dos preguntas son «¿por qué no puedo entrar?», y la respuesta decide qué se
// borra de aquí. Lo que da derecho a ella es un identificador aleatorio que solo
// ha visto quien pregunta: el de su solicitud de eliminación (migración 0021) o el
// de su dispositivo (0024).
import { configuracion } from '@shared/constants/configuracion';

import { crearClienteRest, type OpcionesRest } from './rest';

type Opciones = Omit<OpcionesRest, 'proveerToken'>;

async function preguntar(
  funcion: string,
  cuerpo: Readonly<Record<string, readonly string[]>>,
  opciones: Opciones,
): Promise<readonly string[]> {
  const claveAnonima = opciones.claveAnonima ?? configuracion.supabase.claveAnonima;
  const rest = crearClienteRest({ ...opciones, proveerToken: async () => claveAnonima });
  const respuesta = await rest.peticion<string>({
    metodo: 'POST',
    ruta: `/rpc/${funcion}`,
    cuerpo,
  });
  if (respuesta.estado >= 400) throw rest.comoError(respuesta, `preguntar:${funcion}`);
  return respuesta.filas;
}

/** De estas solicitudes de eliminación, cuáles se han ejecutado ya. */
export const eliminacionesCompletadas = (
  solicitudes: readonly string[],
  opciones: Opciones = {},
): Promise<readonly string[]> =>
  preguntar('fn_eliminaciones_completadas', { p_solicitudes: solicitudes }, opciones);

/** ¿Le han retirado el acceso a este dispositivo desde otro? */
export const dispositivoRetirado = async (
  dispositivoId: string,
  opciones: Opciones = {},
): Promise<boolean> =>
  (
    await preguntar('fn_dispositivos_retirados', { p_dispositivos: [dispositivoId] }, opciones)
  ).includes(dispositivoId);
