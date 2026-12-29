// Cómo se dice en Inicio lo próximo que hay.
import type { TFunction } from 'i18next';

import type { Renglon } from '@modules/agenda/models/renglon';
import { loSiguiente } from '@modules/agenda/use-cases/reunirDias';
import { aHora, aMinutoDelDia } from '@shared/services/notificaciones/programacion';

export interface Siguiente {
  readonly renglon: Renglon;
  /** Cuánto falta. */
  readonly minutos: number;
}

/** Lo próximo de hoy que tiene hora, o `null` si ya no queda nada. */
export function siguienteDe(deHoy: readonly Renglon[], ahora: Date): Siguiente | null {
  const minuto = ahora.getHours() * 60 + ahora.getMinutes();
  const renglon = loSiguiente(deHoy, aHora(minuto));
  if (renglon === null) return null;
  const suyo = aMinutoDelDia(renglon.hora ?? '');
  return suyo === null ? null : { renglon, minutos: suyo - minuto };
}

const UNA_HORA = 60;

/** «En 50 minutos». Con más de una hora dice cuál es: contarla obligaría a hacer la suma. */
export function cuantoFalta(t: TFunction, { renglon, minutos }: Siguiente): string {
  if (minutos === 0) return t('inicio.ahora');
  return minutos < UNA_HORA
    ? t('inicio.enMinutos', { count: minutos })
    : t('inicio.aLas', { hora: renglon.hora ?? '' });
}
