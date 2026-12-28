// Reconocer un pasaje en lo que se escribe: «Juan 3:16», «1 cor 13», «sal 23».
import { palabrasDe } from '@shared/services/contenido/palabras';

import type { Libro } from '../models/biblia';

export interface PasajeEscrito {
  readonly libro: Libro;
  readonly capitulo: number;
  readonly versiculo: number | null;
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
export function pasajesEscritos(
  escrito: string,
  libros: readonly Libro[],
  nombreDe: (codigo: string) => string,
): readonly PasajeEscrito[] {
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
  const [primero = 0, segundo = null] = numeros.map(Number);

  const conNombres = libros.map((libro) => ({
    libro,
    nombres: [libro.nombre, nombreDe(libro.codigo)].map((uno) => palabrasDe(uno).join(' ')),
  }));
  const los = (vale: (de: string) => boolean): readonly Libro[] =>
    conNombres.filter(({ nombres }) => nombres.some(vale)).map(({ libro }) => libro);

  // Si alguno empieza así, los que solo se le parecen no se ofrecen.
  const empiezan = los((de) => nombre.length > 1 && de.startsWith(nombre));
  const candidatos = empiezan.length > 0 ? empiezan : los((de) => esAbreviatura(nombre, de));

  return candidatos
    .map((libro): PasajeEscrito => {
      // Judas tiene un capítulo: «Judas 5» es el versículo.
      const soloUno = libro.capitulos === 1 && primero > 1 && segundo === null;
      return soloUno
        ? { libro, capitulo: 1, versiculo: primero }
        : { libro, capitulo: primero, versiculo: segundo };
    })
    .filter(
      ({ libro, capitulo, versiculo }) =>
        capitulo >= 1 && capitulo <= libro.capitulos && versiculo !== 0,
    )
    .slice(0, MAXIMO);
}
