// Reconocer un pasaje en lo que se escribe: «Juan 3:16», «1 cor 13», «sal 23».
import { palabrasDe } from '@shared/services/contenido/palabras';

import type { Libro } from '../models/biblia';

/** De un libro basta con esto para saber si es el que se escribe. */
type LibroBuscable = Pick<Libro, 'codigo' | 'nombre' | 'capitulos'>;

export interface PasajeEscrito<L = Libro> {
  readonly libro: L;
  readonly capitulo: number;
  readonly versiculo: number | null;
  /** El último, si son varios seguidos. */
  readonly hasta: number | null;
}

/** «Ju 3» puede ser de varios libros: se ofrecen, pero no una lista entera. */
const MAXIMO = 3;

const esNumero = (palabra: string): boolean => /^\d{1,3}$/.test(palabra);

/** Si las letras están, en orden y empezando por la primera: «jn» en «juan». */
function esAbreviatura(corta: string, nombre: string): boolean {
  if (corta.length < 2 || corta[0] !== nombre[0]) return false;
  let por = 0;
  for (const letra of nombre) if (letra === corta[por]) por += 1;
  return por === corta.length;
}

/**
 * Los pasajes que pueden ser. Vacío si no parece uno, o si no existe en esa traducción:
 * ofrecer Juan 40 llevaría a una página en blanco.
 *
 * `nombreDe` da el nombre en el idioma de la persona, que puede no ser el de la
 * traducción.
 */
export function pasajesEscritos<L extends LibroBuscable>(
  escrito: string,
  libros: readonly L[],
  nombreDe: (codigo: string) => string,
): readonly PasajeEscrito<L>[] {
  // El número pegado al nombre, «1juan», es el del libro.
  const palabras = palabrasDe(escrito).flatMap((palabra) => {
    const [, numero, resto] = /^([123])([a-z].*)$/.exec(palabra) ?? [];
    return numero === undefined || resto === undefined ? [palabra] : [numero, resto];
  });

  // El primer número que no abre el nombre es el capítulo.
  const donde = palabras.findIndex((palabra, indice) => indice > 0 && esNumero(palabra));
  if (donde === -1) return [];
  const nombre = palabras.slice(0, donde).join(' ');
  const numeros = palabras.slice(donde);
  // «Juan 3:16-18» son tres. Con algo más detrás ya no es solo un pasaje.
  if (/^\d+$/.test(nombre) || numeros.length > 3 || !numeros.every(esNumero)) return [];
  // «Juan 3-4» son dos capítulos, y no el versículo cuatro: se abre por el primero.
  const sonCapitulos = numeros.length === 2 && /\d\s*[-–]\s*\d+\s*$/.test(escrito);
  const [primero = 0, segundo = null, ultimo = null] = numeros
    .slice(0, sonCapitulos ? 1 : numeros.length)
    .map(Number);
  const hasta = ultimo !== null && segundo !== null && ultimo > segundo ? ultimo : null;

  const conNombres = libros.map((libro) => ({
    libro,
    nombres: [libro.nombre, nombreDe(libro.codigo)].map((uno) => palabrasDe(uno).join(' ')),
  }));
  const los = (vale: (de: string) => boolean): readonly L[] =>
    conNombres.filter(({ nombres }) => nombres.some(vale)).map(({ libro }) => libro);

  // Si alguno empieza así, los que solo se le parecen no se ofrecen.
  const empiezan = los((de) => nombre.length > 1 && de.startsWith(nombre));
  const candidatos = empiezan.length > 0 ? empiezan : los((de) => esAbreviatura(nombre, de));

  return candidatos
    .map((libro): PasajeEscrito<L> => {
      // Judas tiene un capítulo: «Judas 5» es el versículo.
      const soloUno = libro.capitulos === 1 && primero > 1 && segundo === null;
      return soloUno
        ? { libro, capitulo: 1, versiculo: primero, hasta }
        : { libro, capitulo: primero, versiculo: segundo, hasta };
    })
    .filter(
      ({ libro, capitulo, versiculo }) =>
        capitulo >= 1 && capitulo <= libro.capitulos && versiculo !== 0,
    )
    .slice(0, MAXIMO);
}
