// Cómo se llama una lectura, sea de un plan a medida o del catálogo.
import type { TFunction } from 'i18next';

import { enumerar } from '@shared/i18n/enumerar';
import { referenciaLegible } from '@shared/services/contenido/referencia';

import { minutosDeLectura } from './lectura';
import { comoReferencia, type DiaPlan } from './plan';

const pasajesDe = (t: TFunction, idioma: string, { referencias }: DiaPlan): string =>
  enumerar(
    referencias.map((una) => referenciaLegible(t, comoReferencia(una))),
    idioma,
  );

/** «Génesis 1–3». En los del catálogo, su título, y sin él lo que se lee. */
export const nombreDeLectura = (t: TFunction, idioma: string, dia: DiaPlan): string =>
  dia.titulo === '' ? pasajesDe(t, idioma, dia) : dia.titulo;

/**
 * Lo que se dice debajo. En uno a medida el nombre ya dice qué capítulos son: queda lo que se
 * tarda. En uno del catálogo, qué se lee. Vacío si no hay más que decir.
 */
export function detalleDeLectura(t: TFunction, idioma: string, dia: DiaPlan): string {
  if (dia.lectura !== undefined) {
    return t('planes.lectura.minutos', { count: minutosDeLectura(dia.lectura) });
  }
  return dia.titulo === '' ? '' : pasajesDe(t, idioma, dia);
}
