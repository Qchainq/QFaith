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
 * «Juan 3», «Salmo 23». El libro son los Salmos, pero se cita uno.
 *
 * `enSuTraduccion` es el nombre que le da la que se está leyendo, y es el que vale:
 * puede estar en otro idioma.
 */
export function tituloDeCapitulo(
  t: TFunction,
  { libro, capitulo }: Pick<Referencia, 'libro' | 'capitulo'>,
  enSuTraduccion?: string,
): string {
  const nombre = nombreDeLibro(t, libro);
  if (enSuTraduccion !== undefined && enSuTraduccion !== nombre) {
    return `${enSuTraduccion} ${capitulo}`;
  }
  return `${t(`biblia.alCitar.${libro}`, { defaultValue: nombre })} ${capitulo}`;
}

/**
 * Cómo se escribe para mostrarlo: «Juan 3:16», o «John 3:16» en inglés.
 */
export function referenciaLegible(t: TFunction, referencia: Referencia): string {
  const { versiculoInicio, versiculoFin } = referencia;
  const capitulo = tituloDeCapitulo(t, referencia);
  if (versiculoInicio === null) return capitulo;
  const fin = versiculoFin === null || versiculoFin === versiculoInicio ? '' : `-${versiculoFin}`;
  return `${capitulo}:${versiculoInicio}${fin}`;
}
