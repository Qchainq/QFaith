// Cómo se dice un plan en palabras: qué días, de cuánto y hasta cuándo. Igual en la lista, al
// crearlo, por dentro y al ajustarlo.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { escrituraDelCalendario, moverDia } from '@shared/i18n/calendario';
import { enumerar } from '@shared/i18n/enumerar';
import { diaDeLaSemanaLegible, diaDesdeHoy, fechaLegible } from '@shared/i18n/fechas';

import type { Plazo } from '../models/calendarioDelPlan';
import type { Propuesta } from '../use-cases/proponerPlan';

const LA_SEMANA_ENTERA = 7;
/** Con dos seguidos se dice «lunes y martes». */
const PARA_UN_TRAMO = 3;
const CASI_UN_ANO = 330;

export interface FrasesDelPlan {
  /** «Hoy», «Mañana», «El lunes», «El 14 de enero». */
  readonly cuando: (dia: string) => string;
  /** En una lista, donde los días van seguidos: «Hoy», «Mañana», «Martes, 5 de enero». */
  readonly enLista: (dia: string) => string;
  /** «todos los días», «de lunes a viernes», «lunes y miércoles». */
  readonly queDias: (dias: readonly number[]) => string;
  /** «6 meses». De una fecha y de un tanto al día no hay ficha que escribir. */
  readonly plazo: (plazo: Plazo) => string;
  /** «Unos 3 capítulos · 15 min cada día». */
  readonly cuanto: (propuesta: Propuesta, dias: readonly number[]) => string;
  /** «Terminas hacia el 29 de diciembre de 2027». */
  readonly termina: (dia: string) => string;
}

export function useFrasesDelPlan(hoy: string): FrasesDelPlan {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language;
  return useMemo(() => {
    const { diaEnFrase } = escrituraDelCalendario(idioma);
    return {
      cuando: (dia) => {
        const visto = diaDesdeHoy(dia, idioma, hoy);
        return visto.cual === 'otro'
          ? t('calendario.eseDia', { dia: visto.escrito })
          : t(`calendario.desdeHoy.${visto.cual}`);
      },
      enLista: (dia) => {
        const visto = diaDesdeHoy(dia, idioma, hoy);
        if (visto.cual !== 'otro') return t(`calendario.desdeHoy.${visto.cual}`);
        // Más allá podría ser el mismo día de otro año.
        return dia < moverDia(hoy, CASI_UN_ANO)
          ? diaDeLaSemanaLegible(dia, idioma)
          : fechaLegible(dia, idioma);
      },
      queDias: (dias) => {
        const suyos = [...new Set(dias)].sort((a, b) => a - b);
        const [primero, ultimo] = [suyos[0], suyos.at(-1)];
        if (primero === undefined || ultimo === undefined) return '';
        if (suyos.length === LA_SEMANA_ENTERA) return t('planes.propio.queDias.todos');
        return suyos.length >= PARA_UN_TRAMO && ultimo - primero === suyos.length - 1
          ? t('planes.propio.queDias.tramo', {
              desde: diaEnFrase(primero),
              hasta: diaEnFrase(ultimo),
            })
          : enumerar(suyos.map(diaEnFrase), idioma);
      },
      plazo: (plazo) =>
        plazo.clase === 'hasta' || plazo.clase === 'alDia'
          ? ''
          : t(`planes.propio.plazo.${plazo.clase}`, { count: plazo.cuantos }),
      cuanto: ({ capitulosAlDia, minutosAlDia }, dias) =>
        t(`planes.propio.vista.${dias.length === LA_SEMANA_ENTERA ? 'cadaDia' : 'cadaVez'}`, {
          count: capitulosAlDia,
          minutos: minutosAlDia,
        }),
      termina: (dia) => t('planes.propio.vista.termina', { dia: fechaLegible(dia, idioma) }),
    };
  }, [t, idioma, hoy]);
}
