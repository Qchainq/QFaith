// Cuándo se leyó, igual en la portada que en el historial: «Hoy», «Ayer», «Sábado», y más
// lejos la fecha. Los días son los del teléfono de quien lee.
import { useTranslation } from 'react-i18next';

import { diaDe, diaDesdeHoy } from '@shared/i18n/fechas';

/** `dia` es AAAA-MM-DD. */
export function useNombreDelDia(): (dia: string) => string {
  const { t, i18n } = useTranslation();
  const hoy = diaDe(new Date().toISOString());
  return (dia) => {
    const desdeHoy = diaDesdeHoy(dia, i18n.language, hoy);
    if (desdeHoy.cual === 'otro') {
      const { escrito } = desdeHoy;
      return escrito.charAt(0).toLocaleUpperCase(i18n.language) + escrito.slice(1);
    }
    // «Mañana» solo sale si se ha atrasado el reloj del teléfono.
    return t(desdeHoy.cual === 'ayer' ? 'biblia.historial.ayer' : 'biblia.historial.hoy');
  };
}
