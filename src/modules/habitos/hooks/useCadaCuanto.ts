// Cada cuánto se hace un hábito, dicho entero: «Cada lunes y jueves, 07:30». Con «Cada
// semana» a secas no se sabe si toca hoy.
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { repeticionDeHabito } from '@modules/notificaciones/use-cases/recordatoriosDeHabitos';
import { escrituraDelCalendario } from '@shared/i18n/calendario';
import { enumerar } from '@shared/i18n/enumerar';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import { sonTodos } from '@shared/services/notificaciones/aviso';

import type { Habito } from '../models/habito';

/** `conHora` es a la que avisa, si avisa: en la lista, para saber de un vistazo cuándo toca. */
export function useCadaCuanto(): (habito: Habito, conHora?: boolean) => string {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language;
  const legible = useHoraLegible();
  const { diaEnFrase } = useMemo(() => escrituraDelCalendario(idioma), [idioma]);
  return useCallback(
    (habito, conHora = false) => {
      const repeticion = repeticionDeHabito(habito);
      const hora = conHora && habito.recordatorioActivo ? habito.horaRecordatorio : null;
      const cuando = (() => {
        switch (repeticion.tipo) {
          case 'mensual':
            // El día es el del aviso. Sin él, una vez al mes es cualquier día: nadie eligió uno.
            return hora === null
              ? t('habitos.frecuencias.monthly')
              : t('habitos.cadaMes', { dia: repeticion.dia });
          case 'semanal':
            return sonTodos(repeticion.dias)
              ? t('habitos.frecuencias.daily')
              : t('habitos.cada', { dias: enumerar(repeticion.dias.map(diaEnFrase), idioma) });
          case 'diaria':
            return t(`habitos.frecuencias.${habito.frecuencia}`);
        }
      })();
      return hora === null ? cuando : t('habitos.cadaConHora', { cuando, hora: legible(hora) });
    },
    [t, idioma, legible, diaEnFrase],
  );
}
