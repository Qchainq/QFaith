// Quién puede preguntar al asistente, y cuántas veces al día.
//
// Está separado de la función Edge que lo usa para poder probarlo: aquí no hay nada de
// Deno.
//
// La plataforma solo mira que el token esté bien firmado, y eso no basta: la clave
// anónima, que va dentro de la aplicación y puede leer cualquiera, también lo está. Y un
// token de una sesión ya cerrada sigue valiendo hasta que caduca. Sin preguntar a Auth y
// a la base de datos, quien tuviera uno de los dos gastaba del proveedor sin límite.
//
// No recibe la conversación ni la necesita. Lo único que queda escrito es cuántas veces ha
// preguntado hoy cada persona (migración 0032).

/**
 * Cuántas preguntas al día, si no se dice otra cosa con `IA_TOPE_DIARIO`.
 *
 * Es bastante más de lo que da una conversación larga. Está para que una cuenta no pueda
 * gastar lo de todas, no para que nadie mida lo que habla.
 */
const TOPE_POR_DEFECTO = 50;

/** `0` es nadie. Lo que no se entienda es como no haber puesto nada. */
export function topeDiario(valor: string | undefined): number {
  return /^\d{1,9}$/.test(valor ?? '') ? Number(valor) : TOPE_POR_DEFECTO;
}

export interface Rechazo {
  readonly error: 'sin_sesion' | 'tope_diario' | 'no_disponible';
  readonly estado: number;
}

const SIN_SESION: Rechazo = { error: 'sin_sesion', estado: 401 };
const NO_DISPONIBLE: Rechazo = { error: 'no_disponible', estado: 503 };

export interface OpcionesPermiso {
  readonly url: string;
  readonly apikey: string;
  /** La cabecera tal como llegó. */
  readonly autorizacion: string;
  readonly pedir?: typeof fetch;
}

/** Lo que contestan Auth y la base de datos. Sin poder preguntar, no se da nada por bueno. */
async function preguntar(
  { url, apikey, autorizacion, pedir = fetch }: OpcionesPermiso,
  ruta: string,
  peticion: { readonly method: string; readonly body?: string },
): Promise<{ readonly datos: unknown } | Rechazo> {
  try {
    const respuesta = await pedir(`${url}${ruta}`, {
      ...peticion,
      headers: { apikey, Authorization: autorizacion, 'Content-Type': 'application/json' },
    });
    if (respuesta.ok) return { datos: await respuesta.json() };
    return respuesta.status === 401 || respuesta.status === 403 ? SIN_SESION : NO_DISPONIBLE;
  } catch {
    return NO_DISPONIBLE;
  }
}

/** Si el token es de una sesión que sigue abierta. `null` es que sí. */
export async function comprobarSesion(opciones: OpcionesPermiso): Promise<Rechazo | null> {
  if (!/^Bearer \S+$/.test(opciones.autorizacion)) return SIN_SESION;
  const quien = await preguntar(opciones, '/auth/v1/user', { method: 'GET' });
  if ('error' in quien) return quien;
  const id = (quien.datos as { id?: unknown } | null)?.id;
  return typeof id === 'string' && id.length > 0 ? null : SIN_SESION;
}

/**
 * Apunta una pregunta más. `null` es que cabe en el tope de hoy.
 *
 * La misma función de la base de datos rechaza al teléfono al que se le ha retirado el
 * acceso, que puede seguir teniendo un token que vale.
 */
export async function contarPregunta(
  opciones: OpcionesPermiso,
  tope: number,
): Promise<Rechazo | null> {
  const cabe = await preguntar(opciones, '/rest/v1/rpc/fn_contar_consulta_ia', {
    method: 'POST',
    body: JSON.stringify({ p_tope: tope }),
  });
  if ('error' in cabe) return cabe;
  return cabe.datos === true ? null : { error: 'tope_diario', estado: 429 };
}
