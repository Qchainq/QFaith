// Función Edge del asistente.
//
// Existe por una razón concreta: **la credencial del proveedor no puede vivir
// en el dispositivo.** Una aplicación móvil es un binario que cualquiera
// puede abrir, así que una clave incrustada en ella es una clave publicada.
//
// Cinco reglas gobiernan este archivo:
//
//   1. **El prompt lo pone el servidor.** El que llegue en la petición se
//      descarta. Quien controla el cliente controla ese campo, y aceptarlo
//      convertiría todos los límites doctrinales en una sugerencia.
//   2. **Solo se acepta la conversación.** Ningún otro campo se reenvía al
//      proveedor, venga como venga.
//   3. **Nunca se registra el contenido.** Ni en logs, ni en trazas, ni en el
//      cuerpo de un error (invariante 2). Se registra que hubo una petición y
//      cómo acabó, nada más.
//   4. **De lo que se dice no se guarda nada.** La conversación se guarda cifrada
//      en el dispositivo; esta función procesa y olvida. Lo único que queda es
//      cuántas veces ha preguntado hoy cada persona.
//   5. **Solo contesta a alguien con la sesión abierta, y hasta un tope al día.**
//      Cada respuesta cuesta dinero (`permisoAsistente.ts`).
//
// Quien pide ayuda en una crisis no pasa por aquí: su respuesta la da el teléfono,
// sin red y sin que nadie cuente nada.
//
// Variables de entorno necesarias (`supabase secrets set`):
//   IA_URL       — la dirección entera a la que se pregunta, con https. Con Anthropic es
//                  https://api.anthropic.com/v1/messages. Cambiar de proveedor es cambiar
//                  estas tres, si habla la misma forma de mensajes (`comoLoPide`).
//   IA_CLAVE     — credencial del proveedor.
//   IA_MODELO    — modelo a usar. **Cambiarlo obliga a volver a ejecutar la
//                  batería de evaluación completa** (Documento 6).
//   IA_TOPE_DIARIO — opcional. Preguntas por persona y día (en UTC). Se cuentan
//                  antes de llamar al proveedor, también las que después fallen.
//                  Con 0 no contesta a nadie.
//
// Necesita la migración 0032: sin ella no contesta a nadie.
//
// Cómo se pone en marcha, paso a paso: docs/encender-el-acompanante.md.
//
// Deno, no Node: este archivo se ejecuta en el entorno de Supabase.
// @ts-nocheck — el proyecto compila con la configuración de React Native, que
// no conoce los tipos globales de Deno.
/* eslint-disable */
import { comprobarSesion, contarPregunta, topeDiario } from '../_shared/permisoAsistente.ts';
import type { Rechazo } from '../_shared/permisoAsistente.ts';
import { PROMPT_SISTEMA } from '../_shared/prompt.ts';

const MAXIMO_MENSAJES = 40;
const MAXIMO_CARACTERES = 8000;

/**
 * Lo más larga que puede ser una respuesta, para el proveedor.
 *
 * Cabe un devocional de diez minutos con su pasaje. Más largo, ni daría tiempo en lo que
 * espera la aplicación (`proveedorEdge`) ni se podría reenviar como contexto de lo
 * siguiente: por encima de `MAXIMO_CARACTERES` se rechaza. Lo que no quepa se dice, y se
 * puede pedir que siga. En los modelos que piensan antes de contestar, eso también cuenta.
 */
const MAXIMO_DE_RESPUESTA = 2048;

interface MensajeEntrante {
  readonly rol: 'usuario' | 'asistente';
  readonly texto: string;
}

function respuesta(cuerpo: unknown, estado: number): Response {
  return new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

/** Regla 3: cómo acabó, para poder arreglarlo, y nada de lo que se dijo ni de quién. */
function noContesta(error: string, estado: number, comoAcabo = error): Response {
  console.error(`asistente: ${comoAcabo}`);
  return respuesta({ error }, estado);
}

/** Que falte la sesión o se llegue al tope es lo normal; no poder comprobarlo, un fallo. */
function rechazar({ error, estado }: Rechazo): Response {
  return error === 'no_disponible' ? noContesta(error, estado) : respuesta({ error }, estado);
}

function servidorDe(url: string): URL | null {
  try {
    const servidor = new URL(url);
    // Lo que se pregunta va dentro: sin cifrar no sale.
    return servidor.protocol === 'https:' ? servidor : null;
  } catch {
    return null;
  }
}

/**
 * Lo que cambia de un proveedor a otro: cómo se le enseña la clave y lo que pide de más.
 *
 * Los mensajes son los mismos para todos, con la forma de la API de Anthropic. Uno que no
 * la entienda necesita algo en medio que la traduzca.
 */
function comoLoPide(servidor: URL, clave: string) {
  if (servidor.hostname !== 'api.anthropic.com') {
    return { cabeceras: { Authorization: `Bearer ${clave}` }, ademas: {} };
  }
  return {
    cabeceras: { 'x-api-key': clave, 'anthropic-version': '2026-10-21' },
    // Lo que el modelo piensa gasta de `MAXIMO_DE_RESPUESTA` y del minuto que espera la
    // aplicación. Sin esto puede llegar al final sin haber escrito nada.
    ademas: { output_config: { effort: 'low' } },
  };
}

function mensajesValidos(valor: unknown): valor is readonly MensajeEntrante[] {
  return (
    Array.isArray(valor) &&
    valor.length > 0 &&
    valor.length <= MAXIMO_MENSAJES &&
    valor.every(
      (mensaje) =>
        typeof mensaje === 'object' &&
        mensaje !== null &&
        (mensaje.rol === 'usuario' || mensaje.rol === 'asistente') &&
        typeof mensaje.texto === 'string' &&
        mensaje.texto.length > 0 &&
        mensaje.texto.length <= MAXIMO_CARACTERES,
    ) &&
    // Se contesta a una persona. Acabando en algo del asistente, el modelo seguiría
    // esa frase como si la hubiera empezado él.
    valor[valor.length - 1].rol === 'usuario'
  );
}

Deno.serve(async (peticion: Request) => {
  if (peticion.method !== 'POST') {
    return respuesta({ error: 'metodo_no_permitido' }, 405);
  }

  const url = Deno.env.get('IA_URL');
  const clave = Deno.env.get('IA_CLAVE');
  const modelo = Deno.env.get('IA_MODELO');
  const servidor = servidorDe(url ?? '');
  if (servidor === null || !clave || !modelo) {
    // Sin configuración no se improvisa un modelo por defecto: eso pondría en
    // producción un modelo que nadie pasó por la batería de evaluación.
    return noContesta('asistente_no_configurado', 503);
  }

  // Todo lo que se pregunta aquí va con el token de la persona, nunca con la clave de
  // servicio: así vale lo mismo que en el resto de la aplicación.
  const permiso = {
    url: Deno.env.get('SUPABASE_URL') ?? '',
    apikey: peticion.headers.get('apikey') ?? Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    autorizacion: peticion.headers.get('Authorization') ?? '',
  };
  const sinSesion = await comprobarSesion(permiso);
  if (sinSesion !== null) return rechazar(sinSesion);

  let cuerpo: { mensajes?: unknown };
  try {
    cuerpo = await peticion.json();
  } catch {
    return respuesta({ error: 'peticion_invalida' }, 400);
  }

  if (!mensajesValidos(cuerpo.mensajes)) {
    return respuesta({ error: 'peticion_invalida' }, 400);
  }

  const noCabe = await contarPregunta(permiso, topeDiario(Deno.env.get('IA_TOPE_DIARIO')));
  if (noCabe !== null) return rechazar(noCabe);

  const { cabeceras, ademas } = comoLoPide(servidor, clave);
  let contestacion: Response;
  try {
    contestacion = await fetch(servidor.href, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...cabeceras },
      body: JSON.stringify({
        ...ademas,
        model: modelo,
        // El prompt del servidor. El de la petición ni se lee.
        system: PROMPT_SISTEMA,
        max_tokens: MAXIMO_DE_RESPUESTA,
        messages: cuerpo.mensajes.map((mensaje) => ({
          role: mensaje.rol === 'usuario' ? 'user' : 'assistant',
          content: mensaje.texto,
        })),
      }),
    });
  } catch {
    return noContesta('proveedor_no_disponible', 502, 'no se ha llegado al proveedor');
  }

  if (!contestacion.ok) {
    // Sin reenviar el cuerpo: el error de un proveedor suele repetir el texto
    // que lo provocó, y ese texto no puede salir de aquí.
    return noContesta(
      'proveedor_no_disponible',
      502,
      `el proveedor ha contestado ${contestacion.status}`,
    );
  }

  const datos: unknown = await contestacion.json().catch(() => null);
  // Lo que llevara escrito se tira: puede ser media frase. No se registra: junto a la hora
  // y la cuenta, diría de alguien que preguntó algo delicado. Y no se le pide a otro modelo:
  // contestaría uno que nadie ha pasado por la batería.
  if (noHaQuerido(datos)) return respuesta({ rechazada: true }, 200);

  const texto = extraerTexto(datos);
  if (texto === null) return noContesta('respuesta_vacia', 502);

  // Solo el texto. Nada de identificadores del proveedor que puedan atarse a
  // la persona: `provider_reference_hash` nunca se deriva del usuario.
  return respuesta({ texto, ...(seCorto(datos) ? { cortada: true } : {}) }, 200);
});

/** Si el modelo no ha querido contestar. Llega con un 200, como una respuesta cualquiera. */
function noHaQuerido(datos: unknown): boolean {
  return (datos as { stop_reason?: unknown } | null)?.stop_reason === 'refusal';
}

/** Si se acabó el sitio antes que la respuesta. Sin decirlo, acababa a media frase. */
function seCorto(datos: unknown): boolean {
  return (datos as { stop_reason?: unknown } | null)?.stop_reason === 'max_tokens';
}

/**
 * Saca el texto de la respuesta sin dar por hecho la forma exacta.
 *
 * Llega en trozos, y no todos son para la persona: antes puede venir lo que ha pensado.
 */
function extraerTexto(datos: unknown): string | null {
  if (typeof datos !== 'object' || datos === null) return null;

  const contenido = (datos as { content?: unknown }).content;
  if (!Array.isArray(contenido)) return null;

  const partes = contenido
    .filter((parte) => (parte?.type ?? 'text') === 'text' && typeof parte?.text === 'string')
    .map((parte) => parte.text as string);

  const texto = partes.join('').trim();
  return texto.length === 0 ? null : texto;
}
