// Los últimos siete días en media línea, para la fila del Perfil.
import type { TFunction } from 'i18next';

import { enumerar } from '@shared/i18n/enumerar';

import type { Cuenta } from '../models/progreso';

/** Más de dos no caben, y el resto se ve al entrar. */
const CABEN = 2;

export function progresoEnBreve(
  cuentas: readonly Cuenta[] | undefined,
  t: TFunction,
  idioma: string,
): string {
  if (cuentas === undefined || cuentas.length === 0) return t('progreso.sinNada');
  const partes = cuentas
    .slice(0, CABEN)
    .map(({ que, veces }) => t(`progreso.breve.${que}`, { count: veces }));
  if (cuentas.length > CABEN) partes.push(t('progreso.breve.mas'));
  return t('progreso.enSieteDias', { lista: enumerar(partes, idioma) });
}
