// De qué va la oración que se propone hoy: la misma que en «Tu camino de hoy».
import { temaDelDia, type TemaDeOracion } from '../models/guiada';
import { usePulsoDeHoy } from '@modules/pulso/hooks/usePulso';
import { fechaDeHoy, type EstadoPulso } from '@modules/pulso/models/pulso';
import { diaDeLaSemanaDe } from '@shared/i18n/calendario';

export interface OracionDeHoy {
  readonly tema: TemaDeOracion;
  /** Lo que ha respondido hoy al corazón, si es de lo que se ora. */
  readonly estado: EstadoPulso | null;
}

/** Quien ya ha dicho cómo está ora desde ahí. Los demás, lo que toque ese día de la semana. */
export function useOracionDeHoy(): OracionDeHoy {
  const hoy = fechaDeHoy();
  const estado = usePulsoDeHoy(hoy).data?.estado ?? null;
  return { tema: estado === null ? temaDelDia(diaDeLaSemanaDe(hoy)) : 'comoEstas', estado };
}
