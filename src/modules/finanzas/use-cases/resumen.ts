// Lo que se ve al entrar: cuánto hay, cuánto queda y cómo va el mes.
import type { Moneda } from '@shared/i18n/dinero';

import type { Finanzas } from '../models/finanzas';
import { loQueHayHoy, type Libro, type LoQueHayHoy } from './libro';
import { periodoDeMes, totalesDe } from './periodo';
import { presupuestoDelMes, type PresupuestoDelMes } from './presupuesto';

export interface ElMesEn {
  readonly ingresos: number;
  readonly gastos: number;
  readonly generosidad: number;
}

/**
 * Lo primero que se lee. Lo que más ayuda a decidir es cuánto queda de lo que uno se propuso; sin
 * presupuesto, lo que hay disponible; y sin cuentas tampoco, lo que va quedando del mes, que no es
 * lo que se tiene y por eso se llama de otra manera.
 */
export type LoPrimero =
  | { readonly que: 'presupuesto'; readonly del: PresupuestoDelMes }
  | { readonly que: 'disponible'; readonly valor: number }
  | { readonly que: 'delMes'; readonly valor: number }
  | { readonly que: 'nada' };

export interface Resumen {
  readonly moneda: Moneda;
  readonly primero: LoPrimero;
  readonly hay: LoQueHayHoy;
  readonly mes: ElMesEn;
  /** Las demás monedas, cada una con lo suyo: no se suman. Sin las que no tienen nada. */
  readonly otras: readonly { readonly hay: LoQueHayHoy; readonly mes: ElMesEn }[];
}

const elMesEn = (finanzas: Finanzas, libro: Libro, mes: string, moneda: Moneda): ElMesEn => {
  const { ingresos, gastos, dado } = totalesDe(finanzas, libro, periodoDeMes(mes), moneda);
  return { ingresos, gastos, generosidad: dado };
};

export function resumir(
  finanzas: Finanzas,
  libro: Libro,
  hoy: string,
  monedas: readonly Moneda[],
): Resumen {
  const { moneda } = finanzas.ajustes;
  const cual = hoy.slice(0, 7);
  const hay = loQueHayHoy(finanzas, libro, moneda);
  const mes = elMesEn(finanzas, libro, cual, moneda);
  const del = presupuestoDelMes(finanzas, libro, cual);
  const primero: LoPrimero =
    del !== null
      ? { que: 'presupuesto', del }
      : hay.conCuentas
        ? { que: 'disponible', valor: hay.disponible }
        : finanzas.movimientos.length > 0
          ? { que: 'delMes', valor: mes.ingresos - mes.gastos }
          : { que: 'nada' };
  return {
    moneda,
    primero,
    hay,
    mes,
    otras: monedas
      .filter((otra) => otra !== moneda)
      .map((otra) => ({
        hay: loQueHayHoy(finanzas, libro, otra),
        mes: elMesEn(finanzas, libro, cual, otra),
      }))
      .filter(
        ({ hay: suyo, mes: suMes }) =>
          suyo.conCuentas ||
          [suyo.ahorros, suyo.deudas, suMes.ingresos, suMes.gastos].some((cuanto) => cuanto !== 0),
      ),
  };
}
