// Lo que cuenta un mes al lado de los de antes.
//
// Solo se compara lo que se puede comparar: a mediados de agosto, con julio hasta ese mismo día; y
// nunca con un mes que se empezó a apuntar por la mitad. Decir «gastaste menos» porque aún no se ha
// acabado el mes sería mentira.
import type { Moneda } from '@shared/i18n/dinero';

import type { Finanzas } from '../models/finanzas';
import { abrirLibro, loQueHayHoy, type Libro } from './libro';
import {
  esDelPeriodo,
  moverClave,
  periodoDeMes,
  totalesDe,
  ultimosMeses,
  type Periodo,
} from './periodo';

export const MESES_A_LA_VISTA = 6;

/**
 * El último de los que se dibujan. Mientras quepa entre los de ahora no se mueve: al tocar una
 * columna, las demás se quedan donde estaban.
 */
export const ultimoALaVista = (mes: string, hoy: string, cuantos = MESES_A_LA_VISTA): string => {
  const esteMes = hoy.slice(0, 7);
  return ultimosMeses(esteMes, cuantos).includes(mes) ? esteMes : mes;
};

export interface UnMes {
  readonly mes: string;
  readonly ingresos: number;
  readonly gastos: number;
}

/** Los que acaban en ese, del más antiguo a él. */
export const mesesHasta = (
  finanzas: Finanzas,
  libro: Libro,
  mes: string,
  moneda: Moneda,
  cuantos = MESES_A_LA_VISTA,
): readonly UnMes[] =>
  ultimosMeses(mes, cuantos).map((uno) => {
    const { ingresos, gastos } = totalesDe(finanzas, libro, periodoDeMes(uno), moneda);
    return { mes: uno, ingresos, gastos };
  });

// ── Si el mes está entero ────────────────────────────────────────────────

export interface ComoEstaElMes {
  /** Todavía no ha acabado. */
  readonly enCurso: boolean;
  /** El día en que se empezó a apuntar, si fue en ese mes y ya había empezado. */
  readonly desde: string | null;
}

const elPrimerDia = ({ movimientos }: Pick<Finanzas, 'movimientos'>): string | null =>
  movimientos.reduce<string | null>(
    (primero, { dia }) => (primero === null || dia < primero ? dia : primero),
    null,
  );

export function comoEstaElMes(
  finanzas: Pick<Finanzas, 'movimientos'>,
  mes: string,
  hoy: string,
): ComoEstaElMes {
  const primero = elPrimerDia(finanzas);
  return {
    enCurso: hoy.startsWith(mes),
    desde: primero !== null && primero.startsWith(mes) && !primero.endsWith('-01') ? primero : null,
  };
}

// ── Con el mes de antes ──────────────────────────────────────────────────

export interface CambioDeCategoria {
  readonly categoria: string;
  /** Siempre positivo. */
  readonly cuanto: number;
}

export interface Comparacion {
  /** `true` si el mes no ha acabado: se han comparado los mismos días de los dos. */
  readonly mismosDias: boolean;
  /** Lo de ahora menos lo de antes. */
  readonly gastos: number;
  /** En lo que más se ha dejado de gastar, y en lo que más ha subido. */
  readonly bajo: CambioDeCategoria | null;
  readonly subio: CambioDeCategoria | null;
}

/** Menos que esto, de lo gastado en el mes de antes, no es una noticia. */
const SE_NOTA = 0.02;

/** El mismo trozo de un mes. El 31 de mayo, con todo abril. */
function hastaElMismoDia(mes: string, hoy: string): Periodo {
  const { desde, hasta } = periodoDeMes(mes);
  const mismo = `${mes}${hoy.slice(7)}`;
  return { desde, hasta: mismo < hasta ? mismo : hasta };
}

/** `null` si no hay con qué comparar. */
export function compararConElDeAntes(
  finanzas: Finanzas,
  libro: Libro,
  mes: string,
  hoy: string,
  moneda: Moneda,
): Comparacion | null {
  const antes = moverClave(mes, -1);
  const { enCurso } = comoEstaElMes(finanzas, mes, hoy);
  if (mes > hoy.slice(0, 7) || comoEstaElMes(finanzas, antes, hoy).desde !== null) return null;
  const de = (cual: string) =>
    totalesDe(finanzas, libro, enCurso ? hastaElMismoDia(cual, hoy) : periodoDeMes(cual), moneda);
  const ahora = de(mes);
  const entonces = de(antes);
  if (entonces.gastos === 0 || ahora.gastos === 0) return null;

  const cambios = [...new Set([...ahora.porCategoria.keys(), ...entonces.porCategoria.keys()])]
    // Lo que se da no se compara: nadie tiene que sentir que este mes dio menos.
    .filter((categoria) => categoria !== 'generosidad')
    .map((categoria) => ({
      categoria,
      cuanto:
        (ahora.porCategoria.get(categoria) ?? 0) - (entonces.porCategoria.get(categoria) ?? 0),
    }))
    .filter(({ cuanto }) => Math.abs(cuanto) >= entonces.gastos * SE_NOTA)
    .sort((uno, otro) => uno.cuanto - otro.cuanto || uno.categoria.localeCompare(otro.categoria));
  const primero = cambios[0];
  const ultimo = cambios.at(-1);
  return {
    mismosDias: enCurso,
    gastos: ahora.gastos - entonces.gastos,
    bajo:
      primero !== undefined && primero.cuanto < 0
        ? { categoria: primero.categoria, cuanto: -primero.cuanto }
        : null,
    subio: ultimo !== undefined && ultimo.cuanto > 0 ? ultimo : null,
  };
}

// ── Cómo han ido los ahorros y las deudas ────────────────────────────────

export interface LoQueHabia {
  readonly mes: string;
  /** Al acabar el mes, u hoy si no ha acabado. `null` si aún no se había apuntado nada de eso. */
  readonly ahorros: number | null;
  readonly deudas: number | null;
}

/** Como si fuera ese día por la noche: sin lo que se apuntó con fecha de después. */
function hastaEseDia(finanzas: Finanzas, dia: string): Finanzas {
  const yaEstaba = ({ desde }: { readonly desde: string }): boolean => desde <= dia;
  return {
    ...finanzas,
    // No consta cuándo se cerró cada una. Entonces lo que tuviera, contaba.
    cuentas: finanzas.cuentas.filter(yaEstaba).map((una) => ({ ...una, cerrada: false })),
    ahorros: finanzas.ahorros.filter(yaEstaba).map((uno) => ({ ...uno, cerrado: false })),
    deudas: finanzas.deudas.filter(yaEstaba),
    movimientos: finanzas.movimientos.filter((uno) => uno.dia <= dia),
  };
}

export function evolucion(
  finanzas: Finanzas,
  libro: Libro,
  mes: string,
  hoy: string,
  moneda: Moneda,
  cuantos = MESES_A_LA_VISTA,
): readonly LoQueHabia[] {
  return ultimosMeses(mes, cuantos).map((uno): LoQueHabia => {
    // El de ahora, igual que en todas las demás pantallas.
    const deAhora = hoy.startsWith(uno);
    const dia = periodoDeMes(uno).hasta;
    const entonces = deAhora ? finanzas : hastaEseDia(finanzas, dia);
    const { ahorros, deudas } = loQueHayHoy(
      entonces,
      deAhora ? libro : abrirLibro(entonces),
      moneda,
    );
    const suya = (una: { readonly moneda: Moneda }): boolean => una.moneda === moneda;
    const conAhorros =
      entonces.ahorros.some(suya) ||
      entonces.cuentas.some((una) => una.tipo === 'ahorros' && suya(una));
    return {
      mes: uno,
      ahorros: conAhorros ? Math.max(0, ahorros) : null,
      deudas: entonces.deudas.some(suya) ? deudas : null,
    };
  });
}

// ── De qué días es el archivo que se lleva ───────────────────────────────

export const TRAMOS_DEL_ARCHIVO = ['mes', 'ano', 'todo'] as const;
export type TramoDelArchivo = (typeof TRAMOS_DEL_ARCHIVO)[number];

export const movimientosDelTramo = (
  { movimientos }: Pick<Finanzas, 'movimientos'>,
  tramo: TramoDelArchivo,
  mes: string,
): Finanzas['movimientos'] => {
  if (tramo === 'todo') return movimientos;
  const periodo =
    tramo === 'mes'
      ? periodoDeMes(mes)
      : { desde: `${mes.slice(0, 4)}-01-01`, hasta: `${mes.slice(0, 4)}-12-31` };
  return movimientos.filter((uno) => esDelPeriodo(uno, periodo));
};
