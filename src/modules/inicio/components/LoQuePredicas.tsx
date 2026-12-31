// Lo próximo que se va a predicar, y por dónde se va. Sin contar lo que falta ni los días que
// quedan: se dice cuándo es y desde dónde se sigue. Es de esta semana, y basta el nombre del día.
import { useTranslation } from 'react-i18next';

import type { Predicacion } from '@modules/predicaciones/models/predicacion';
import { paradaEnLaQueVa } from '@modules/predicaciones/use-cases/paradas';
import { Fila } from '@shared/components/Fila';
import { diaDesdeHoy } from '@shared/i18n/fechas';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';

export interface PropsLoQuePredicas {
  readonly predicacion: Predicacion;
  readonly hoy: string;
  readonly alAbrir: () => void;
}

export function LoQuePredicas({ predicacion, hoy, alAbrir }: PropsLoQuePredicas) {
  const { t, i18n } = useTranslation();
  const legible = useHoraLegible();
  const { fecha, hora } = predicacion;
  const parada = t(`predicaciones.paradas.${paradaEnLaQueVa(predicacion)}.nombre`);
  const dia = fecha === null ? null : diaDesdeHoy(fecha, i18n.language, hoy);
  const cuando =
    dia === null
      ? null
      : dia.cual === 'otro'
        ? dia.escrito.charAt(0).toLocaleUpperCase(i18n.language) + dia.escrito.slice(1)
        : t(`agenda.cuando.${dia.cual}`);
  return (
    <Fila
      detalleEnElNombre
      icono="predicacion"
      tinte="azul"
      titulo={predicacion.titulo}
      detalle={[
        // Hoy importa la hora. Antes, en una línea, dice más por dónde se va.
        [cuando, dia?.cual === 'hoy' && hora !== null ? legible(hora) : null]
          .filter(Boolean)
          .join(', '),
        t('inicio.vasPor', { parada }),
      ]
        .filter(Boolean)
        .join(' · ')}
      alPulsar={alAbrir}
    />
  );
}
