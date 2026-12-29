// Un instante que ya pasó, visto desde hoy: «Hoy, 9:41», «Ayer, 20:10», «El sábado, 18:00».
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { diaDe, diaDesdeHoy, type DiaDesdeHoy } from './fechas';
import { horaDe } from './horas';
import { useHoraLegible } from './useHoraLegible';

export interface Momento {
  /** Un reloj adelantado puede dar uno de mañana: se dice con su fecha. */
  readonly cual: Exclude<DiaDesdeHoy['cual'], 'manana'>;
  /** Lo que hace falta para escribirlo en cualquier frase. */
  readonly partes: { readonly dia: string; readonly hora: string };
}

export function useMomentoLegible(ahora?: Date) {
  const { t, i18n } = useTranslation();
  const legible = useHoraLegible();
  const hoy = diaDe((ahora ?? new Date()).toISOString());

  const momento = useCallback(
    (instante: string): Momento => {
      const dia = diaDesdeHoy(diaDe(instante), i18n.language, hoy);
      const hora = legible(horaDe(instante));
      if (dia.cual === 'otro') return { cual: 'otro', partes: { dia: dia.escrito, hora } };
      return { cual: dia.cual === 'manana' ? 'hoy' : dia.cual, partes: { dia: '', hora } };
    },
    [i18n.language, hoy, legible],
  );
  const suelto = useCallback(
    (instante: string): string => {
      const { cual, partes } = momento(instante);
      return t(`recordatorio.unica.${cual}`, { ...partes });
    },
    [momento, t],
  );
  return { momento, suelto };
}
