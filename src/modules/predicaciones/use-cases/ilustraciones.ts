// «Tus ilustraciones»: las historias que se apuntan sueltas, y dónde se ha usado cada una.
import { palabrasDe, prepararTexto, tienePalabra } from '@shared/services/contenido/palabras';
import {
  CLASE_ILUSTRACION,
  LARGO_DEL_TITULO_DE_UN_BLOQUE,
  type Bloque,
} from '@shared/services/contenido/predicacion';
import { MAXIMO_DE_PASAJES } from '@shared/services/contenido/referencia';

import {
  LARGO_DE_UNA_ILUSTRACION,
  LARGO_DEL_TITULO,
  type BorradorIlustracion,
  type ContenidoIlustracion,
  type Ilustracion,
  type Predicacion,
} from '../models/predicacion';
import { bloqueNuevo } from './bloques';
import { tituloDelTexto } from './empezar';
import { noVale } from './noVale';

/** Lo escrito, comprobado. Sin título, se llama como empieza. */
export function prepararIlustracion(
  borrador: Omit<BorradorIlustracion, 'marca'>,
): ContenidoIlustracion {
  const texto = borrador.texto.trim();
  const titulo = borrador.titulo.trim() || tituloDelTexto(texto);
  if (titulo === '') noVale('ilustracionVacia');
  if (titulo.length > LARGO_DEL_TITULO) noVale('tituloLargo');
  if (texto.length > LARGO_DE_UNA_ILUSTRACION) noVale('ilustracionLarga');
  if (borrador.pasajes.length > MAXIMO_DE_PASAJES) noVale('muchosPasajes');
  return { clase: CLASE_ILUSTRACION, titulo, texto, pasajes: borrador.pasajes };
}

/** «Traer una mía»: un bloque con ella. Lleva su copia, y se cambia sin tocar la suelta. */
export const bloqueDeIlustracion = ({ id, titulo, texto, pasajes }: Ilustracion): Bloque =>
  bloqueNuevo('ilustracion', {
    titulo: titulo.slice(0, LARGO_DEL_TITULO_DE_UN_BLOQUE),
    texto,
    pasajes,
    deIlustracion: id,
  });

/** Lo mismo, sobre un bloque que ya estaba puesto. */
export const llenarConIlustracion = (bloque: Bloque, ilustracion: Ilustracion): Bloque => ({
  ...bloqueDeIlustracion(ilustracion),
  id: bloque.id,
  minutos: bloque.minutos,
});

export interface IlustracionConSusUsos {
  readonly ilustracion: Ilustracion;
  /** En cuáles está, la más reciente primero. */
  readonly usadaEn: readonly Predicacion[];
}

const cuandoFue = ({ fecha, creadoEn }: Predicacion): string => fecha ?? creadoEn;

/** Todas, la última que se apuntó primero, y con las predicaciones que las llevan. */
export function ilustracionesConSusUsos(
  ilustraciones: readonly Ilustracion[],
  predicaciones: readonly Predicacion[],
): readonly IlustracionConSusUsos[] {
  // De una pasada: con cien historias y mil bloques, mirar cada una contra todos se nota.
  const usos = new Map<string, Set<Predicacion>>();
  for (const predicacion of predicaciones) {
    for (const { deIlustracion } of predicacion.bloques) {
      if (deIlustracion === null) continue;
      usos.set(deIlustracion, (usos.get(deIlustracion) ?? new Set()).add(predicacion));
    }
  }
  return [...ilustraciones]
    .sort((una, otra) => (una.creadoEn > otra.creadoEn ? -1 : 1))
    .map((ilustracion) => ({
      ilustracion,
      usadaEn: [...(usos.get(ilustracion.id) ?? [])].sort((una, otra) =>
        cuandoFue(una) > cuandoFue(otra) ? -1 : 1,
      ),
    }));
}

/** Las que tienen todas las palabras que se buscan, como en la búsqueda general. */
export function buscarIlustraciones<T extends { readonly ilustracion: Ilustracion }>(
  todas: readonly T[],
  busqueda: string,
): readonly T[] {
  const buscadas = palabrasDe(busqueda);
  if (buscadas.length === 0) return todas;
  return todas.filter(({ ilustracion: { titulo, texto } }) => {
    const preparado = prepararTexto(`${titulo}\n${texto}`);
    return buscadas.every((palabra) => tienePalabra(preparado, palabra));
  });
}
