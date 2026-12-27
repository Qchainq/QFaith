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
//      algo va mal, el asistente responde que no puede responder, y la
//      conversación queda coherente.
//
// El servicio de IA se recibe ya construido: aquí no se sabe qué proveedor
// hay detrás ni se puede llamar a ninguno directamente.
import { esErrorApp } from '@shared/errores/erroresApp';
import { hayCrisis } from '@shared/services/ia/deteccionCrisis';
import { MAXIMO_CARACTERES } from '@shared/services/ia/politicaDatos';
import type { ServicioIa } from '@shared/services/ia/servicioIa';
import type { MensajeIa, RespuestaAsistente } from '@shared/services/ia/tipos';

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
  readonly respuesta: Mensaje | null;
  /**
   * Lo que se contestó y no se pudo guardar. Se enseña igual: quien ha pedido
   * ayuda no puede quedarse sin ella porque el teléfono esté lleno.
   */
  readonly sinGuardar: RespuestaAsistente | null;
}

export interface ParametrosEnvio {
  readonly repositorio: RepositorioIa;
  readonly servicio: ServicioIa;
  /** `null` abre una conversación nueva con el título deducido del mensaje. */
  readonly conversacionId: string | null;
  readonly texto: string;
  /**
   * Respaldo cuando el servicio falla de forma inesperada.
   *
   * No es el mismo texto que «sin conexión»: eso ya lo resuelve el servicio.
   * Este es el último recurso para que la conversación nunca quede con una
   * pregunta sin respuesta. Tampoco es el del filtro: «prefiero no responder a
   * eso» culparía a la pregunta de un fallo nuestro.
   */
  readonly textoRespaldo: string;
  /**
   * Qué contestar cuando falta el permiso de envío.
   *
   * Tiene texto propio porque decir «prefiero no responder a eso» cuando lo
   * que falta es un permiso haría creer a la persona que su pregunta estaba
   * mal. No lo estaba.
   */
  readonly textoSinAutorizacion: string;
}

/**
 * Si no cabe en un envío.
 *
 * Quien pide ayuda nunca es demasiado largo: su respuesta no sale del teléfono.
 */
export const esDemasiadoLargo = (texto: string): boolean =>
  texto.trim().length > MAXIMO_CARACTERES && !hayCrisis(texto);

/** Pregunta al servicio. Si algo va mal, la respuesta es que no la hay. */
async function contestar(
  { servicio, textoRespaldo, textoSinAutorizacion }: ParametrosEnvio,
  mensajes: () => Promise<readonly MensajeIa[]>,
): Promise<RespuestaAsistente> {
  try {
    return await servicio.responder(await mensajes());
  } catch (causa) {
    const sinPermiso = esErrorApp(causa) && causa.codigo === 'IA_SIN_AUTORIZACION';
    return {
      texto: sinPermiso ? textoSinAutorizacion : textoRespaldo,
      origen: sinPermiso ? 'filtrada' : 'sinServicio',
      categoriaSeguridad: null,
    };
  }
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
    conversacionId =
      parametros.conversacionId ??
      (await repositorio.crearConversacion({ titulo: tituloDesde(limpio) })).id;

    // Primero el mensaje del usuario, siempre.
    pregunta = await repositorio.anotarMensaje({ conversacionId, rol: 'usuario', texto: limpio });
  } catch (causa) {
    // Lo que no se ha podido guardar tampoco se envía a nadie.
    if (!urgente) throw causa;
    return {
      conversacionId: parametros.conversacionId,
      pregunta: null,
      respuesta: null,
      sinGuardar: await contestar(parametros, soloEste),
    };
  }

  const contestacion = await contestar(
    parametros,
    urgente
      ? soloEste
      : async () =>
          (await repositorio.mensajesDe(conversacionId)).map(({ rol, texto }) => ({ rol, texto })),
  );

  try {
    const respuesta = await repositorio.anotarMensaje({
      conversacionId,
      rol: 'asistente',
      texto: contestacion.texto,
      categoriaSeguridad: contestacion.categoriaSeguridad,
    });
    return { conversacionId, pregunta, respuesta, sinGuardar: null };
  } catch {
    // La aplicación pudo bloquearse mientras se esperaba, y sin claves no se
    // guarda nada. La pregunta sí está: no hay que volver a escribirla.
    return { conversacionId, pregunta, respuesta: null, sinGuardar: contestacion };
  }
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
