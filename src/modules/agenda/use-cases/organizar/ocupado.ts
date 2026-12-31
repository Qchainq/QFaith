// A qué horas de un día no se puede quedar con alguien.
//
// Solo cuenta donde se está: una cita, un culto, una predicación, un rato apartado. Un hábito
// o una oración con hora es cuándo se recuerda, no un sitio donde haya que estar. Y de lo que
// es todo el día —un cumpleaños, un ayuno— no se sabe si quita tiempo: no se da por hecho.
import { moverDia } from '@shared/i18n/calendario';

import type { Origen, Renglon } from '../../models/renglon';
import { enMinutos, FIN_DEL_DIA, type Rato } from './ratos';

/** Lo que cae cada día, como lo da `reunirDias`. */
export type Dias = ReadonlyMap<string, readonly Renglon[]>;

export interface Ocupado extends Rato {
  readonly renglon: Renglon;
  /** No se dijo cuándo acaba, y se cuenta con que es una hora. */
  readonly supuesto: boolean;
}

/** Lo que dura algo mientras no se diga otra cosa. */
const LO_QUE_DURA = 60;

const DONDE_SE_ESTA: ReadonlySet<Origen> = new Set(['cita', 'iglesia', 'predicacion', 'ensenanza']);

/** Una noche: de diez a dos. Se apunta en el día en que empieza. */
const acabaAlOtroDia = ({ tramo, hora, horaFin }: Renglon): boolean =>
  tramo === null && hora !== null && horaFin !== null && horaFin < hora;

function suRato(renglon: Renglon): Omit<Ocupado, 'renglon'> | null {
  const { hora, horaFin, tramo, lleva, hecho, de, cancelado } = renglon;
  if (cancelado === true) return null;
  if (de === 'tarea') {
    // Con hora y sin decir cuánto lleva es para acordarse: llamar a las diez no ocupa las diez.
    if (hora === null || lleva === undefined || hecho === true) return null;
    const desde = enMinutos(hora);
    return { desde, hasta: Math.min(FIN_DEL_DIA, desde + lleva), supuesto: false };
  }
  if (!DONDE_SE_ESTA.has(de)) return null;
  if (tramo !== null) {
    // Un retiro ocupa desde que empieza hasta que acaba, con sus noches.
    return {
      desde: hora === null ? 0 : enMinutos(hora),
      hasta: horaFin === null ? FIN_DEL_DIA : enMinutos(horaFin),
      supuesto: false,
    };
  }
  if (hora === null) return null;
  const desde = enMinutos(hora);
  if (acabaAlOtroDia(renglon)) return { desde, hasta: FIN_DEL_DIA, supuesto: false };
  return {
    desde,
    hasta: horaFin === null ? Math.min(FIN_DEL_DIA, desde + LO_QUE_DURA) : enMinutos(horaFin),
    supuesto: horaFin === null,
  };
}

/**
 * Lo que ocupa ese día, en orden. Para saber lo que quedó de la noche anterior, `dias` tiene que
 * llevar también la víspera.
 */
export function loOcupado(dias: Dias, dia: string): readonly Ocupado[] {
  const deAnoche = (dias.get(moverDia(dia, -1)) ?? []).flatMap((renglon) =>
    acabaAlOtroDia(renglon) && DONDE_SE_ESTA.has(renglon.de) && renglon.cancelado !== true
      ? [{ renglon, desde: 0, hasta: enMinutos(renglon.horaFin ?? ''), supuesto: false }]
      : [],
  );
  const deHoy = (dias.get(dia) ?? []).flatMap((renglon) => {
    const rato = suRato(renglon);
    return rato === null ? [] : [{ renglon, ...rato }];
  });
  return [...deAnoche, ...deHoy]
    .filter(({ desde, hasta }) => hasta > desde)
    .sort((uno, otro) => uno.desde - otro.desde || uno.hasta - otro.hasta);
}
