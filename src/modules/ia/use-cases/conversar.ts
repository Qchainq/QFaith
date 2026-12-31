// Conversar con el asistente.
//
// Este caso de uso decide **el orden en que se guardan las cosas**, y ese
// orden no es un detalle:
//
//   1. El mensaje del usuario se guarda **antes** de pedir nada al proveedor.
//      Si la red falla, si la aplicación se cierra o si el proveedor tarda,
//      lo que la persona escribió ya está en su dispositivo. Perder eso sería
//      perder justo lo que le costó escribir (invariante 4).
//   2. La respuesta se guarda después, con su categoría de seguridad si la
//      tiene.
//   3. **Nunca se lanza una excepción que borre el mensaje del usuario.** Si
//      algo va mal, la pregunta se queda sin contestar y se puede reintentar.
//      Que no haya respuesta no es una respuesta: guardado como si lo fuera,
//      se leía para siempre en la conversación y el modelo lo tomaba por suyo.
//
// El servicio de IA se recibe ya construido: aquí no se sabe qué proveedor
// hay detrás ni se puede llamar a ninguno directamente.
import { esErrorApp } from '@shared/errores/erroresApp';
import { hayCrisis } from '@shared/services/ia/deteccionCrisis';
import { MAXIMO_CARACTERES } from '@shared/services/ia/politicaDatos';
import type { ServicioIa } from '@shared/services/ia/servicioIa';
import type { MensajeIa, RespuestaAsistente, SinRespuesta } from '@shared/services/ia/tipos';

import { tituloDesde, type Conversacion, type Mensaje } from '../models/conversacion';
import type { RepositorioIa } from '../repositories/repositorioIa';

export async function listarConversaciones(
  repositorio: RepositorioIa,
): Promise<readonly Conversacion[]> {
  return repositorio.conversaciones();
}

export async function listarMensajes(
  repositorio: RepositorioIa,
  conversacionId: string,
): Promise<readonly Mensaje[]> {
  return repositorio.mensajesDe(conversacionId);
}

export interface ResultadoEnvio {
  /** La que hay que tener abierta. `null` si no se llegó a guardar nada. */
  readonly conversacionId: string | null;
  /** `null` si no se pudo guardar: lo escrito tiene que seguir en el campo. */
  readonly pregunta: Mensaje | null;
  /** `null` si no se pudo guardar, o si falta el permiso para pedirla. */
  readonly respuesta: Mensaje | null;
  /**
   * Lo que se contestó y no se pudo guardar. Se enseña igual: quien ha pedido
   * ayuda no puede quedarse sin ella porque el teléfono esté lleno.
   */
  readonly sinGuardar: RespuestaAsistente | null;
  /** Por qué no hubo respuesta. La pregunta sigue ahí, y se puede volver a pedir. */
  readonly sinRespuesta: SinRespuesta | null;
}

export interface ParametrosRespuesta {
  readonly repositorio: RepositorioIa;
  readonly servicio: ServicioIa;
}

/**
 * Si no cabe en un envío.
 *
 * Quien pide ayuda nunca es demasiado largo: su respuesta no sale del teléfono.
 */
export const esDemasiadoLargo = (texto: string): boolean =>
  texto.trim().length > MAXIMO_CARACTERES && !hayCrisis(texto);

/**
 * Pregunta al servicio.
 *
 * Devuelve la respuesta, o por qué no la hay. `null` si falta el permiso de envío: la
 * pregunta se queda sin contestar hasta que se dé, y entonces se contesta sin tener que
 * repetirla.
 */
async function contestar(
  servicio: ServicioIa,
  mensajes: () => Promise<readonly MensajeIa[]>,
): Promise<RespuestaAsistente | SinRespuesta | null> {
  try {
    const respuesta = await servicio.responder(await mensajes());
    return respuesta.origen === 'sinConexion' ||
      respuesta.origen === 'sinServicio' ||
      respuesta.origen === 'topeDiario'
      ? respuesta.origen
      : respuesta;
  } catch (causa) {
    if (esErrorApp(causa) && causa.codigo === 'IA_SIN_AUTORIZACION') return null;
    return 'sinServicio';
  }
}

export type Contestado = Pick<ResultadoEnvio, 'respuesta' | 'sinGuardar' | 'sinRespuesta'>;

/** Nada que contestar, o nada que se pueda. */
export const SIN_CONTESTAR: Contestado = { respuesta: null, sinGuardar: null, sinRespuesta: null };

/** Contesta a lo último de una conversación y lo guarda en ella. */
async function contestarEn(
  conversacionId: string,
  parametros: ParametrosRespuesta,
  mensajes: () => Promise<readonly MensajeIa[]>,
): Promise<Contestado> {
  const contestacion = await contestar(parametros.servicio, mensajes);
  if (contestacion === null) return SIN_CONTESTAR;
  if (typeof contestacion === 'string') return { ...SIN_CONTESTAR, sinRespuesta: contestacion };
  try {
    const respuesta = await parametros.repositorio.anotarMensaje({
      conversacionId,
      rol: 'asistente',
      texto: contestacion.texto,
      categoriaSeguridad: contestacion.categoriaSeguridad,
      cortada: contestacion.cortada === true,
    });
    return { ...SIN_CONTESTAR, respuesta };
  } catch {
    // La aplicación pudo bloquearse mientras se esperaba, y sin claves no se
    // guarda nada. La pregunta sí está: no hay que volver a escribirla.
    return { ...SIN_CONTESTAR, sinGuardar: contestacion };
  }
}

const deLaConversacion = (mensajes: readonly Mensaje[]): readonly MensajeIa[] =>
  mensajes.map(({ rol, texto, categoriaSeguridad }) => ({ rol, texto, categoriaSeguridad }));

/**
 * Contesta a lo que se quedó sin respuesta: se preguntó antes de dar el permiso de envío,
 * o no se pudo contestar en su momento.
 *
 * Si lo último ya es una respuesta no hace nada. Nunca falla: sin poder leer la
 * conversación no se sabe si hay algo que contestar, y quien solo daba el permiso no
 * ha pedido más.
 */
export async function contestarLoPendiente(
  parametros: ParametrosRespuesta & { readonly conversacionId: string },
): Promise<Contestado> {
  const { repositorio, conversacionId } = parametros;
  const mensajes = await repositorio.mensajesDe(conversacionId).catch(() => []);
  return mensajes.at(-1)?.rol === 'usuario'
    ? contestarEn(conversacionId, parametros, async () => deLaConversacion(mensajes))
    : SIN_CONTESTAR;
}

export interface ParametrosEnvio extends ParametrosRespuesta {
  /** `null` abre una conversación nueva con el título deducido del mensaje. */
  readonly conversacionId: string | null;
  readonly texto: string;
  /**
   * En cuanto la pregunta está guardada, sin esperar a la respuesta. Quien se marcha
   * mientras se contesta no puede encontrársela otra vez en el campo, como sin enviar.
   */
  readonly alGuardarla?: (pregunta: Mensaje) => void;
}

/**
 * Envía un mensaje y deja la conversación completa en local.
 *
 * Devuelve los dos mensajes ya guardados, no los textos: la pantalla pinta lo
 * que está en el dispositivo, nunca un eco de lo que se escribió. La excepción
 * es `sinGuardar`.
 *
 * Solo falla si la pregunta no se pudo guardar y no era urgente.
 */
export async function enviarMensaje(parametros: ParametrosEnvio): Promise<ResultadoEnvio> {
  const { repositorio } = parametros;

  const limpio = parametros.texto.trim();
  if (limpio.length === 0) throw new Error('No se envía un mensaje vacío');

  // Se mira antes de tocar el almacén: la respuesta a una crisis no puede
  // depender de que se pueda leer ni escribir nada.
  const urgente = hayCrisis(limpio);
  const soloEste = async (): Promise<readonly MensajeIa[]> => [{ rol: 'usuario', texto: limpio }];

  let conversacionId: string;
  let pregunta: Mensaje;
  try {
    // Se pudo borrar en otro teléfono con ella abierta aquí. Lo que se escribiera en ella no
    // estaría en ningún sitio: empieza otra.
    const abierta = parametros.conversacionId;
    conversacionId =
      abierta !== null && (await repositorio.sigue(abierta))
        ? abierta
        : (await repositorio.crearConversacion({ titulo: tituloDesde(limpio) })).id;

    // Primero el mensaje del usuario, siempre.
    pregunta = await repositorio.anotarMensaje({ conversacionId, rol: 'usuario', texto: limpio });
    parametros.alGuardarla?.(pregunta);
  } catch (causa) {
    // Lo que no se ha podido guardar tampoco se envía a nadie.
    if (!urgente) throw causa;
    const ayuda = await contestar(parametros.servicio, soloEste);
    return {
      ...SIN_CONTESTAR,
      conversacionId: parametros.conversacionId,
      pregunta: null,
      ...(typeof ayuda === 'string' ? { sinRespuesta: ayuda } : { sinGuardar: ayuda }),
    };
  }

  const contestado = await contestarEn(
    conversacionId,
    parametros,
    urgente ? soloEste : async () => deLaConversacion(await repositorio.mensajesDe(conversacionId)),
  );
  return { conversacionId, pregunta, ...contestado };
}

/**
 * Borra toda la memoria del asistente.
 *
 * El Documento 6 pide que esta opción «sea visible y funcione de verdad».
 * Aquí es una línea porque el repositorio ya se ocupa de retirar mensajes y
 * conversaciones; lo que no puede pasar nunca es que este caso de uso se
 * convierta en un borrado parcial.
 */
export async function borrarMemoria(
  repositorio: RepositorioIa,
): Promise<{ readonly borrados: number }> {
  return repositorio.borrarMemoria();
}
