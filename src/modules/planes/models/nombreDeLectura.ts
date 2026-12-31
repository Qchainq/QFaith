// Cómo se llama una lectura, sea de un plan a medida o del catálogo.
import type { TFunction } from 'i18next';

import { enumerar } from '@shared/i18n/enumerar';
import { referenciaLegible, tituloDeCapitulo } from '@shared/services/contenido/referencia';

import { minutosDeLectura, tiempoEnFrase, type PorDondeVa } from './lectura';
import { comoReferencia, type DiaPlan, type Plan } from './plan';

const pasajesDe = (t: TFunction, idioma: string, { referencias }: DiaPlan): string =>
  enumerar(
    referencias.map((una) => referenciaLegible(t, comoReferencia(una))),
    idioma,
  );

/** «Génesis 1–3». En los del catálogo, su título, y sin él lo que se lee. */
export const nombreDeLectura = (t: TFunction, idioma: string, dia: DiaPlan): string =>
  dia.titulo === '' ? pasajesDe(t, idioma, dia) : dia.titulo;

/** «Vas por Mateo 2 · Unos 7 minutos». */
export const dichoPorDondeVa = (t: TFunction, { pasaje, minutos }: PorDondeVa): string =>
  [
    t('planes.propio.plan.vasPor', { capitulo: tituloDeCapitulo(t, pasaje) }),
    tiempoEnFrase(t, minutos),
  ].join(' · ');

/** El nombre de un plan, en grande: al partirse, el «1» de «1 año» no se queda solo arriba. */
export const tituloDePlan = (titulo: string): string =>
  titulo.replace(/ (\d+) (\S+)$/, ' $1\u00a0$2');

/** «21 días · 10 min · Principiante». De los que publican otros solo se saben los días. */
export const fichaEnFrase = (t: TFunction, { dias, guia }: Plan): string =>
  [
    t('planes.duracion', { count: dias }),
    ...(guia === undefined
      ? []
      : [
          t('planes.propio.lectura.minutos', { count: guia.minutos }),
          t(`planes.niveles.${guia.nivel}`),
        ]),
  ].join(' · ');

/**
 * Lo que se dice debajo. En uno a medida el nombre ya dice qué capítulos son: queda lo que se
 * tarda. En uno del catálogo, qué se lee. Vacío si no hay más que decir.
 *
 * A medio leer, por dónde se va y lo que se tarda en lo que queda.
 */
export function detalleDeLectura(
  t: TFunction,
  idioma: string,
  dia: DiaPlan,
  va: PorDondeVa | null = null,
): string {
  if (va?.aMedias === true) return dichoPorDondeVa(t, va);
  if (dia.lectura !== undefined) {
    return tiempoEnFrase(t, minutosDeLectura(dia.lectura));
  }
  return dia.titulo === '' ? '' : pasajesDe(t, idioma, dia);
}
