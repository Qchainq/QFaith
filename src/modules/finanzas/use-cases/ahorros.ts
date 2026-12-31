// Cómo va un ahorro: cuánto hay, cuánto falta y cuándo se llega.
import { moverDia } from '@shared/i18n/calendario';
import { diasEnQueCae, diasEntre, proximasVeces } from '@modules/agenda/models/repeticion';

import type { Ahorro } from '../models/finanzas';

export interface ComoVaUnAhorro {
  readonly apartado: number;
  /** Lo que falta. `null` si no tiene objetivo. */
  readonly falta: number | null;
  /** De 0 a 1. `null` si no tiene objetivo. */
  readonly parte: number | null;
  readonly cumplido: boolean;
  /** Cuánto habría que apartar cada vez para llegar a su fecha. `null` si no se sabe o ya pasó. */
  readonly haceFalta: number | null;
  /** Con lo que se aparta ahora, qué día se llega. `null` si no se sabe. */
  readonly llega: string | null;
  /** La fecha que se puso ya pasó, y no se ha llegado. */
  readonly pasoLaFecha: boolean;
}

/** Veces como mucho: a más de treinta años no se le pone día. */
const VECES_COMO_MUCHO = 1600;

export function comoVaElAhorro(
  ahorro: Pick<Ahorro, 'objetivo' | 'fecha' | 'aporte' | 'cuando'>,
  apartado: number,
  hoy: string,
): ComoVaUnAhorro {
  const { objetivo, fecha, aporte, cuando } = ahorro;
  if (objetivo === null || objetivo === 0) {
    return {
      apartado,
      falta: null,
      parte: null,
      cumplido: false,
      haceFalta: null,
      llega: null,
      pasoLaFecha: false,
    };
  }
  const falta = Math.max(0, objetivo - apartado);
  const cumplido = falta === 0;
  const serie = cuando === null ? null : { ...cuando, fecha: cuando.primera };

  let haceFalta: number | null = null;
  if (!cumplido && fecha !== null && fecha > hoy) {
    // Si no se ha dicho cada cuánto, se cuenta por meses.
    const quedan =
      serie === null || serie.repeticion === null
        ? Math.floor((diasEntre(hoy, fecha) / 365) * 12)
        : diasEnQueCae(serie, hoy, fecha).length;
    haceFalta = Math.ceil(falta / Math.max(1, quedan));
  }

  let llega: string | null = null;
  if (!cumplido && aporte !== null && aporte > 0) {
    const veces = Math.ceil(falta / aporte);
    if (veces <= VECES_COMO_MUCHO) {
      if (serie !== null && serie.repeticion !== null) {
        const dias = proximasVeces(serie, hoy, veces);
        llega = dias.length === veces ? (dias.at(-1) ?? null) : null;
      } else if (serie === null) {
        llega = moverDia(hoy, Math.round((veces * 365) / 12));
      }
    }
  }
  return {
    apartado,
    falta,
    parte: Math.min(1, Math.max(0, apartado / objetivo)),
    cumplido,
    haceFalta,
    llega,
    pasoLaFecha: !cumplido && fecha !== null && fecha < hoy,
  };
}
