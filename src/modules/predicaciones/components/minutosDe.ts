// Lo que dura una parte, dicho igual en su tarjeta, en el ensayo y en el índice del púlpito.
import { useTranslation } from 'react-i18next';

import { minutosLegibles } from '@shared/i18n/minutos';

import { duracionDe, enMinutos, type LoQueDura } from '../use-cases/duracion';

/** «6 min», o «unos 4 min» si sale de lo escrito. Vacío si no hay ni una cosa ni la otra. */
export function useMinutosDe(): (parte: LoQueDura) => string {
  const { t } = useTranslation();
  return (parte) => {
    const { segundos, calculada } = duracionDe(parte);
    if (segundos === 0) return '';
    return calculada
      ? t('predicaciones.porBloques.minutosCalculados', { count: enMinutos(segundos) })
      : minutosLegibles(t, segundos / 60);
  };
}
