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
//   IA_URL       — extremo del proveedor.
//   IA_CLAVE     — credencial del proveedor.
//   IA_MODELO    — modelo a usar. **Cambiarlo obliga a volver a ejecutar la
//                  batería de evaluación completa** (Documento 6).
//   IA_TOPE_DIARIO — opcional. Preguntas por persona y día (en UTC). Se cuentan
//                  antes de llamar al proveedor, también las que después fallen.
//                  Con 0 no contesta a nadie.
//
// Necesita la migración 0032: sin ella no contesta a nadie.
//
// Deno, no Node: este archivo se ejecuta en el entorno de Supabase.
// @ts-nocheck — el proyecto compila con la configuración de React Native, que
// no conoce los tipos globales de Deno.
/* eslint-disable */
import { comprobarSesion, contarPregunta, topeDiario } from '../_shared/permisoAsistente.ts';
import { PROMPT_SISTEMA } from '../_shared/prompt.ts';

const MAXIMO_MENSAJES = 40;
const MAXIMO_CARACTERES = 8000;

/**
 * Lo más larga que puede ser una respuesta, para el proveedor.
 *
 * Cabe un devocional de diez minutos con su pasaje. Más largo, ni daría tiempo en lo que
 * espera la aplicación (`proveedorEdge`) ni se podría reenviar como contexto de lo
 * siguiente: por encima de `MAXIMO_CARACTERES` se rechaza. Lo que no quepa se dice, y se
 * puede pedir que siga.
 */
const MAXIMO_DE_RESPUESTA = 2048;

interface MensajeEntrante {
  readonly rol: 'usuario' | 'asistente';
  readonly texto: string;
}

function respuesta(cuerpo: unknown, estado: number): Response {
  return new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: { 'Content-Type': 'application/json' },
  });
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
  if (!url || !clave || !modelo) {
    // Sin configuración no se improvisa un modelo por defecto: eso pondría en
    // producción un modelo que nadie pasó por la batería de evaluación.
    return respuesta({ error: 'asistente_no_configurado' }, 503);
  }

  // Todo lo que se pregunta aquí va con el token de la persona, nunca con la clave de
  // servicio: así vale lo mismo que en el resto de la aplicación.
  const permiso = {
    url: Deno.env.get('SUPABASE_URL') ?? '',
    apikey: peticion.headers.get('apikey') ?? Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    autorizacion: peticion.headers.get('Authorization') ?? '',
  };
  const sinSesion = await comprobarSesion(permiso);
  if (sinSesion !== null) return respuesta({ error: sinSesion.error }, sinSesion.estado);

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
  if (noCabe !== null) return respuesta({ error: noCabe.error }, noCabe.estado);

  let contestacion: Response;
  try {
    contestacion = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${clave}`,
      },
      body: JSON.stringify({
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
    return respuesta({ error: 'proveedor_no_disponible' }, 502);
  }

  if (!contestacion.ok) {
    // Sin reenviar el cuerpo: el error de un proveedor suele repetir el texto
    // que lo provocó, y ese texto no puede salir de aquí.
    return respuesta({ error: 'proveedor_no_disponible' }, 502);
  }

  const datos = await contestacion.json();
  const texto = extraerTexto(datos);
  if (texto === null) {
    return respuesta({ error: 'respuesta_vacia' }, 502);
  }

  // Solo el texto. Nada de identificadores del proveedor que puedan atarse a
  // la persona: `provider_reference_hash` nunca se deriva del usuario.
  return respuesta({ texto, ...(seCorto(datos) ? { cortada: true } : {}) }, 200);
});

/** Si se acabó el sitio antes que la respuesta. Sin decirlo, acababa a media frase. */
function seCorto(datos: unknown): boolean {
  return (datos as { stop_reason?: unknown } | null)?.stop_reason === 'max_tokens';
}

/** Saca el texto de la respuesta sin dar por hecho la forma exacta. */
function extraerTexto(datos: unknown): string | null {
  if (typeof datos !== 'object' || datos === null) return null;

  const contenido = (datos as { content?: unknown }).content;
  if (!Array.isArray(contenido)) return null;

  const partes = contenido
    .filter((parte) => typeof parte?.text === 'string')
    .map((parte) => parte.text as string);

  const texto = partes.join('').trim();
  return texto.length === 0 ? null : texto;
}
