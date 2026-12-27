import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { fechaLegible } from './fechas';

/** `fechaLegible` en el idioma de la aplicación. */
export function useFechaLegible(): (valor: string) => string {
  const idioma = useTranslation().i18n.language;
  return useCallback((valor: string) => fechaLegible(valor, idioma), [idioma]);
}
