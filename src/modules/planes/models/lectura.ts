// Una lectura por dentro: `GEN 1-3|MAT 1` son Génesis 1, 2 y 3 y Mateo 1.
//
// Se guarda en corto porque un plan de un año lleva 365, y viaja entero cada vez que se lee.
// Aquí se abre, se vuelve a cerrar, y se dice en palabras.
import type { TFunction } from 'i18next';

import {
  nombreDeLibro,
  tituloDeCapitulo,
  type Referencia,
} from '@shared/services/contenido/referencia';

import { PESOS } from './pesos';

/** Unos capítulos seguidos de un libro, los dos incluidos. */
export interface Trozo {
  readonly libro: string;
  readonly desde: number;
  readonly hasta: number;
}

/** Los que tiene un libro. Ninguno si no se conoce. */
export const capitulosDelLibro = (libro: string): number => PESOS.get(libro)?.length ?? 0;

/** Cómo se nombra un capítulo dentro de los datos: `GEN 1`. */
export const claveDeCapitulo = (libro: string, capitulo: number): string => `${libro} ${capitulo}`;

export function capituloDeClave(clave: string): {
  readonly libro: string;
  readonly capitulo: number;
} {
  const [libro = '', capitulo = ''] = clave.split(' ');
  return { libro, capitulo: Number(capitulo) };
}

export function trozosDe(lectura: string): readonly Trozo[] {
  return lectura.split('|').map((escrito) => {
    const [libro = '', capitulos = ''] = escrito.split(' ');
    const [desde = '', hasta = desde] = capitulos.split('-');
    return { libro, desde: Number(desde), hasta: Number(hasta) };
  });
}

/** Sus capítulos, uno a uno y en orden: `GEN 1`, `GEN 2`, `GEN 3`, `MAT 1`. */
export const capitulosDe = (lectura: string): readonly string[] =>
  trozosDe(lectura).flatMap(({ libro, desde, hasta }) =>
    Array.from({ length: Math.max(0, hasta - desde + 1) }, (_, i) =>
      claveDeCapitulo(libro, desde + i),
    ),
  );

/** Al revés: unos capítulos, juntando los que van seguidos. */
export function escribirLectura(capitulos: readonly string[]): string {
  const trozos: { readonly libro: string; readonly desde: number; hasta: number }[] = [];
  for (const clave of capitulos) {
    const { libro, capitulo } = capituloDeClave(clave);
    const ultimo = trozos.at(-1);
    if (ultimo?.libro === libro && ultimo.hasta + 1 === capitulo) ultimo.hasta = capitulo;
    else trozos.push({ libro, desde: capitulo, hasta: capitulo });
  }
  return trozos
    .map(({ libro, desde, hasta }) => `${libro} ${desde === hasta ? desde : `${desde}-${hasta}`}`)
    .join('|');
}

/** Un pasaje por capítulo, como los entiende la Biblia de la aplicación. */
export const referenciasDeLectura = (lectura: string): readonly Referencia[] =>
  capitulosDe(lectura).map((clave) => ({
    ...capituloDeClave(clave),
    versiculoInicio: null,
    versiculoFin: null,
  }));

/**
 * «Génesis 1–3 · Mateo 1», o «Genesis 1–3 · Matthew 1» en inglés.
 *
 * Un solo capítulo se cita como lo cita cualquiera: «Salmo 23», y no «Salmos 23».
 */
export const textoDeLectura = (t: TFunction, lectura: string): string =>
  trozosDe(lectura)
    .map(({ libro, desde, hasta }) =>
      desde === hasta
        ? tituloDeCapitulo(t, { libro, capitulo: desde })
        : t('planes.lectura.variosCapitulos', { libro: nombreDeLibro(t, libro), desde, hasta }),
    )
    .join(' · ');

// ── Cuánto se tarda ──────────────────────────────────────────────────────

/**
 * Leyendo despacio, que es como se lee la Biblia. Quien va más deprisa acaba antes, y no pasa
 * nada; al revés, un «8 min» que son quince quita las ganas.
 */
const PALABRAS_POR_MINUTO = 200;

/** Palabras del capítulo, en decenas. De un libro que no se conoce, lo de uno corriente. */
export const pesoDe = (clave: string): number => {
  const { libro, capitulo } = capituloDeClave(clave);
  return PESOS.get(libro)?.[capitulo - 1] ?? 60;
};

const enMinutos = (decenas: number): number => (decenas * 10) / PALABRAS_POR_MINUTO;

/** Sin decir lo que no se sabe: de «12 min» sí, de «47 min» no; se dice «45». */
export function redondearMinutos(minutos: number): number {
  const cada = minutos < 20 ? 1 : 5;
  return Math.max(1, Math.round(minutos / cada) * cada);
}

/** Cuántos minutos son, ya redondeados para decirlos. */
export const minutosDe = (capitulos: readonly string[]): number =>
  redondearMinutos(enMinutos(capitulos.reduce((suma, clave) => suma + pesoDe(clave), 0)));

/**
 * Lo que suman los minutos que se dicen de cada uno. Cada capítulo se redondea por su cuenta, y
 * quien ve «3 min» y «4 min» espera siete en total, aunque sin redondear fueran seis y pico.
 */
export const minutosUnoAUno = (capitulos: readonly string[]): number =>
  redondearMinutos(capitulos.reduce((suma, clave) => suma + minutosDe([clave]), 0));

export const minutosDeLectura = (lectura: string): number => minutosUnoAUno(capitulosDe(lectura));

/** Las horas, contadas de media en media: nadie dice «185 minutos». */
const enMediasHoras = (minutos: number): { readonly count: number; readonly yMedia: boolean } => {
  const medias = Math.round(minutos / 30);
  return { count: Math.floor(medias / 2), yMedia: medias % 2 === 1 };
};

/** «8 min», «3 h», «3 h y media». Para ir dentro de otra frase. */
export function tiempoEnCorto(t: TFunction, minutos: number): string {
  if (minutos < 60) return t('planes.propio.lectura.minutos', { count: minutos });
  const { count, yMedia } = enMediasHoras(minutos);
  return t(yMedia ? 'planes.propio.lectura.horasYMedia' : 'planes.propio.lectura.horas', { count });
}

/** «Unos 8 minutos», «Unas 3 horas y media». */
export function tiempoEnFrase(t: TFunction, minutos: number): string {
  if (minutos < 60) return t('planes.lectura.minutos', { count: minutos });
  const { count, yMedia } = enMediasHoras(minutos);
  return t(yMedia ? 'planes.lectura.horasYMedia' : 'planes.lectura.horas', { count });
}

/** Lo que lleva de media cada una de estas. */
export function minutosDeMedia(lecturas: readonly string[]): number {
  if (lecturas.length === 0) return 0;
  const todas = lecturas.flatMap(capitulosDe).reduce((suma, clave) => suma + pesoDe(clave), 0);
  return redondearMinutos(enMinutos(todas / lecturas.length));
}

// ── Por dónde se va de una ───────────────────────────────────────────────

/** Se calcula en `use-cases/porDondeVa.ts`. */
export interface PorDondeVa {
  /** El capítulo que toca, como lo abre la Biblia. */
  readonly pasaje: Referencia;
  /** Ya se ha leído alguno, y queda alguno: se va por la mitad. */
  readonly aMedias: boolean;
  /** Están todos leídos, y aún no se ha dado por leída. */
  readonly acabada: boolean;
  /** Lo que se tarda en lo que queda, ya redondeado. */
  readonly minutos: number;
}
