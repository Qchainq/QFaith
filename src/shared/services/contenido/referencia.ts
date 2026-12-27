import type { TFunction } from 'i18next';

/** Un pasaje de la Biblia. El libro va con su código: `JHN`, `PSA`. */
export interface Referencia {
  readonly libro: string;
  readonly capitulo: number;
  readonly versiculoInicio: number | null;
  readonly versiculoFin: number | null;
}

/**
 * El nombre de un libro por su código: «Juan».
 *
 * Un código que no se conoce se enseña como está. Es feo, pero dice qué leer, y
 * un libro mal escrito en el catálogo no puede dejar el día sin su lectura.
 */
export const nombreDeLibro = (t: TFunction, codigo: string): string =>
  t(`biblia.libros.${codigo}`, { defaultValue: codigo });

/**
 * Cómo se escribe para mostrarlo: «Juan 3:16», o «John 3:16» en inglés.
 */
export function referenciaLegible(t: TFunction, referencia: Referencia): string {
  const { libro, capitulo, versiculoInicio, versiculoFin } = referencia;
  const nombre = nombreDeLibro(t, libro);
  if (versiculoInicio === null) return `${nombre} ${capitulo}`;
  const fin = versiculoFin === null || versiculoFin === versiculoInicio ? '' : `-${versiculoFin}`;
  return `${nombre} ${capitulo}:${versiculoInicio}${fin}`;
}
