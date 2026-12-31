// Cómo se escribe lo que se tiene con alguien, y cuándo es.
import { useTranslation } from 'react-i18next';

import { diaDesdeHoy, fechaBreve, type DiaDesdeHoy } from '@shared/i18n/fechas';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';

import type { LoQueSeDice } from '../use-cases/loQueViene';

interface Cuando {
  readonly cual: DiaDesdeHoy['cual'];
  /** Solo si no es hoy, mañana ni ayer. */
  readonly dia: string;
}

function verDia(dia: string, idioma: string, hoy: string): Cuando {
  const visto = diaDesdeHoy(dia, idioma, hoy);
  if (visto.cual !== 'otro') return { cual: visto.cual, dia: '' };
  // De lo que ya pasó, la fecha: «el sábado» parecería el que viene.
  return { cual: 'otro', dia: dia < hoy ? fechaBreve(dia, idioma, hoy) : visto.escrito };
}

/** «Mañana», «El sábado, 17:00», «El 12 de diciembre». */
export function useCuando(hoy: string): (dia: string, hora?: string | null) => string {
  const { t, i18n } = useTranslation();
  const legible = useHoraLegible();
  return (dia, hora = null) => {
    const { cual, ...partes } = verDia(dia, i18n.language, hoy);
    const escrito = t(`personas.cuando.${cual}`, partes);
    return hora === null
      ? escrito
      : t('personas.cuando.conHora', { cuando: escrito, hora: legible(hora) });
  };
}

/** «1:00 p. m.» se dice «a la 1:00»; las demás, «a las 5:00». */
export const ES_LA_UNA = /^0?1:/;

/** La línea de alguien en la lista: «Mañana, café a las 17:00». */
export function useLoQueSeDice(hoy: string): (dice: LoQueSeDice) => string {
  const { t, i18n } = useTranslation();
  const legible = useHoraLegible();
  const cuando = useCuando(hoy);
  return (dice) => {
    if (dice.que !== 'cita') {
      const { cual, dia } = verDia(dice.dia, i18n.language, hoy);
      return t(`personas.${dice.que}.${cual}`, { dia });
    }
    const partes = { cuando: cuando(dice.dia), titulo: dice.titulo };
    if (dice.hora === null) return t('personas.cita.sinHora', partes);
    const hora = legible(dice.hora);
    return t(ES_LA_UNA.test(hora) ? 'personas.cita.aLaUna' : 'personas.cita.aLas', {
      ...partes,
      hora,
    });
  };
}
