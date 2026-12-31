// De qué color es cada cosa de la agenda, y cómo se dicen su día y su hora. El color va
// siempre con su nombre al lado: él solo no se lo dice a todo el mundo.
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { moverDia } from '@shared/i18n/calendario';
import { enumerar } from '@shared/i18n/enumerar';
import {
  diaDeLaSemanaEnFrase,
  diaDeLaSemanaLegible,
  diaDesdeHoy,
  diaEnFrase,
  fechaBreve,
} from '@shared/i18n/fechas';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import type { NombreTinte } from '@shared/theme/tokens';

import type { Origen, Renglon } from '../models/renglon';

export const TINTE_DE: Readonly<Record<Origen, NombreTinte>> = {
  cita: 'azul',
  tarea: 'dorado',
  habito: 'oliva',
  lectura: 'oliva',
  oracion: 'arcilla',
  // Es algo por hacer, venga de donde venga.
  sermon: 'dorado',
  iglesia: 'marino',
  cumple: 'arcilla',
  predicacion: 'azul',
  ensenanza: 'azul',
  paso: 'dorado',
  pago: 'oliva',
};

type DeQueHora = Pick<Renglon, 'hora' | 'horaFin'>;

/** «10:30 – 11:30». Sin hora de acabar, la de empezar; sin ninguna, `null`. */
export function useDeQueHoraAQueHora(): (de: DeQueHora) => string | null {
  const { t } = useTranslation();
  const legible = useHoraLegible();
  return useCallback(
    ({ hora, horaFin }) => {
      const acaba = horaFin === null ? null : legible(horaFin);
      if (hora === null) return acaba === null ? null : t('agenda.hasta', { hora: acaba });
      return acaba === null
        ? legible(hora)
        : t('agenda.deHasta', { hora: legible(hora), horaFin: acaba });
    },
    [t, legible],
  );
}

/** «Hoy, 29 de diciembre». Los demás, por su nombre: «Viernes, 1 de enero». */
export function useTituloDelDia(hoy: string): (dia: string) => string {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language;
  return (dia) => {
    const cual = dia === hoy ? 'hoy' : dia === moverDia(hoy, 1) ? 'manana' : null;
    return cual === null
      ? diaDeLaSemanaLegible(dia, idioma)
      : t(`agenda.dias.${cual}`, { dia: fechaBreve(dia, idioma, hoy) });
  };
}

/** Para cuándo es algo por hacer: «Mañana, 20:00», «El sábado». Sin día, `null`. */
/** Un día en medio de una frase: «hoy», «el jueves». */
export function useDiaEnMedio(hoy: string): (dia: string) => string {
  const { t, i18n } = useTranslation();
  return (dia) => {
    const visto = diaEnFrase(dia, i18n.language, hoy);
    const partes = { dia: visto.cual === 'otro' ? visto.escrito : '' };
    const suelto = t(`agenda.cuando.${visto.cual}`, partes);
    // En inglés empieza por el nombre del día, que lleva mayúscula también ahí.
    return partes.dia !== '' && suelto.startsWith(partes.dia)
      ? suelto
      : suelto.charAt(0).toLocaleLowerCase(i18n.language) + suelto.slice(1);
  };
}

export function useParaCuando(
  hoy: string,
): (renglon: Pick<Renglon, 'dia' | 'hora'>) => string | null {
  const { t, i18n } = useTranslation();
  const legible = useHoraLegible();
  return ({ dia, hora }) => {
    if (dia === '') return null;
    const visto = diaDesdeHoy(dia, i18n.language, hoy);
    const partes = { dia: visto.cual === 'otro' ? visto.escrito : '' };
    return hora === null
      ? t(`agenda.cuando.${visto.cual}`, partes)
      : t(`recordatorio.unica.${visto.cual}`, { ...partes, hora: legible(hora) });
  };
}

/** Dentro de una frase: «para mañana», «para el viernes 8 de enero». */
export function useParaElDia(hoy: string): (dia: string) => string {
  const { t, i18n } = useTranslation();
  return (dia) => {
    if (dia === hoy) return t('agenda.encuentro.para.hoy');
    if (dia === moverDia(hoy, 1)) return t('agenda.encuentro.para.manana');
    const [semana = '', suDia = ''] = diaDeLaSemanaEnFrase(dia, i18n.language).split(', ');
    return t('agenda.encuentro.para.otro', { semana, dia: suDia });
  };
}

/** Cómo se llama lo de una vez. Una charla que no estaba apuntada, por con quién fue. */
export function useTituloDeEncuentro(): (de: {
  readonly titulo: string;
  readonly personas: readonly string[];
}) => string {
  const { t, i18n } = useTranslation();
  return ({ titulo, personas }) => {
    if (titulo !== '') return titulo;
    return personas.length === 0
      ? t('agenda.encuentro.charla')
      : t('agenda.encuentro.charlaCon', { quien: enumerar(personas, i18n.language) });
  };
}
