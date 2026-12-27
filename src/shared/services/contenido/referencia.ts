import type { TFunction } from 'i18next';

/** Un pasaje de la Biblia. El libro va con su código: `JHN`, `PSA`. */
export interface Referencia {
  readonly libro: string;
  readonly capitulo: number;
  readonly versiculoInicio: number | null;
  readonly versiculoFin: number | null;
}

/**
 * Cómo se escribe para mostrarlo: «Juan 3:16», o «John 3:16» en inglés.
 *
 * Un código que no se conoce se enseña como está. Es feo, pero dice qué leer, y
 * un libro mal escrito en el catálogo no puede dejar el día sin su lectura.
 */
export function referenciaLegible(t: TFunction, referencia: Referencia): string {
  const { libro, capitulo, versiculoInicio, versiculoFin } = referencia;
  const nombre = t(`biblia.libros.${libro}`, { defaultValue: libro });
  if (versiculoInicio === null) return `${nombre} ${capitulo}`;
  const fin = versiculoFin === null || versiculoFin === versiculoInicio ? '' : `-${versiculoFin}`;
  return `${nombre} ${capitulo}:${versiculoInicio}${fin}`;
}
