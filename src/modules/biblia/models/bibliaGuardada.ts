// Una traducción que se ha pedido tener en el teléfono.
//
// Que exista ya dice que la persona la quiere: si la descarga se corta, no hay que
// volver a pedirla. Sigue desde donde iba.
import type { Libro, Traduccion } from './biblia';

export interface BibliaGuardada {
  readonly traduccion: Traduccion;
  readonly libros: readonly Libro[];
  /** Los códigos de los libros que ya están enteros aquí. */
  readonly traidos: readonly string[];
  /**
   * Quien la publica ya no permite tenerla descargada. El texto se ha quitado y
   * queda esto para poder decirlo.
   */
  readonly retirada: boolean;
  /** Cuándo se supo por última vez que se podía tener. */
  readonly comprobadaEn: string;
}

export const librosPorTraer = ({ libros, traidos }: BibliaGuardada): readonly Libro[] =>
  libros.filter(({ codigo }) => !traidos.includes(codigo));

/** Una retirada nunca lo está: al quitar su texto se olvida también lo traído. */
export const estaEntera = (guardada: BibliaGuardada): boolean =>
  librosPorTraer(guardada).length === 0;

/**
 * Las que se pueden abrir: las que llegan de fuera y las que ya están aquí.
 *
 * Si están en los dos sitios manda lo de fuera, que es más reciente. Lo de aquí es
 * lo que hay cuando no llega nada.
 */
export function juntarTraducciones(
  deFuera: readonly Traduccion[],
  guardadas: readonly BibliaGuardada[],
): readonly Traduccion[] {
  const yaEstan = new Set(deFuera.map(({ id }) => id));
  const soloAqui = guardadas
    .filter(({ retirada, traduccion }) => !retirada && !yaEstan.has(traduccion.id))
    .map(({ traduccion }) => traduccion);
  return [...deFuera, ...soloAqui].sort((una, otra) => una.nombre.localeCompare(otra.nombre));
}

export type SituacionDescarga =
  | { readonly nombre: 'disponible' }
  | { readonly nombre: 'entera' }
  | {
      readonly nombre: 'enMarcha' | 'esperaWifi' | 'enPausa' | 'fallida';
      readonly traidos: number;
      readonly total: number;
      /** De 0 a 1. Por capítulos: Salmos no tarda lo mismo que Judas. */
      readonly parte: number;
    };

/** Cómo va lo que se está trayendo, sin saber todavía de cuál. */
export type MarchaDescarga = 'enMarcha' | 'esperaWifi' | 'enPausa' | 'fallida';

const capitulosDe = (libros: readonly Libro[]): number =>
  libros.reduce((suma, { capitulos }) => suma + capitulos, 0);

/** `null` si no hay nada que ofrecer: su licencia no deja tenerla sin conexión. */
export function situacionDeDescarga(
  traduccion: Traduccion,
  guardada: BibliaGuardada | undefined,
  marcha: MarchaDescarga,
): SituacionDescarga | null {
  if (guardada === undefined || guardada.retirada) {
    return traduccion.disponibleSinConexion ? { nombre: 'disponible' } : null;
  }
  if (estaEntera(guardada)) return { nombre: 'entera' };

  const { libros } = guardada;
  const faltan = librosPorTraer(guardada);
  return {
    nombre: marcha,
    traidos: libros.length - faltan.length,
    total: libros.length,
    parte: 1 - capitulosDe(faltan) / capitulosDe(libros),
  };
}
