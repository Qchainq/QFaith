// La hora en el idioma de la aplicación y en el formato del teléfono.
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { horaLegible } from './horas';

export function useHoraLegible(corta = false): (hora: string) => string {
  const { i18n } = useTranslation();
  return useCallback((hora) => horaLegible(hora, i18n.language, corta), [i18n.language, corta]);
}
