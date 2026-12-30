// Almacenamiento de la sesión de Supabase.
//
// El cliente de Supabase guarda por defecto el token de acceso y el de
// refresco en almacenamiento normal, que en un dispositivo comprometido se
// lee sin esfuerzo. Un token de refresco robado vale tanto como la
// contraseña: permite emitir tokens de acceso nuevos indefinidamente. Aquí
// van al almacén seguro del sistema, igual que la clave maestra.
//
// Ojo con el tamaño: `expo-secure-store` no garantiza valores por encima de
// 2048 bytes y una sesión de Supabase los supera con facilidad, porque el JWT
// lleva las reclamaciones y el usuario completo. Por eso se trocea. Sin esto,
// el guardado falla justo en los dispositivos donde más importa y el usuario
// aparece desconectado cada vez que abre la aplicación.
//
// Se guarda en dos sitios que se turnan. Lo nuevo se escribe donde **no** está lo que
// vale, y solo cuando está entero cambia el puntero que dice cuál es. Escribiendo encima,
// que el sistema cerrara la aplicación a mitad dejaba trozos de dos sesiones mezclados: la
// persona aparecía fuera, y de la cuenta guardada en el teléfono no quedaba nada con lo que
// abrir sin conexión.
import * as AlmacenSeguro from 'expo-secure-store';

import { crearTurno } from '@shared/services/concurrencia/turno';

/** Margen holgado por debajo del límite que documenta expo-secure-store. */
const TAMANO_TROZO = 1800;

const OPCIONES = {
  keychainAccessible: AlmacenSeguro.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
} as const;

/**
 * Interfaz que espera el cliente de Supabase. Se declara aquí para no
 * depender de sus tipos internos.
 */
export interface AlmacenamientoSesion {
  getItem(clave: string): Promise<string | null>;
  setItem(clave: string, valor: string): Promise<void>;
  removeItem(clave: string): Promise<void>;
}

/**
 * Los sitios donde puede haber trozos.
 *
 * `unico` es el de las versiones que escribían encima: se lee, y se vacía la primera vez
 * que se guarda algo.
 */
const SITIOS = ['a', 'b', 'unico'] as const;
type Sitio = (typeof SITIOS)[number];

interface Puntero {
  readonly sitio: Sitio;
  readonly cuantos: number;
}

/**
 * `expo-secure-store` solo admite letras, números, punto, guion y guion bajo
 * en las claves. Las de Supabase llevan otros caracteres, así que se
 * normalizan de forma estable.
 */
function normalizar(clave: string): string {
  return clave.replace(/[^A-Za-z0-9._-]/g, '_');
}

const claveTrozo = (clave: string, sitio: Sitio, indice: number): string =>
  sitio === 'unico' ? `${clave}.${indice}` : `${clave}.${sitio}.${indice}`;
const clavePuntero = (clave: string): string => `${clave}.n`;

const leer = (clave: string) => AlmacenSeguro.getItemAsync(clave, OPCIONES);
const escribir = (clave: string, valor: string) =>
  AlmacenSeguro.setItemAsync(clave, valor, OPCIONES);
const borrar = (clave: string) => AlmacenSeguro.deleteItemAsync(clave, OPCIONES);

/** `a:3` son tres trozos en el sitio `a`; un número suelto, los de la forma de antes. */
async function leerPuntero(clave: string): Promise<Puntero | null> {
  const partes = /^(?:([ab]):)?(\d+)$/.exec((await leer(clavePuntero(clave))) ?? '');
  if (partes === null) return null;
  const cuantos = Number(partes[2]);
  if (cuantos === 0) return null;
  return { sitio: partes[1] === 'a' || partes[1] === 'b' ? partes[1] : 'unico', cuantos };
}

/**
 * Borra los trozos de un sitio a partir de uno.
 *
 * No se fía del puntero: puede haberse perdido, o quedar más de los que dice de una vez que
 * se cortó. Se sigue hasta encontrar un hueco. Y se borra **de atrás adelante**, igual que
 * se escribe de delante atrás: así, se corte donde se corte, nunca queda un hueco con
 * trozos legibles detrás.
 */
async function vaciar(clave: string, sitio: Sitio, desde = 0, hastaAlMenos = 0): Promise<void> {
  let fin = Math.max(desde, hastaAlMenos);
  while ((await leer(claveTrozo(clave, sitio, fin))) !== null) fin += 1;
  for (let indice = fin - 1; indice >= desde; indice -= 1) {
    await borrar(claveTrozo(clave, sitio, indice));
  }
}

async function obtener(clave: string): Promise<string | null> {
  const puntero = await leerPuntero(clave);
  if (puntero === null) return null;

  const trozos = await Promise.all(
    Array.from({ length: puntero.cuantos }, (_, indice) =>
      leer(claveTrozo(clave, puntero.sitio, indice)),
    ),
  );
  // Media sesión sería peor que ninguna: el cliente creería tener credenciales válidas.
  // Pero **leer no borra**. Lo que quede se quita al guardar otra o al salir.
  return trozos.includes(null) ? null : trozos.join('');
}

async function guardar(clave: string, valor: string): Promise<void> {
  const anterior = await leerPuntero(clave);
  const sitio: Sitio = anterior?.sitio === 'a' ? 'b' : 'a';

  // Un valor vacío sigue siendo un valor: se guarda como un único trozo vacío
  // para distinguirlo de «no hay nada».
  const cuantos = Math.max(1, Math.ceil(valor.length / TAMANO_TROZO));
  for (let indice = 0; indice < cuantos; indice += 1) {
    const inicio = indice * TAMANO_TROZO;
    await escribir(claveTrozo(clave, sitio, indice), valor.slice(inicio, inicio + TAMANO_TROZO));
  }
  // Este es el cambio. Antes vale lo anterior y después lo nuevo, siempre entero.
  await escribir(clavePuntero(clave), `${sitio}:${cuantos}`);

  // Lo de antes es material de una sesión y no puede quedarse ahí.
  for (const otro of SITIOS) {
    if (otro === sitio) await vaciar(clave, otro, cuantos);
    else await vaciar(clave, otro, 0, anterior?.sitio === otro ? anterior.cuantos : 0);
  }
}

async function quitar(clave: string): Promise<void> {
  const anterior = await leerPuntero(clave);
  // El puntero primero: sin él ya no hay nada que leer, aunque se corte aquí.
  await borrar(clavePuntero(clave));
  for (const sitio of SITIOS) {
    await vaciar(clave, sitio, 0, anterior?.sitio === sitio ? anterior.cuantos : 0);
  }
}

/**
 * Una operación cada vez sobre cada clave, también las lecturas.
 *
 * El SDK renueva la sesión por su cuenta mientras la aplicación la lee. Sin turno, una
 * lectura podía encontrarse a medio borrar los trozos que iba a juntar.
 */
const turnos = new Map<string, ReturnType<typeof crearTurno>>();

function enTurno<T>(sinNormalizar: string, tarea: (clave: string) => Promise<T>): Promise<T> {
  const clave = normalizar(sinNormalizar);
  let turno = turnos.get(clave);
  if (turno === undefined) {
    turno = crearTurno();
    turnos.set(clave, turno);
  }
  return turno(() => tarea(clave));
}

export const almacenamientoSesionSegura: AlmacenamientoSesion = {
  getItem: (clave) => enTurno(clave, obtener),
  setItem: (clave, valor) => enTurno(clave, (normalizada) => guardar(normalizada, valor)),
  removeItem: (clave) => enTurno(clave, quitar),
};
