// Un día como se dice: «Hoy», «Ayer», «Lunes», «3 de agosto».
import { useTranslation } from 'react-i18next';

import { diaDesdeHoy, diaEnFrase } from '@shared/i18n/fechas';

import { useEnFinanzas } from '../services/contextoFinanzas';

export interface DiaDicho {
  /** Encabeza una línea. */
  readonly suelto: (dia: string) => string;
  /** Sigue una frase: «hoy», «ayer», «el 3 de agosto». */
  readonly enFrase: (dia: string) => string;
}

export function useDiaDicho(): DiaDicho {
  const { t, i18n } = useTranslation();
  const { hoy } = useEnFinanzas();
  const idioma = i18n.language;
  return {
    suelto: (dia) => {
      const visto = diaDesdeHoy(dia, idioma, hoy);
      if (visto.cual !== 'otro') return t(`calendario.desdeHoy.${visto.cual}`);
      return visto.escrito.charAt(0).toLocaleUpperCase(idioma) + visto.escrito.slice(1);
    },
    enFrase: (dia) => {
      const visto = diaEnFrase(dia, idioma, hoy);
      return visto.cual === 'otro'
        ? t('finanzas.elDia', { dia: visto.escrito })
        : t(`calendario.desdeHoy.${visto.cual}`).toLocaleLowerCase(idioma);
    },
  };
}
