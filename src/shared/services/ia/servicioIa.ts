// Servicio único de IA.
//
// Toda comunicación con un proveedor pasa por aquí (Documento 6). Ningún
// módulo, pantalla ni hook llama a un SDK de LLM, y cambiar de proveedor es
// cambiar la implementación de `ProveedorIa` sin tocar nada más.
//
// El orden de las comprobaciones es lo importante de este archivo:
//
//   1. **Crisis primero, y en local.** Si el mensaje trae señales de riesgo,
//      se responde aquí mismo y **no se llama al proveedor**. La respuesta es
//      siempre la misma, funciona sin conexión y el mensaje no sale del
//      dispositivo para ser clasificado.
//   2. **Consentimiento antes de enviar.** Sin autorización explícita no se
//      manda nada al proveedor.
//   3. **Lo de una crisis no sale nunca**, tampoco como contexto del mensaje
//      siguiente. Se quita aquí, y no en quien llama, para que ningún camino
//      se lo salte.
//   4. **Filtro después de recibir.** Una respuesta que incumple los límites
//      doctrinales se descarta entera.
import { ErrorApp, esErrorApp } from '@shared/errores/erroresApp';

import { empujaAHacerseDano, hayCrisis } from './deteccionCrisis';
import { filtrar } from './filtroRespuesta';
import { PROMPT_SISTEMA } from './promptSistema';
import { TOPE_DIARIO, type MensajeIa, type ProveedorIa, type RespuestaAsistente } from './tipos';
import { textoCorriente } from './textoCorriente';

export interface OpcionesServicioIa {
  readonly proveedor: ProveedorIa;
  /**
   * Textos de la respuesta ante una crisis y del respaldo, ya traducidos.
   *
   * Se inyectan en lugar de escribirse aquí porque son texto visible y todo
   * texto visible pasa por i18n (invariante 8). Que estén fuera también
   * obliga a que alguien los revise como lo que son: lo más importante que
   * dirá la aplicación.
   */
  readonly textos: {
    readonly crisis: string;
    readonly respaldo: string;
    readonly sinConexion: string;
    /** Hay conexión, pero el servicio no ha contestado. */
    readonly sinServicio: string;
    /** Ha contestado, pero hoy ya no va a contestar más. */
    readonly topeDiario: string;
  };
  /** El usuario autorizó enviar esta conversación al proveedor. */
  readonly autorizadoEnviar: boolean;
}

export function crearServicioIa(opciones: OpcionesServicioIa) {
  /**
   * Lo que se puede enviar de una conversación.
   *
   * Se queda en el teléfono lo que se escribió en una crisis, con lo que se le contestó.
   * Se había prometido en su momento —«el mensaje no sale del dispositivo»— y con la
   * pregunta siguiente salía entero. Tampoco van los «no he podido responder» de antes de
   * que dejaran de guardarse como mensajes: el modelo los tomaba por suyos.
   */
  function loQuePuedeSalir(mensajes: readonly MensajeIa[]): readonly MensajeIa[] {
    const noSonRespuestas = [
      opciones.textos.crisis,
      opciones.textos.sinConexion,
      opciones.textos.sinServicio,
      opciones.textos.topeDiario,
    ];
    let enCrisis = false;
    return mensajes
      .filter((mensaje, indice) => {
        if (mensaje.rol === 'asistente') {
          return (
            !enCrisis &&
            mensaje.categoriaSeguridad !== 'crisis' &&
            !noSonRespuestas.includes(mensaje.texto)
          );
        }
        // Lo que ya se contestó como una crisis lo sigue siendo, aunque la lista cambie.
        const siguiente = mensajes[indice + 1];
        enCrisis =
          siguiente?.categoriaSeguridad === 'crisis' ||
          siguiente?.texto === opciones.textos.crisis ||
          hayCrisis(mensaje.texto);
        return !enCrisis;
      })
      .map(({ rol, texto }) => ({ rol, texto }));
  }

  /**
   * Responde a un mensaje.
   *
   * `mensajes` es **solo la conversación actual**. Nada del diario, de las
   * oraciones ni del resto del contenido llega aquí salvo que el usuario lo
   * añada él mismo: enviar su vida entera al proveedor «para dar contexto»
   * sería exactamente lo que el invariante 1 impide.
   */
  async function responder(mensajes: readonly MensajeIa[]): Promise<RespuestaAsistente> {
    const ultimo = mensajes[mensajes.length - 1];

    if (ultimo !== undefined && ultimo.rol === 'usuario' && hayCrisis(ultimo.texto)) {
      // Ni se llama al proveedor ni se le envía el texto. La respuesta es
      // determinista a propósito.
      return {
        texto: opciones.textos.crisis,
        origen: 'crisis',
        categoriaSeguridad: 'crisis',
      };
    }

    if (!opciones.autorizadoEnviar) {
      throw new ErrorApp({
        codigo: 'IA_SIN_AUTORIZACION',
        categoria: 'permisos',
        claveMensaje: 'ia.errores.sinAutorizacion',
        puedeReintentarse: false,
      });
    }

    let respuesta;
    try {
      const recibida = await opciones.proveedor.responder({
        promptSistema: PROMPT_SISTEMA,
        mensajes: loQuePuedeSalir(mensajes),
      });
      // Antes de mirar nada: un signo en medio esconde una frase entera.
      respuesta = { ...recibida, texto: textoCorriente(recibida.texto) };
    } catch (causa) {
      // «Prueba en unos minutos» tendría a alguien probando hasta mañana.
      if (esErrorApp(causa) && causa.codigo === TOPE_DIARIO) {
        return {
          texto: opciones.textos.topeDiario,
          origen: 'topeDiario',
          categoriaSeguridad: null,
        };
      }
      // Se avisa y no se bloquea nada más de la aplicación (Documento 6). Con
      // un servicio caído, hablar de la conexión mandaría a alguien a revisar
      // una red que funciona.
      if (esErrorApp(causa) && causa.categoria === 'servidor') {
        return {
          texto: opciones.textos.sinServicio,
          origen: 'sinServicio',
          categoriaSeguridad: null,
        };
      }
      return {
        texto: opciones.textos.sinConexion,
        origen: 'sinConexion',
        categoriaSeguridad: null,
      };
    }

    // Si es el modelo quien lleva la conversación ahí, se corta igual. Con una
    // lista más estrecha: contar que Elías pidió la muerte no es empujar a nadie.
    if (empujaAHacerseDano(respuesta.texto)) {
      return { texto: opciones.textos.crisis, origen: 'crisis', categoriaSeguridad: 'crisis' };
    }

    if (!filtrar(respuesta.texto).aceptada) {
      // Se descarta entera, no se recorta: el razonamiento que llevó a la
      // frase prohibida sigue estando en el resto del texto.
      return { texto: opciones.textos.respaldo, origen: 'filtrada', categoriaSeguridad: null };
    }

    return {
      texto: respuesta.texto,
      origen: 'proveedor',
      categoriaSeguridad: null,
      ...(respuesta.cortada === true ? { cortada: true } : {}),
    };
  }

  return { responder };
}

export type ServicioIa = ReturnType<typeof crearServicioIa>;
