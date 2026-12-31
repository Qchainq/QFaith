import type { TFunction } from 'i18next';
import { z } from 'zod';

const numero = z.number().int().positive();
export const esquemaReferencia = z.object({
  libro: z.string().min(1).max(20),
  capitulo: numero,
  versiculoInicio: numero.nullable(),
  versiculoFin: numero.nullable(),
});

/** Un pasaje de la Biblia. El libro va con su código: `JHN`, `PSA`. */
export type Referencia = Readonly<z.infer<typeof esquemaReferencia>>;

export const MAXIMO_DE_PASAJES = 20;

/**
 * Los que lleva algo ya guardado. Lo de antes de que se pudieran enlazar no tiene, y uno
 * que no se entienda no deja sin abrir lo demás.
 */
export const pasajesGuardados = z.array(esquemaReferencia).catch([]);

/** Dos iguales son el mismo pasaje. */
export const claveDeReferencia = ({
  libro,
  capitulo,
  versiculoInicio,
  versiculoFin,
}: Referencia): string => [libro, capitulo, versiculoInicio, versiculoFin].join(':');

/**
 * El nombre de un libro por su código: «Juan».
 *
 * Un código que no se conoce se enseña como está. Es feo, pero dice qué leer, y
 * un libro mal escrito en el catálogo no puede dejar el día sin su lectura.
 */
/** `idioma`, si no es el de la persona. */
export const nombreDeLibro = (t: TFunction, codigo: string, idioma?: string): string =>
  t(`biblia.libros.${codigo}`, {
    defaultValue: codigo,
    ...(idioma === undefined ? {} : { lng: idioma }),
  });

/** Cómo puede llamarse un libro en un idioma: «Salmos», y «Salmo» al citar uno. */
export function formasDeNombrar(t: TFunction, codigo: string, idioma: string): readonly string[] {
  const nombre = nombreDeLibro(t, codigo, idioma);
  return [nombre, t(`biblia.alCitar.${codigo}`, { defaultValue: nombre, lng: idioma })];
}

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

/** Al partirse, un número no se queda solo: ni el del capítulo debajo, ni el del libro arriba. */
export const conSuNumero = (titulo: string): string =>
  titulo.replace(/^(\d+) /, '$1\u00a0').replace(/ (\d+)$/, '\u00a0$1');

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
