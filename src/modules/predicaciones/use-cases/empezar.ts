// «¿De qué vas a hablar?»: con un pasaje o un tema basta para empezar una.
import type { TFunction } from 'i18next';

import { referenciasEscritas } from '@modules/biblia/use-cases/enlazarPasajes';
import { pasajesCitados } from '@modules/biblia/use-cases/pasajesCitados';
import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';
import { rotuloDe } from '@shared/services/contenido/describirContenido';
import type { ClaseDePredicacion, Paso } from '@shared/services/contenido/lider';
import { LARGO_DE_LOS_APUNTES } from '@shared/services/contenido/predicacion';
import { referenciaLegible } from '@shared/services/contenido/referencia';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';

import {
  LARGO_DE_LA_IDEA,
  LARGO_DEL_TITULO,
  tallerVacio,
  type LoDeSiempre,
  type PredicacionPorGuardar,
} from '../models/predicacion';
import { noVale } from './noVale';

const PASOS_POR_DEFECTO = ['pasaje', 'estudio', 'idea', 'bosquejo', 'repaso'] as const;

/** Se guardan escritos: después son de cada uno. */
export const pasosPorDefecto = (t: TFunction): Paso[] =>
  PASOS_POR_DEFECTO.map((cual) => ({
    id: generarUuid(),
    texto: t(`predicaciones.pasos.porDefecto.${cual}`),
    hecho: false,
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

const conLoVacio = (t: TFunction): Omit<LoDeSiempre, 'titulo'> => ({
  clase: 'predicacion',
  fecha: null,
  hora: null,
  lugar: '',
  pasajes: [],
  idea: '',
  bosquejo: '',
  pasos: pasosPorDefecto(t),
  aviso: null,
});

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
  const [pasaje, ...otros] = tema === '' ? [] : referenciasEscritas(t, tema);
  // «Juan 1» puede ser el evangelio o la carta: si no se sabe cuál, se queda como tema.
  const esUnPasaje = pasaje !== undefined && otros.length === 0;
  const automatico = esUnPasaje
    ? t('predicaciones.empezar.sobre', { pasaje: referenciaLegible(t, pasaje) })
    : tituloDelTexto(tema);
  const suyo = titulo.trim() || automatico;
  if (suyo.length > LARGO_DEL_TITULO) noVale('tituloLargo');
  return {
    ...conLoVacio(t),
    ...demas,
    titulo: suyo,
    fecha,
    // Sin día no hay a qué hora, ni de qué avisar.
    hora: fecha === null ? null : hora,
    aviso: fecha === null ? null : aviso,
    pasajes: esUnPasaje ? [pasaje] : [...pasajesCitados(t, tema)],
    // Un tema contado con más palabras de las que caben en un título no se corta: es la idea.
    ...(esUnPasaje || automatico === tema ? {} : laIdea(tema)),
  };
}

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
    ...conLoVacio(t),
    titulo: tituloDelTexto(escrita),
    pasajes: [...pasajesCitados(t, escrita)],
    ...laIdea(escrita),
  };
}
