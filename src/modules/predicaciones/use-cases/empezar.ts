// «¿De qué vas a hablar?»: con un pasaje o un tema basta para empezar una.
import type { TFunction } from 'i18next';

import { referenciasEscritas } from '@modules/biblia/use-cases/enlazarPasajes';
import { pasajesCitados } from '@modules/biblia/use-cases/pasajesCitados';
import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';
import { rotuloDe } from '@shared/services/contenido/describirContenido';
import type { ClaseDePredicacion, Paso } from '@shared/services/contenido/lider';
import { LARGO_DE_LOS_APUNTES, type Bloque } from '@shared/services/contenido/predicacion';
import { referenciaLegible, type Referencia } from '@shared/services/contenido/referencia';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';

import {
  LARGO_DE_LA_IDEA,
  LARGO_DEL_TITULO,
  tallerVacio,
  type LoDeSiempre,
  type Predicacion,
  type PredicacionPorGuardar,
} from '../models/predicacion';
import { noVale } from './noVale';

const PASOS_POR_DEFECTO = ['pasaje', 'estudio', 'idea', 'bosquejo', 'repaso'] as const;

/**
 * Se guardan escritos: después son de cada uno. Si se empieza por un pasaje, elegirlo ya
 * está hecho.
 */
const pasosPorDefecto = (t: TFunction, conPasaje: boolean): Paso[] =>
  PASOS_POR_DEFECTO.map((cual) => ({
    id: generarUuid(),
    texto: t(`predicaciones.pasos.porDefecto.${cual}`),
    hecho: conPasaje && cual === 'pasaje',
  }));

const DE_LA_APLICACION: ReadonlySet<string> = new Set(
  [es, en].flatMap(({ predicaciones }) => Object.values(predicaciones.pasos.porDefecto)),
);
/** Lo puso la aplicación y no la persona, en el idioma que tuviera entonces. */
export const esPasoPorDefecto = (texto: string): boolean => DE_LA_APLICACION.has(texto.trim());

/** Por dónde empieza un texto, para llamarlo de alguna manera. */
export const tituloDelTexto = (texto: string): string =>
  rotuloDe({ titulo: '', texto: texto.trim(), protegida: false }) ?? '';

export interface ParaEmpezar {
  /** «Juan 10», o un tema. Lo único que hace falta. */
  readonly sobre: string;
  /** Si no se pone, sale de lo anterior. */
  readonly titulo?: string;
  readonly clase?: ClaseDePredicacion;
  readonly fecha?: string | null;
  readonly hora?: string | null;
  readonly lugar?: string;
  readonly aviso?: number | null;
  readonly minutos?: number | null;
  readonly serie?: string;
}

const conLosPasajes = (
  t: TFunction,
  pasajes: readonly Referencia[],
): Omit<LoDeSiempre, 'titulo'> => ({
  clase: 'predicacion',
  fecha: null,
  hora: null,
  lugar: '',
  pasajes: [...pasajes],
  idea: '',
  bosquejo: '',
  pasos: pasosPorDefecto(t, pasajes.length > 0),
  aviso: null,
});

/**
 * Cómo se llamaría, y si es un pasaje o un tema.
 *
 * «Ju 3» puede ser de Jueces, de Juan o de Judas: mientras no se sepa, es un tema, y en
 * `posibles` van los que puede ser.
 */
export function comoSeLlamaria(
  t: TFunction,
  sobre: string,
): {
  readonly titulo: string;
  readonly pasaje: Referencia | null;
  readonly posibles: readonly Referencia[];
} {
  const tema = sobre.trim();
  const posibles = tema === '' ? [] : referenciasEscritas(t, tema);
  const [pasaje, ...otros] = posibles;
  return pasaje !== undefined && otros.length === 0
    ? {
        titulo: t('predicaciones.empezar.sobre', { pasaje: referenciaLegible(t, pasaje) }),
        pasaje,
        posibles,
      }
    : { titulo: tituloDelTexto(tema), pasaje: null, posibles };
}

/**
 * La que se empieza, lista para guardar. Lanza si no se ha dicho de qué.
 *
 * Si es un pasaje, se llama «Sobre Juan 10» y lo lleva puesto. Si es un tema, se llama como
 * el tema, y lleva los pasajes que nombre.
 */
export function paraEmpezar(
  t: TFunction,
  { sobre, titulo = '', fecha = null, hora = null, aviso = null, ...demas }: ParaEmpezar,
): PredicacionPorGuardar {
  const tema = sobre.trim();
  if (tema === '' && titulo.trim() === '') noVale('sinTema');
  const { titulo: automatico, pasaje } = comoSeLlamaria(t, tema);
  const suyo = titulo.trim() || automatico;
  if (suyo.length > LARGO_DEL_TITULO) noVale('tituloLargo');
  return {
    ...conLosPasajes(t, pasaje === null ? pasajesCitados(t, tema) : [pasaje]),
    ...demas,
    titulo: suyo,
    fecha,
    // Sin día no hay a qué hora, ni de qué avisar.
    hora: fecha === null ? null : hora,
    aviso: fecha === null ? null : aviso,
    // Un tema contado con más palabras de las que caben en un título no se corta: es la idea.
    ...(pasaje !== null || automatico === tema ? {} : laIdea(tema)),
  };
}

/** «El buen pastor», y luego «El buen pastor (2)», «El buen pastor (3)»… */
function tituloDeLaSiguiente(titulo: string): string {
  const [, sinNumero = titulo, numero = '1'] = /^(.+) \((\d{1,3})\)$/.exec(titulo) ?? [];
  const suyo = ` (${Number(numero) + 1})`;
  return `${sinNumero.slice(0, LARGO_DEL_TITULO - suyo.length)}${suyo}`;
}

/**
 * Otra con los bloques que ya no van en esta: de la misma serie, sobre lo mismo y todavía sin
 * día. Lo demás se queda donde estaba.
 */
export const conLoQueSigue = (
  t: TFunction,
  {
    titulo,
    clase,
    lugar,
    pasajes,
    serie,
    minutos,
  }: Pick<Predicacion, 'titulo' | 'clase' | 'lugar' | 'pasajes' | 'serie' | 'minutos'>,
  bloques: readonly Bloque[],
): PredicacionPorGuardar => ({
  ...conLosPasajes(t, pasajes),
  titulo: tituloDeLaSiguiente(titulo),
  clase,
  lugar,
  serie,
  minutos,
  bloques: bloques.map((bloque) => ({ ...bloque, pasajes: [...bloque.pasajes] })),
});

/** Lo que no cabe en una frase va a los apuntes: ahí cabe todo. */
function laIdea(texto: string): Partial<PredicacionPorGuardar> {
  if (texto.length <= LARGO_DE_LA_IDEA) return { idea: texto };
  if (texto.length > LARGO_DE_LOS_APUNTES) noVale('apuntesLargos');
  return { estudio: { ...tallerVacio().estudio, apuntes: texto } };
}

/** «Apuntar solo la idea»: lo que se ocurre en un autobús. Se llama como empieza. */
export function soloLaIdea(t: TFunction, texto: string): PredicacionPorGuardar {
  const escrita = texto.trim();
  if (escrita === '') noVale('sinIdea');
  return {
    ...conLosPasajes(t, pasajesCitados(t, escrita)),
    titulo: tituloDelTexto(escrita),
    ...laIdea(escrita),
  };
}
