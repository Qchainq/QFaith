// Las cuentas que se enseñan en las lecciones: con números de ejemplo, o con los que ponga la
// persona. Ninguna promete nada, y ninguna se guarda.
import { decimalesDe, type Moneda } from '@shared/i18n/dinero';

import { creciendo } from './interes';
import { simular } from './planDeDeudas';

/** Una cantidad redonda, que en su moneda no suene ni a nada ni a una fortuna. */
export const unaCantidad = (moneda: Moneda): number =>
  decimalesDe(moneda) === 0 ? 1_000_000 : 100_000;

/** Al mes, en tanto por ciento. */
export const TASA_DE_EJEMPLO = 2;

export interface MismaDeuda {
  readonly debe: number;
  /** Solo cubre los intereses: con esa cuota no baja. */
  readonly noBaja: number;
  readonly maneras: readonly {
    readonly cuota: number;
    readonly meses: number;
    readonly intereses: number;
  }[];
}

/** La misma deuda, pagada con dos cuotas distintas. */
export function mismaDeuda(moneda: Moneda): MismaDeuda {
  const debe = unaCantidad(moneda);
  const tasa = TASA_DE_EJEMPLO / 100;
  return {
    debe,
    noBaja: debe * tasa,
    maneras: [debe / 20, debe / 10].map((cuota) => {
      const { meses, intereses } = simular([{ id: 'ejemplo', saldo: debe, tasa, cuota }], null);
      return { cuota, meses: meses ?? 0, intereses };
    }),
  };
}

export const RITMOS = ['semana', 'dosSemanas', 'mes'] as const;
export type Ritmo = (typeof RITMOS)[number];
const VECES_AL_ANO: Readonly<Record<Ritmo, number>> = { semana: 52, dosSemanas: 26, mes: 12 };

/** Lo que se junta apartando siempre lo mismo, sin contar intereses. */
export const loQueSeJunta = (cada: number, ritmo: Ritmo, meses: number): number =>
  Math.round((cada * VECES_AL_ANO[ritmo] * meses) / 12);

export interface ConIntereses {
  readonly puesto: number;
  readonly intereses: number;
  readonly total: number;
}

/** Lo que habría al cabo de unos años, y cuánto de ello son intereses. */
export function conIntereses(
  lo: { readonly inicial: number; readonly aporte: number; readonly tasa: number },
  anos: number,
): ConIntereses {
  const { puesto, total } = creciendo(lo, anos * 12).at(-1) ?? {
    puesto: lo.inicial,
    total: lo.inicial,
  };
  return { puesto, total, intereses: total - puesto };
}
