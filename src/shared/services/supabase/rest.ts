// Acceso a PostgREST y a las funciones del servidor.
//
// Se habla por HTTP en lugar de usar el constructor de consultas del SDK
// porque la sincronización necesita dos cosas que ahí quedan escondidas: la
// cabecera `Prefer` exacta y los filtros de versión que implementan el
// control de concurrencia optimista. Un `update` que se olvide del filtro
// `version=eq.N` pisa el trabajo de otro dispositivo en silencio, que es
// justo lo que el invariante 5 prohíbe.
import { configuracion } from '@shared/constants/configuracion';
import { ErrorApp } from '@shared/errores/erroresApp';
import { conLimite } from '@shared/services/red/conLimite';

/**
 * `fetch` inyectable. Las pruebas pasan el suyo; en el dispositivo se usa el
 * global.
 */
export type Transporte = typeof fetch;

export interface OpcionesRest {
  readonly transporte?: Transporte;
  /** Devuelve el token del usuario, o null si no hay sesión. */
  readonly proveerToken: () => Promise<string | null>;
  readonly url?: string;
  readonly claveAnonima?: string;
}

export interface RespuestaRest<T> {
  readonly estado: number;
  readonly filas: readonly T[];
  /**
   * Lo que ha llegado no era una lista. `filas` va vacía, y eso no es que no haya nada: puede ser
   * la página de una wifi que pide entrar.
   */
  readonly noEsLista?: boolean;
  /** Código de PostgREST cuando la respuesta es un error. */
  readonly codigo: string | null;
}

export interface RespuestaDeFuncion {
  readonly estado: number;
  /** Lo que ha contestado, sin comprobar. `null` si no se entiende. */
  readonly datos: unknown;
}

interface CuerpoError {
  readonly code?: string;
}

/**
 * Errores que merece la pena reintentar: cortes de red y fallos temporales
 * del servidor. Un 4xx significa que la petición está mal y reintentarla
 * daría lo mismo.
 */
function esReintentable(estado: number): boolean {
  return estado === 0 || estado === 408 || estado === 429 || estado >= 500;
}

/** `null` si viene vacío o no es JSON: una página de error de algo de por medio, por ejemplo. */
function comoJson(texto: string): unknown {
  try {
    return JSON.parse(texto);
  } catch {
    return null;
  }
}

/**
 * Sin red, o como si no la hubiera. No es un error del usuario ni algo que deba
 * interrumpirle: el motor lo reintentará (invariante 4).
 */
const sinRed = (causa?: unknown): ErrorApp =>
  new ErrorApp(
    {
      codigo: 'RED_NO_DISPONIBLE',
      categoria: 'conectividad',
      claveMensaje: 'errores.sinConexion',
      puedeReintentarse: true,
    },
    causa,
  );

export function crearClienteRest(opciones: OpcionesRest) {
  const transporte = opciones.transporte ?? fetch;
  const url = opciones.url ?? configuracion.supabase.url;
  const claveAnonima = opciones.claveAnonima ?? configuracion.supabase.claveAnonima;

  interface ParametrosDePeticion {
    readonly metodo: 'GET' | 'POST' | 'PATCH';
    readonly ruta: string;
    readonly cuerpo?: unknown;
    readonly prefer?: string;
    /** Cuánto se espera la respuesta entera. */
    readonly limiteMs?: number;
  }

  /** Lo que ha contestado, ya leído. `donde` es la parte de Supabase a la que se pregunta. */
  async function preguntar(
    donde: '/rest/v1' | '/functions/v1',
    parametros: ParametrosDePeticion,
    corte: AbortSignal,
  ): Promise<{ readonly estado: number; readonly cuerpo: unknown }> {
    const token = await opciones.proveerToken();
    if (token === null) {
      throw new ErrorApp({
        codigo: 'SIN_SESION',
        categoria: 'autenticacion',
        claveMensaje: 'errores.autenticacion',
        puedeReintentarse: false,
      });
    }

    try {
      const respuesta = await transporte(`${url}${donde}${parametros.ruta}`, {
        method: parametros.metodo,
        headers: {
          apikey: claveAnonima,
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          ...(parametros.prefer === undefined ? {} : { Prefer: parametros.prefer }),
        },
        ...(parametros.cuerpo === undefined ? {} : { body: JSON.stringify(parametros.cuerpo) }),
        signal: corte,
      });
      return { estado: respuesta.status, cuerpo: comoJson(await respuesta.text()) };
    } catch (causa) {
      throw sinRed(causa);
    }
  }

  async function peticion<T>(parametros: ParametrosDePeticion): Promise<RespuestaRest<T>> {
    const { estado, cuerpo } = await conLimite(
      parametros.limiteMs ?? configuracion.red.limiteMs,
      (corte) => preguntar('/rest/v1', parametros, corte),
      sinRed,
    );

    if (estado >= 400) {
      const codigo = (cuerpo as CuerpoError | null)?.code ?? null;
      return { estado, filas: [], codigo };
    }

    return Array.isArray(cuerpo)
      ? { estado, filas: cuerpo as T[], codigo: null }
      : { estado, filas: [], codigo: null, noEsLista: true };
  }

  /** Una de las funciones de `supabase/functions`. Qué significa cada estado lo dice ella. */
  async function funcion(nombre: string, cuerpo: unknown): Promise<RespuestaDeFuncion> {
    const contestado = await conLimite(
      configuracion.red.limiteMs,
      (corte) => preguntar('/functions/v1', { metodo: 'POST', ruta: `/${nombre}`, cuerpo }, corte),
      sinRed,
    );
    return { estado: contestado.estado, datos: contestado.cuerpo };
  }

  /**
   * Convierte una respuesta de error en `ErrorApp`.
   *
   * El contexto lleva solo el código HTTP y el de PostgREST. Nunca el cuerpo:
   * puede contener metadatos del usuario y no tiene por qué acabar en un log
   * (invariante 2).
   */
  function comoError(respuesta: RespuestaRest<unknown>, operacion: string): ErrorApp {
    const categoria =
      respuesta.estado === 401 || respuesta.estado === 403 ? 'autenticacion' : 'servidor';
    return new ErrorApp({
      codigo: `REST_${respuesta.estado}`,
      categoria,
      claveMensaje: categoria === 'autenticacion' ? 'errores.autenticacion' : 'errores.servidor',
      puedeReintentarse: esReintentable(respuesta.estado),
      contexto: {
        operacion,
        estado: respuesta.estado,
        ...(respuesta.codigo === null ? {} : { codigoPostgrest: respuesta.codigo }),
      },
    });
  }

  return { peticion, funcion, comoError };
}

export type ClienteRest = ReturnType<typeof crearClienteRest>;
