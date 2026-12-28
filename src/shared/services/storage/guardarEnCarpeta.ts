// Entregar un archivo a la persona, en la carpeta que ella elija.
//
// Se escribe **directamente en su carpeta**. El camino habitual —dejar el
// archivo en la aplicación y abrir el diálogo de compartir— obligaría a tener
// aquí una copia sin cifrar de todo, y a adivinar cuándo borrarla: quien la
// recibe puede tardar en leerla. Así no hay copia intermedia que olvidar.
//
// Lo que toca el sistema vive en `selectorDeCarpetaExpo`. Aquí queda lo que se
// decide: no pisar nada, no dejar un archivo a medias y distinguir a quien se
// arrepiente de un fallo.
import { ErrorApp } from '@shared/errores/erroresApp';

export interface ArchivoEnCarpeta {
  escribir(contenido: string | Uint8Array): void;
  borrar(): void;
}

export interface CarpetaElegida {
  /** `null` si ya hay un archivo con ese nombre. Nunca lo sustituye. */
  crear(nombre: string, tipo: string): ArchivoEnCarpeta | null;
  /** Otra dentro. `null` si ya hay algo con ese nombre. */
  crearCarpeta(nombre: string): CarpetaNueva | null;
}

export interface CarpetaNueva extends CarpetaElegida {
  /** Con todo lo que tenga dentro. */
  borrar(): void;
}

export interface SelectorDeCarpeta {
  /** `null` si la persona cierra el selector sin elegir. */
  elegir(): Promise<CarpetaElegida | null>;
}

export type ResultadoGuardar = 'guardado' | 'cancelado';

/** Los nombres que se prueban antes de rendirse. */
const MAXIMO_DE_INTENTOS = 50;

const JSON_MIME = 'application/json';

/** Prueba nombres hasta dar con uno libre. */
export function sinPisar<T>(crear: (intento: number) => T | null): T {
  for (let intento = 1; intento <= MAXIMO_DE_INTENTOS; intento += 1) {
    const creado = crear(intento);
    if (creado !== null) return creado;
  }
  throw new Error('sin nombre libre');
}

export interface PorEscribir {
  /** El nombre para cada intento, contando desde 1. */
  readonly nombre: (intento: number) => string;
  readonly contenido: string | Uint8Array;
  /** El tipo MIME: en Android decide con qué se abre. */
  readonly tipo?: string;
}

/** Entero o nada: un archivo a medias parece una copia y no lo es. */
export function escribirEn(
  carpeta: CarpetaElegida,
  { nombre, contenido, tipo }: PorEscribir,
): void {
  const archivo = sinPisar((intento) => carpeta.crear(nombre(intento), tipo ?? JSON_MIME));
  try {
    archivo.escribir(contenido);
  } catch (causa) {
    borrarSiDeja(archivo);
    throw causa;
  }
}

export function borrarSiDeja(creado: { borrar(): void }): void {
  try {
    creado.borrar();
  } catch {
    // Si tampoco deja borrarlo, lo que importa sigue siendo decir que no se ha
    // guardado.
  }
}

/** `null` si se cierra el selector sin elegir. */
export async function enUnaCarpeta<T>(
  selector: SelectorDeCarpeta,
  escribir: (carpeta: CarpetaElegida) => T | Promise<T>,
): Promise<T | null> {
  try {
    const carpeta = await selector.elegir();
    return carpeta === null ? null : await escribir(carpeta);
  } catch {
    // Sin la causa: suele llevar dentro la ruta de la carpeta (invariante 2).
    throw new ErrorApp({
      codigo: 'ARCHIVO_NO_GUARDADO',
      categoria: 'permisos',
      claveMensaje: 'exportacion.errorGuardar',
      puedeReintentarse: true,
    });
  }
}

export async function guardarEnCarpeta({
  selector,
  ...porEscribir
}: PorEscribir & { readonly selector: SelectorDeCarpeta }): Promise<ResultadoGuardar> {
  const guardado = await enUnaCarpeta(selector, (carpeta) => {
    escribirEn(carpeta, porEscribir);
    return true;
  });
  return guardado === null ? 'cancelado' : 'guardado';
}
