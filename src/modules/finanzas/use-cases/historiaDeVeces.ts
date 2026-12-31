// Lo que ha pasado con algo que vuelve: qué veces se pagaron, cuáles no hubo, cuál quedó atrás y
// cuál es la próxima.
import { moverDia } from '@shared/i18n/calendario';
import { diasEnQueCae } from '@modules/agenda/models/repeticion';

import type { Cuando, Finanzas, Movimiento } from '../models/finanzas';
import type { Libro } from './libro';
import { compromisosDe, pagosHechos, vecesDe, type Compromiso, type Vez } from './pagos';

/** Lo de alguien, por su identificador. También si está en pausa: se sigue pudiendo mirar. */
export function compromisoDe(
  finanzas: Pick<Finanzas, 'fijos' | 'deudas' | 'ahorros'>,
  libro: Pick<Libro, 'deudas' | 'ahorros'>,
  id: string,
): Compromiso | null {
  const fijos = finanzas.fijos.map((uno) => (uno.id === id ? { ...uno, enPausa: false } : uno));
  return compromisosDe({ ...finanzas, fijos }, libro).find((uno) => uno.id === id) ?? null;
}

export interface HistoriaDeVeces {
  /** Pasó su día y no consta que se pagaran. De la más antigua a la más reciente. */
  readonly vencidas: readonly Vez[];
  /** La primera de hoy en adelante que está por hacer. */
  readonly proxima: Vez | null;
  /** Las pagadas y las que no hubo, de la última a la primera. */
  readonly pasadas: readonly Vez[];
}

/** Más atrás no se busca lo que quedó sin pagar, y más adelante de dos años no hay prisa. */
const ATRAS = 366;
const ADELANTE = 740;

export function historiaDe(
  compromiso: Compromiso,
  movimientos: readonly Movimiento[],
  hoy: string,
): HistoriaDeVeces {
  const hechos = pagosHechos(movimientos);
  const cerca = vecesDe(compromiso, hechos, {
    desde: moverDia(hoy, -ATRAS),
    hasta: moverDia(hoy, ADELANTE),
    hoy,
  });
  // Las pagadas salen de los movimientos y no de la regla: si el arriendo pasó del día 5 al 10, el
  // que se pagó el 5 se pagó igual.
  const pagadas = movimientos.flatMap((movimiento): readonly Vez[] =>
    movimiento.origen?.fijoId === compromiso.id
      ? [
          {
            compromiso,
            dia: movimiento.origen.dia,
            estado: 'pagada',
            movimiento,
            valor: movimiento.valor,
          },
        ]
      : [],
  );
  const conPago = new Set(pagadas.map(({ dia }) => dia));
  const saltadas = compromiso.cuando.saltadas
    .filter((dia) => !conPago.has(dia))
    .map((dia): Vez => ({ compromiso, dia, estado: 'saltada', movimiento: null, valor: null }));
  return {
    vencidas: cerca.filter(({ estado }) => estado === 'vencida'),
    proxima: cerca.find(({ estado }) => estado === 'pendiente') ?? null,
    pasadas: [...pagadas, ...saltadas].sort((una, otra) => otra.dia.localeCompare(una.dia)),
  };
}

/**
 * De cuál se habla: la que se pide o, si no, la más antigua que quedó atrás, o la próxima. Si ya no
 * hay más, la última que hubo.
 */
export function vezDeLaQueSeHabla(
  { vencidas, proxima, pasadas }: HistoriaDeVeces,
  dia: string | undefined,
): Vez | null {
  const esa = [...vencidas, ...pasadas, ...(proxima === null ? [] : [proxima])].find(
    (una) => una.dia === dia,
  );
  return esa ?? vencidas[0] ?? proxima ?? pasadas[0] ?? null;
}

/** Lo que se ha pagado de media, con las últimas veces. `null` si aún no son dos. */
export function mediaDeLoPagado({ pasadas }: HistoriaDeVeces, moneda: string): number | null {
  const suyas = pasadas
    .flatMap(({ movimiento }) => (movimiento?.moneda === moneda ? [movimiento.valor] : []))
    .slice(0, 6);
  return suyas.length < 2
    ? null
    : Math.round(suyas.reduce((total, uno) => total + uno, 0) / suyas.length);
}

// ── Al escribirlo y al cambiarlo ─────────────────────────────────────────

const laReglaDe = ({ primera, repeticion }: Cuando): string =>
  JSON.stringify([
    primera,
    repeticion === null ? null : { ...repeticion, hasta: null, dias: [...repeticion.dias] },
  ]);

/**
 * Con qué se abre para cambiarlo: el día que se ve es el de la próxima vez, y no el de hace dos
 * años. Quien cambia el día de pago lo cambia de aquí en adelante.
 */
export const cuandoAlAbrir = (cuando: Cuando, toca: Vez | null): Cuando =>
  toca === null ? cuando : { ...cuando, primera: toca.dia };

/**
 * Lo que se guarda. Si el día y cada cuánto siguen como se enseñaron, se queda el día de siempre:
 * el de febrero de lo que cae el 31 es el 28, y guardarlo lo dejaría en el 28 para siempre.
 */
export function cuandoAlGuardar(
  escrito: Cuando,
  habia: { readonly guardado: Cuando; readonly mostrado: Cuando } | null,
  hoy: string,
): Cuando {
  if (habia !== null) {
    return laReglaDe(escrito) === laReglaDe(habia.mostrado)
      ? { ...escrito, primera: habia.guardado.primera }
      : escrito;
  }
  return { ...escrito, primera: empezandoCercaDe(escrito, hoy) };
}

/**
 * Al apuntarlo, lo de antes no se pregunta: quien dice que paga el arriendo desde enero no tiene
 * siete meses vencidos. Se empieza por la última vez que cayó, que sí puede estar por pagar.
 */
function empezandoCercaDe({ primera, repeticion }: Cuando, hoy: string): string {
  if (repeticion === null || primera >= hoy) return primera;
  const suNumero = (dia: string): string => dia.slice(8);
  const enSuNumero = (dia: string): boolean =>
    repeticion.cada === 'dia' ||
    repeticion.cada === 'semana' ||
    suNumero(dia) === suNumero(primera);
  return (
    diasEnQueCae({ fecha: primera, repeticion, saltadas: [] }, primera, hoy)
      // Uno del 28 de febrero que en realidad es del 31 no sirve para empezar.
      .filter(enSuNumero)
      .at(-1) ?? primera
  );
}
