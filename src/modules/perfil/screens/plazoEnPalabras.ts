import type { TFunction } from 'i18next';

/** El plazo de bloqueo tal y como se lee: se nombra igual donde se elige y donde se decide. */
export function plazoEnPalabras(segundos: number, t: TFunction): string {
  if (segundos === 0) return t('perfil.bloqueo.sinEspera');
  if (segundos % 60 === 0) return t('perfil.bloqueo.minutos', { count: segundos / 60 });
  return t('perfil.bloqueo.segundos', { count: segundos });
}

/** Lo mismo donde van cinco en una línea. */
export function plazoCorto(segundos: number, t: TFunction): string {
  if (segundos === 0) return t('perfil.bloqueo.corto.nunca');
  if (segundos % 60 === 0) return t('perfil.bloqueo.corto.minutos', { count: segundos / 60 });
  return t('perfil.bloqueo.corto.segundos', { count: segundos });
}
