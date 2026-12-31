// Lo que se escribe en el presupuesto de un mes, y cómo se junta con lo que ya había.
import { z } from 'zod';

import type { Moneda } from '@shared/i18n/dinero';

import {
  LINEA_DE_AHORRO,
  type ContenidoPresupuesto,
  type Finanzas,
  type Linea,
} from '../models/finanzas';
import type { Libro } from './libro';
import { moverClave, periodoDeMes, totalesDe, ultimosMeses } from './periodo';
import { presupuestoVacio } from './presupuesto';

/** Un importe a medio escribir es `null`: ni cero ni un error. */
const importe = z.number().int().nonnegative().nullable();
export const esquemaFormularioPresupuesto = z.object({
  ingreso: importe,
  lineas: z.array(z.object({ categoria: z.string().min(1).max(64), valor: importe })).max(100),
});
export type FormularioPresupuesto = z.infer<typeof esquemaFormularioPresupuesto>;

export const FORMULARIO_VACIO: FormularioPresupuesto = { ingreso: null, lineas: [] };

/** Las que están siempre a la vista, aunque no se usen: ahorrar y dar también se deciden. */
export const LINEAS_DE_SIEMPRE = [LINEA_DE_AHORRO, 'generosidad'] as const;
export const esDeSiempre = (categoria: string): boolean =>
  LINEAS_DE_SIEMPRE.some((una) => una === categoria);

/** Las que valen todos los meses, no lo que se movió solo en uno. */
export const formularioDePresupuesto = (
  presupuesto: Pick<ContenidoPresupuesto, 'ingreso' | 'lineas'> | null | undefined,
): FormularioPresupuesto =>
  presupuesto === null || presupuesto === undefined
    ? FORMULARIO_VACIO
    : {
        ingreso: presupuesto.ingreso,
        lineas: presupuesto.lineas.map(({ categoria, valor }) => ({ categoria, valor })),
      };

export const valorDeLinea = ({ lineas }: FormularioPresupuesto, categoria: string): number | null =>
  lineas.find((una) => una.categoria === categoria)?.valor ?? null;

/** Cambia su importe donde esté, o la añade al final. */
export const ponerLinea = (
  { lineas }: FormularioPresupuesto,
  categoria: string,
  valor: number | null,
): FormularioPresupuesto['lineas'] =>
  lineas.some((una) => una.categoria === categoria)
    ? lineas.map((una) => (una.categoria === categoria ? { categoria, valor } : una))
    : [...lineas, { categoria, valor }];

export const quitarLinea = (
  { lineas }: FormularioPresupuesto,
  categoria: string,
): FormularioPresupuesto['lineas'] => lineas.filter((una) => una.categoria !== categoria);

/** Las propuestas, sin tocar lo que ya se hubiera puesto. */
export const conPropuestas = (
  { lineas }: FormularioPresupuesto,
  propuestas: readonly Linea[],
): FormularioPresupuesto['lineas'] => [
  ...lineas.map((una) => ({
    ...una,
    valor: una.valor ?? propuestas.find((otra) => otra.categoria === una.categoria)?.valor ?? null,
  })),
  ...propuestas.filter(({ categoria }) => !lineas.some((una) => una.categoria === categoria)),
];

export interface SumaDelFormulario {
  /** Lo de todas las líneas, también la de ahorro. */
  readonly repartido: number;
  /** Negativo si se ha repartido más de lo que se espera. `null` si no se ha dicho cuánto. */
  readonly porRepartir: number | null;
}

export function sumaDelFormulario({ ingreso, lineas }: FormularioPresupuesto): SumaDelFormulario {
  const repartido = lineas.reduce((total, { valor }) => total + (valor ?? 0), 0);
  return { repartido, porRepartir: ingreso === null ? null : ingreso - repartido };
}

/** Las que tienen importe. Un cero también es una decisión; un hueco no. */
const conImporte = ({ lineas }: FormularioPresupuesto): readonly Linea[] =>
  lineas.flatMap(({ categoria, valor }) => (valor === null ? [] : [{ categoria, valor }]));

export const hayAlgoEscrito = (valores: FormularioPresupuesto): boolean =>
  conImporte(valores).length > 0;

/**
 * Lo escrito, encima de lo que haya guardado ahora. Mientras se escribía pudo llegar un cambio de
 * otro teléfono: solo se pone lo que aquí se ha tocado, y lo demás se queda como esté.
 *
 * Lo que se movió este mes sigue movido, menos en las líneas que se acaban de cambiar: quien las
 * corrige ha mirado esa cifra, y espera verla.
 */
export function aplicarFormulario(
  guardado: ContenidoPresupuesto,
  {
    alAbrir,
    valores,
    moneda,
  }: {
    /** Lo que había guardado de ese mes al abrirlo. Si no había nada, el vacío. */
    readonly alAbrir: FormularioPresupuesto;
    readonly valores: FormularioPresupuesto;
    readonly moneda: Moneda;
  },
): ContenidoPresupuesto {
  // Unas cifras en pesos no se corrigen poniendo dólares: es otro presupuesto.
  const lo = guardado.moneda === moneda ? guardado : presupuestoVacio(guardado.mes, moneda);
  const mapa = (lineas: readonly Linea[]) =>
    new Map(lineas.map(({ categoria, valor }) => [categoria, valor]));
  const antes = mapa(conImporte(alAbrir));
  const ahora = mapa(conImporte(valores));
  const hay = mapa(lo.lineas);
  const sinTocar = (categoria: string): boolean =>
    antes.has(categoria) && antes.get(categoria) === ahora.get(categoria);

  const lineas = [
    ...[...ahora].flatMap(([categoria, valor]): readonly Linea[] => {
      if (!sinTocar(categoria)) return [{ categoria, valor }];
      const suyo = hay.get(categoria);
      // Se quitó en otro teléfono, y aquí no se ha dicho nada de ella.
      return suyo === undefined ? [] : [{ categoria, valor: suyo }];
    }),
    // Las que llegaron mientras se escribía.
    ...lo.lineas.filter(({ categoria }) => !ahora.has(categoria) && !antes.has(categoria)),
  ];
  const quedan = mapa(lineas);
  return {
    ...lo,
    ingreso: valores.ingreso === alAbrir.ingreso ? lo.ingreso : valores.ingreso,
    lineas,
    soloEsteMes: lo.soloEsteMes.filter(
      ({ categoria, valor }) =>
        quedan.get(categoria) !== valor &&
        (sinTocar(categoria) || (!ahora.has(categoria) && !antes.has(categoria))),
    ),
  };
}

/** Lo que ha venido entrando, de los tres meses enteros de antes que tengan algo. */
export function ingresoMedio(
  finanzas: Finanzas,
  libro: Libro,
  hoy: string,
  moneda: Moneda,
): number | null {
  const suyos = ultimosMeses(moverClave(hoy.slice(0, 7), -1), 3)
    .map((mes) => totalesDe(finanzas, libro, periodoDeMes(mes), moneda).ingresos)
    .filter((uno) => uno > 0);
  return suyos.length === 0
    ? null
    : Math.round(suyos.reduce((total, uno) => total + uno, 0) / suyos.length);
}
