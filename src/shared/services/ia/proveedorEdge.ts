// Proveedor de IA a través de una función Edge de Supabase.
//
// **La clave del modelo nunca vive en el dispositivo.** Una aplicación móvil
// es un binario que cualquiera puede abrir: una clave de proveedor incrustada
// en ella es una clave publicada. Por eso el cliente habla con una función
// propia, autenticada con el token del usuario, y es esa función la que tiene
// la credencial del proveedor.
//
// Esto no rompe el invariante 1. El cifrado de extremo a extremo protege lo
// que QFaith **almacena**: el servidor guarda `encrypted_payload` y no puede
// leerlo. Una conversación con un modelo es distinta por naturaleza —alguien
// tiene que leer la pregunta para poder contestarla—, y por eso hace falta
// autorización explícita del usuario antes de cada envío y solo se manda la
// conversación actual. Lo que se envía se procesa y no se archiva legible.
//
// El proveedor concreto se cambia sustituyendo la función Edge, sin tocar una
// sola línea de la aplicación.
import { configuracion } from '@shared/constants/configuracion';
import { ErrorApp } from '@shared/errores/erroresApp';

import { MAXIMO_CARACTERES, MAXIMO_MENSAJES } from './politicaDatos';
import {
  TOPE_DIARIO,
  type MensajeIa,
  type PeticionProveedor,
  type ProveedorIa,
  type RespuestaProveedor,
} from './tipos';

/**
 * Lo último de la conversación que admite la función, empezando por algo que
 * dijo la persona.
 *
 * La función rechaza entero lo que se pase. Mandar siempre la conversación
 * completa hacía que, al llegar al máximo, no volviera a haber respuesta.
 */
function loUltimo(mensajes: readonly MensajeIa[]): readonly MensajeIa[] {
  const cola = mensajes.slice(-MAXIMO_MENSAJES);
  const primero = cola.findIndex((mensaje) => mensaje.rol === 'usuario');
  return cola
    .slice(Math.max(0, primero))
    .map((mensaje) => ({ ...mensaje, texto: mensaje.texto.slice(0, MAXIMO_CARACTERES) }));
}

export interface OpcionesProveedorEdge {
  /** Token del usuario. Sin sesión no se llama a nada. */
  readonly proveerToken: () => Promise<string | null>;
  /**
   * Lo que se lee cuando el modelo no quiere contestar, ya traducido.
   *
   * No es que el servicio falle: decir «prueba en unos minutos» haría repetir una pregunta
   * que no va a tener respuesta.
   */
  readonly siNoQuiere: string;
  /** Inyectable para las pruebas. */
  readonly transporte?: typeof fetch;
  readonly url?: string;
  readonly claveAnonima?: string;
  /**
   * Corte de espera.
   *
   * Quien mira «Pensando…» sin saber si va a pasar algo merece que se le diga que no
   * hubo respuesta. Pero tiene que caber una respuesta larga entera: cortar antes tira
   * algo que ya estaba escrito, y con el límite de la función una llega a los 45 segundos.
   */
  readonly tiempoLimiteMs?: number;
}

interface CuerpoRespuesta {
  readonly error?: unknown;
  readonly texto?: unknown;
  readonly rechazada?: unknown;
  readonly referencia?: unknown;
  readonly cortada?: unknown;
}

/**
 * El servicio no ha respondido, o no con algo que sirva.
 *
 * Sin detalle del cuerpo: la respuesta de error de un proveedor suele devolver
 * el texto que provocó el fallo, y eso no puede acabar en un mensaje de error ni
 * en una traza (invariante 2).
 */
const sinServicio = (codigo: string): ErrorApp =>
  new ErrorApp({
    codigo,
    categoria: 'servidor',
    claveMensaje: 'ia.sinServicio',
    puedeReintentarse: true,
  });

/** Lo ha dicho la función. Un 429 también lo da la plataforma, y ese se pasa en un rato. */
async function esElTopeDelDia(respuesta: Response): Promise<boolean> {
  if (respuesta.status !== 429) return false;
  const cuerpo = (await respuesta.json().catch(() => null)) as CuerpoRespuesta | null;
  return cuerpo?.error === 'tope_diario';
}

export function crearProveedorEdge(opciones: OpcionesProveedorEdge): ProveedorIa {
  const transporte = opciones.transporte ?? fetch;
  const url = opciones.url ?? configuracion.supabase.url;
  const claveAnonima = opciones.claveAnonima ?? configuracion.supabase.claveAnonima;
  const tiempoLimiteMs = opciones.tiempoLimiteMs ?? 60_000;

  async function responder(peticion: PeticionProveedor): Promise<RespuestaProveedor> {
    const token = await opciones.proveerToken();
    if (token === null) throw new Error('No hay sesión para llamar al asistente');

    const corte = new AbortController();
    const temporizador = setTimeout(() => corte.abort(), tiempoLimiteMs);

    let respuesta: Response;
    try {
      respuesta = await transporte(`${url}/functions/v1/asistente`, {
        method: 'POST',
        headers: {
          apikey: claveAnonima,
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        // Solo el prompt y la conversación. Nada del diario, de las oraciones
        // ni de ningún otro módulo llega hasta aquí.
        body: JSON.stringify({
          promptSistema: peticion.promptSistema,
          mensajes: loUltimo(peticion.mensajes),
        }),
        signal: corte.signal,
      });
    } catch (causa) {
      // Cortada por tardar: la red puede estar bien. Lo demás es no haber
      // llegado a salir.
      throw corte.signal.aborted ? sinServicio('IA_SIN_RESPUESTA') : causa;
    } finally {
      clearTimeout(temporizador);
    }

    if (await esElTopeDelDia(respuesta)) {
      throw new ErrorApp({
        codigo: TOPE_DIARIO,
        categoria: 'servidor',
        claveMensaje: 'ia.topeDiario',
        puedeReintentarse: false,
      });
    }
    if (!respuesta.ok) throw sinServicio(`IA_${respuesta.status}`);

    const cuerpo = (await respuesta.json().catch(() => ({}))) as CuerpoRespuesta;
    if (cuerpo.rechazada === true) return { texto: opciones.siNoQuiere };
    if (typeof cuerpo.texto !== 'string' || cuerpo.texto.trim().length === 0) {
      throw sinServicio('IA_SIN_TEXTO');
    }

    return {
      texto: cuerpo.texto,
      ...(typeof cuerpo.referencia === 'string' ? { referencia: cuerpo.referencia } : {}),
      ...(cuerpo.cortada === true ? { cortada: true } : {}),
    };
  }

  return { responder };
}
