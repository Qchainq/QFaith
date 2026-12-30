// Cuándo es un evento, en una línea y en el día del teléfono.
import { useTranslation } from 'react-i18next';

import { moverDia } from '@shared/i18n/calendario';
import { diaDe, diaDeLaSemanaLegible } from '@shared/i18n/fechas';
import { horaDe } from '@shared/i18n/horas';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import type { DatosDeEvento } from '@shared/services/supabase/repositorioOrganizarIglesia';

/** «Domingo, 10 de enero, 18:00 – 20:00». Lejos, con su año. */
export function useCuandoEs(): (evento: Pick<DatosDeEvento, 'comienzaEn' | 'terminaEn'>) => string {
  const { t, i18n } = useTranslation();
  const legible = useFechaLegible();
  const hora = useHoraLegible();
  return ({ comienzaEn, terminaEn }) => {
    const dia = diaDe(comienzaEn);
    const hoy = diaDe(new Date().toISOString());
    // El año solo hace falta cuando el día ya no basta para saber de cuál se habla.
    const lejos = dia > moverDia(hoy, 300) || dia < moverDia(hoy, -300);
    const escrito = `${lejos ? legible(dia) : diaDeLaSemanaLegible(dia, i18n.language)}, ${hora(
      horaDe(comienzaEn),
    )}`;
    if (terminaEn === null) return escrito;
    const ultimo = diaDe(terminaEn);
    const acaba = hora(horaDe(terminaEn));
    return ultimo === dia || (ultimo === moverDia(dia, 1) && horaDe(terminaEn) <= '12:00')
      ? `${escrito} – ${acaba}`
      : t('iglesia.evento.hasta', { cuando: escrito, fecha: legible(ultimo) });
  };
}
