// Cuánto se pensó gastar, cuánto se lleva y cuánto queda.
//
// Los importes los pone la persona. No se propone ninguna proporción «correcta»: lo que en una
// casa es holgado, en otra no llega. Lo único que se ofrece para empezar es lo que ella misma ha
// venido gastando.
import type { Moneda } from '@shared/i18n/dinero';

import {
  ESPACIO_PERSONAL,
  LINEA_DE_AHORRO,
  type ContenidoPresupuesto,
  type Finanzas,
  type Linea,
  type Presupuesto,
} from '../models/finanzas';
import type { Libro } from './libro';
import { gastoMedio, moverClave, periodoDeMes, totalesDe, type Totales } from './periodo';

/** Bien, cerca del final, o pasado. */
export type ComoVa = 'bien' | 'cerca' | 'pasado';
/** Con una quinta parte por gastar ya conviene saberlo. */
const CERCA = 0.8;

export interface LineaDelMes {
  readonly categoria: string;
  /** `null` si se ha gastado en algo que no estaba en el presupuesto. */
  readonly presupuestado: number | null;
  readonly gastado: number;
  /** Negativo si se ha pasado. */
  readonly queda: number;
  /** De 0 en adelante: 1 es todo. `null` si no había nada presupuestado. */
  readonly parte: number | null;
  readonly va: ComoVa;
  /** Lo gastado en esta categoría el mes anterior entero. */
  readonly elMesPasado: number;
}

export interface PresupuestoDelMes {
  readonly mes: string;
  readonly moneda: Moneda;
  /** El que vale: el de este mes o, si no hay, el último que se guardó. */
  readonly deCual: Presupuesto;
  readonly esDeEsteMes: boolean;
  readonly ingreso: number | null;
  /** Primero las del presupuesto, en su orden; detrás, en lo que se ha gastado sin contar con ello. */
  readonly lineas: readonly LineaDelMes[];
  readonly presupuestado: number;
  readonly gastado: number;
  /** Lo que se puede gastar todavía. Negativo si se ha pasado. */
  readonly queda: number;
  /** Lo que se pensó apartar, y lo que se lleva. `null` si no se puso. */
  readonly ahorro: { readonly presupuestado: number; readonly apartado: number } | null;
  /** Lo que se espera recibir y no está en ninguna línea. `null` si no se dijo cuánto. */
  readonly sinAsignar: number | null;
  /** Lo que se pagó con ahorros: no entra en la cuenta de arriba. */
  readonly conLoAhorrado: number;
}

/** El que vale para un mes. */
export const presupuestoVigente = (
  { presupuestos, ajustes }: Pick<Finanzas, 'presupuestos' | 'ajustes'>,
  mes: string,
): Presupuesto | null =>
  presupuestos
    .filter((uno) => uno.mes <= mes && uno.moneda === ajustes.moneda)
    .reduce<Presupuesto | null>(
      (ultimo, uno) => (ultimo === null || uno.mes > ultimo.mes ? uno : ultimo),
      null,
    );

/** Las de ese mes, con lo que se movió solo en él. */
export function lineasDelMes({ mes, lineas, soloEsteMes }: ContenidoPresupuesto, cual: string) {
  if (mes !== cual) return lineas;
  const cambiadas = new Map(soloEsteMes.map(({ categoria, valor }) => [categoria, valor]));
  const nuevas = soloEsteMes.filter(
    ({ categoria }) => !lineas.some((una) => una.categoria === categoria),
  );
  return [
    ...lineas.map(({ categoria, valor }) => ({
      categoria,
      valor: cambiadas.get(categoria) ?? valor,
    })),
    ...nuevas,
  ];
}

const comoVa = (presupuestado: number | null, gastado: number): ComoVa => {
  if (gastado > (presupuestado ?? 0)) return 'pasado';
  return presupuestado !== null && gastado > 0 && gastado >= presupuestado * CERCA
    ? 'cerca'
    : 'bien';
};

export function presupuestoDelMes(
  finanzas: Finanzas,
  libro: Libro,
  mes: string,
): PresupuestoDelMes | null {
  const deCual = presupuestoVigente(finanzas, mes);
  if (deCual === null) return null;
  const { moneda, ingreso } = deCual;
  const totales = (cual: string): Totales => totalesDe(finanzas, libro, periodoDeMes(cual), moneda);
  const { delMes, apartado, conLoAhorrado } = totales(mes);
  const antes = totales(moverClave(mes, -1)).delMes;

  const suyas = lineasDelMes(deCual, mes);
  const deGasto = suyas.filter(({ categoria }) => categoria !== LINEA_DE_AHORRO);
  const linea = (categoria: string, presupuestado: number | null): LineaDelMes => {
    const gastado = delMes.get(categoria) ?? 0;
    return {
      categoria,
      presupuestado,
      gastado,
      queda: (presupuestado ?? 0) - gastado,
      parte: presupuestado === null || presupuestado === 0 ? null : gastado / presupuestado,
      va: comoVa(presupuestado, gastado),
      elMesPasado: antes.get(categoria) ?? 0,
    };
  };
  const conocidas = new Set(deGasto.map(({ categoria }) => categoria));
  const lineas = [
    ...deGasto.map(({ categoria, valor }) => linea(categoria, valor)),
    ...[...delMes.keys()]
      .filter((categoria) => !conocidas.has(categoria))
      .map((categoria) => linea(categoria, null))
      .sort((una, otra) => otra.gastado - una.gastado),
  ];
  const presupuestado = deGasto.reduce((total, { valor }) => total + valor, 0);
  const gastado = [...delMes.values()].reduce((total, uno) => total + uno, 0);
  const paraAhorrar = suyas.find(({ categoria }) => categoria === LINEA_DE_AHORRO)?.valor;
  return {
    mes,
    moneda,
    deCual,
    esDeEsteMes: deCual.mes === mes,
    ingreso,
    lineas,
    presupuestado,
    gastado,
    queda: presupuestado - gastado,
    ahorro: paraAhorrar === undefined ? null : { presupuestado: paraAhorrar, apartado },
    sinAsignar: ingreso === null ? null : ingreso - presupuestado - (paraAhorrar ?? 0),
    conLoAhorrado,
  };
}

/** De dónde se podría tomar para una categoría que se ha pasado: las que más holgadas van. */
export const deDondeTomar = ({ lineas }: PresupuestoDelMes, para: string): readonly LineaDelMes[] =>
  lineas
    .filter(({ categoria, queda }) => categoria !== para && queda > 0)
    .sort((una, otra) => otra.queda - una.queda);

/**
 * Pasa de una categoría a otra lo que se ha decidido, solo en ese mes. Lo de los siguientes sigue
 * como estaba: un mes con dentista no es un presupuesto nuevo.
 */
export function mover(
  base: ContenidoPresupuesto,
  mes: string,
  { de, a, cuanto }: { readonly de: string; readonly a: string; readonly cuanto: number },
): ContenidoPresupuesto {
  const ahora = lineasDelMes(base, mes);
  const valorDe = (cual: string): number =>
    ahora.find(({ categoria }) => categoria === cual)?.valor ?? 0;
  // No se puede tomar más de lo que hay en ella.
  const pasa = Math.min(Math.max(0, cuanto), valorDe(de));
  const cambios = new Map(
    (base.mes === mes ? base.soloEsteMes : []).map(({ categoria, valor }) => [categoria, valor]),
  );
  cambios.set(de, valorDe(de) - pasa);
  cambios.set(a, valorDe(a) + pasa);
  const deSiempre = new Map(base.lineas.map(({ categoria, valor }) => [categoria, valor]));
  return {
    ...base,
    mes,
    soloEsteMes: [...cambios]
      .filter(([categoria, valor]) => deSiempre.get(categoria) !== valor)
      .map(([categoria, valor]): Linea => ({ categoria, valor })),
  };
}

export const presupuestoVacio = (mes: string, moneda: Moneda): ContenidoPresupuesto => ({
  clase: 'presupuesto',
  espacio: ESPACIO_PERSONAL,
  mes,
  moneda,
  ingreso: null,
  lineas: [],
  soloEsteMes: [],
});

/** A una cifra redonda, hacia arriba: nadie presupuesta 183.427 pesos en mercado. */
function redondear(valor: number): number {
  if (valor <= 0) return 0;
  const escalon = 10 ** Math.max(0, Math.floor(Math.log10(valor)) - 1);
  return Math.ceil(valor / escalon) * escalon;
}

/** Lo que ha venido gastando en cada cosa, como punto de partida. Vacío si no hay de qué sacarlo. */
export function segunLoGastado(finanzas: Finanzas, libro: Libro, hoy: string): readonly Linea[] {
  const { porCategoria } = gastoMedio(finanzas, libro, hoy, finanzas.ajustes.moneda);
  return [...porCategoria]
    .sort(([, uno], [, otro]) => otro - uno)
    .map(([categoria, valor]) => ({ categoria, valor: redondear(valor) }));
}
