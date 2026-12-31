// Cuánto entró, cuánto salió y en qué, entre dos días.
import {
  esDia,
  mesDe,
  moverMes,
  primerDiaDe,
  ultimoDiaDe,
  type Mes,
} from '@shared/i18n/calendario';
import type { Moneda } from '@shared/i18n/dinero';
import type { DestinoDeDar } from '@shared/services/contenido/finanzas';

import type { Finanzas, Movimiento } from '../models/finanzas';
import { loQueLlega, type Libro } from './libro';

/** Los dos incluidos. */
export interface Periodo {
  readonly desde: string;
  readonly hasta: string;
}

/** `AAAA-MM`. */
export const claveDeMes = ({ ano, mes }: Mes): string => primerDiaDe({ ano, mes }).slice(0, 7);
export const mesDeClave = (clave: string): Mes => mesDe(`${clave}-01`);
export const esMes = (clave: string): boolean => esDia(`${clave}-01`);
export const periodoDeMes = (clave: string): Periodo => ({
  desde: `${clave}-01`,
  hasta: ultimoDiaDe(mesDeClave(clave)),
});
export const moverClave = (clave: string, cuantos: number): string =>
  claveDeMes(moverMes(mesDeClave(clave), cuantos));

export const esDelPeriodo = ({ dia }: { dia: string }, { desde, hasta }: Periodo): boolean =>
  dia >= desde && dia <= hasta;

export interface Totales {
  readonly ingresos: number;
  readonly gastos: number;
  /** De los gastos, lo que se pagó con lo que se había apartado para eso. */
  readonly conLoAhorrado: number;
  readonly porCategoria: ReadonlyMap<string, number>;
  /** Lo mismo sin lo que salió de un ahorro: es lo que se compara con el presupuesto. */
  readonly delMes: ReadonlyMap<string, number>;
  readonly ingresosPorCategoria: ReadonlyMap<string, number>;
  readonly dado: number;
  readonly porDestino: ReadonlyMap<DestinoDeDar | 'sinDecir', number>;
  /** Lo que se apartó menos lo que se volvió a tomar. Puede ser negativo. */
  readonly apartado: number;
}

/** La categoría en la que cuenta como gasto. */
export const categoriaDeGasto = ({ tipo, categoria }: Movimiento): string =>
  tipo === 'pago' ? 'deudas' : (categoria ?? 'otros');

export function totalesDe(
  { cuentas, movimientos }: Pick<Finanzas, 'cuentas' | 'movimientos'>,
  libro: Pick<Libro, 'gastos'>,
  periodo: Periodo,
  moneda: Moneda,
): Totales {
  const deGuardar = new Set(cuentas.filter(({ tipo }) => tipo === 'ahorros').map(({ id }) => id));
  const guarda = (cuenta: string | null): boolean => cuenta !== null && deGuardar.has(cuenta);
  const porCategoria = new Map<string, number>();
  const delMes = new Map<string, number>();
  const ingresosPorCategoria = new Map<string, number>();
  const porDestino = new Map<DestinoDeDar | 'sinDecir', number>();
  const sumar = <K>(en: Map<K, number>, cual: K, cuanto: number): void => {
    en.set(cual, (en.get(cual) ?? 0) + cuanto);
  };
  let ingresos = 0;
  let gastos = 0;
  let conLoAhorrado = 0;
  let dado = 0;
  let apartado = 0;

  for (const movimiento of movimientos) {
    if (movimiento.moneda !== moneda || !esDelPeriodo(movimiento, periodo)) continue;
    const { id, tipo, valor, categoria, cuenta, cuentaDestino, ahorroId, dar } = movimiento;
    if (tipo === 'ingreso') {
      ingresos += valor;
      sumar(ingresosPorCategoria, categoria ?? 'otrosIngresos', valor);
    } else if (tipo === 'aporte') {
      apartado += valor;
    } else if (tipo === 'retiro') {
      apartado -= valor;
    } else if (tipo === 'traspaso' && guarda(cuenta) !== guarda(cuentaDestino)) {
      // Pasarlo a la cuenta de ahorros también es ahorrar.
      apartado += guarda(cuentaDestino) ? loQueLlega(movimiento) : -valor;
    }

    const gasto = libro.gastos.get(id) ?? 0;
    if (gasto === 0) continue;
    const suya = categoriaDeGasto(movimiento);
    gastos += gasto;
    sumar(porCategoria, suya, gasto);
    if (ahorroId === null) sumar(delMes, suya, gasto);
    else conLoAhorrado += gasto;
    if (suya === 'generosidad') {
      dado += gasto;
      sumar(porDestino, dar ?? 'sinDecir', gasto);
    }
  }
  return {
    ingresos,
    gastos,
    conLoAhorrado,
    porCategoria,
    delMes,
    ingresosPorCategoria,
    dado,
    porDestino,
    apartado,
  };
}

/** De mayor a menor. */
export const deMasAMenos = <K extends string>(
  cuanto: ReadonlyMap<K, number>,
): readonly (readonly [K, number])[] =>
  [...cuanto].sort(([una, deUna], [otra, deOtra]) => deOtra - deUna || una.localeCompare(otra));

/** Los meses que acaban en ese, del más antiguo a él. */
export const ultimosMeses = (clave: string, cuantos: number): readonly string[] =>
  Array.from({ length: cuantos }, (_, i) => moverClave(clave, i + 1 - cuantos));

export interface GastoMedio {
  readonly alMes: number;
  readonly porCategoria: ReadonlyMap<string, number>;
  /** De cuántos meses sale. Con cero, no se sabe. */
  readonly meses: number;
}

/**
 * Lo que se suele gastar en un mes, de los tres enteros anteriores. Solo cuentan los que tienen
 * algo apuntado: quien empezó hace un mes no gasta la tercera parte.
 */
export function gastoMedio(
  finanzas: Finanzas,
  libro: Libro,
  hoy: string,
  moneda: Moneda,
): GastoMedio {
  const esteMes = hoy.slice(0, 7);
  const meses = ultimosMeses(moverClave(esteMes, -1), 3)
    .map((mes) => totalesDe(finanzas, libro, periodoDeMes(mes), moneda).delMes)
    .filter((uno) => uno.size > 0);
  const suma = new Map<string, number>();
  for (const mes of meses) {
    for (const [categoria, cuanto] of mes) {
      suma.set(categoria, (suma.get(categoria) ?? 0) + cuanto);
    }
  }
  const porCategoria = new Map(
    [...suma].map(([categoria, cuanto]) => [categoria, Math.round(cuanto / meses.length)]),
  );
  return {
    alMes: [...porCategoria.values()].reduce((total, uno) => total + uno, 0),
    porCategoria,
    meses: meses.length,
  };
}
