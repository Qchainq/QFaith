// La lista de movimientos: cuáles se ven, y repartidos por meses y por días.
import { decimalesDe, type Moneda } from '@shared/i18n/dinero';
import type { TipoDeMovimiento } from '@shared/services/contenido/finanzas';
import {
  igualar,
  palabrasDe,
  prepararTexto,
  tienePalabra,
} from '@shared/services/contenido/palabras';

import type { Movimiento } from '../models/finanzas';
import type { FiltroDeMovimientos } from '../models/vistas';
import type { Libro } from './libro';
import { categoriaDeGasto } from './periodo';

/** Bajo qué categoría cuenta, o `null` si ni entra ni sale: un traspaso no es de ninguna. */
export function categoriaDe(movimiento: Movimiento): string | null {
  if (movimiento.tipo === 'ingreso') return movimiento.categoria ?? 'otrosIngresos';
  return movimiento.tipo === 'gasto' || movimiento.tipo === 'pago'
    ? categoriaDeGasto(movimiento)
    : null;
}

/** Los nombres de una línea: en un movimiento van seguidos, separados por comas. */
export const personasDe = ({ persona }: Pick<Movimiento, 'persona'>): readonly string[] =>
  persona
    .split(',')
    .map((nombre) => nombre.trim())
    .filter((nombre) => nombre !== '');

const esta = (unos: readonly string[], este: string): boolean =>
  unos.some((uno) => igualar(uno) === igualar(este));

const pasa = (movimiento: Movimiento, filtro: FiltroDeMovimientos): boolean => {
  const { tipo, cuenta, categoria, deudaId, ahorroId, etiqueta, persona, mes } = filtro;
  return (
    (tipo === undefined || movimiento.tipo === tipo) &&
    (cuenta === undefined || movimiento.cuenta === cuenta || movimiento.cuentaDestino === cuenta) &&
    (categoria === undefined || categoriaDe(movimiento) === categoria) &&
    (deudaId === undefined || movimiento.deudaId === deudaId) &&
    (ahorroId === undefined || movimiento.ahorroId === ahorroId) &&
    (etiqueta === undefined || esta(movimiento.etiquetas, etiqueta)) &&
    (persona === undefined || esta(personasDe(movimiento), persona)) &&
    (mes === undefined || movimiento.dia.startsWith(mes))
  );
};

/** Cómo se llaman las cosas de un movimiento: por ahí también se busca. */
export type NombresPara = (movimiento: Movimiento) => readonly (string | null)[];

/** «45000» y «45.000» son lo mismo para quien lo busca. */
const elValor = ({ valor, moneda }: Movimiento): string => {
  const entero = String(Math.floor(Math.abs(valor) / 10 ** decimalesDe(moneda)));
  return `${entero} ${entero.replace(/\B(?=(\d{3})+$)/g, ' ')}`;
};

/** Los que pasan el filtro y tienen todas las palabras. En el mismo orden. */
export function losQueSeVen(
  movimientos: readonly Movimiento[],
  filtro: FiltroDeMovimientos,
  nombres: NombresPara,
): readonly Movimiento[] {
  const buscadas = palabrasDe(filtro.palabras ?? '');
  const filtrados = movimientos.filter((uno) => pasa(uno, filtro));
  if (buscadas.length === 0) return filtrados;
  return filtrados.filter((uno) => {
    const texto = prepararTexto(
      [
        uno.descripcion,
        uno.nota,
        uno.persona,
        ...uno.etiquetas,
        ...nombres(uno).filter((nombre) => nombre !== null),
        elValor(uno),
      ].join(' '),
    );
    return buscadas.every((palabra) => tienePalabra(texto, palabra));
  });
}

// ── Por meses y por días ─────────────────────────────────────────────────

export interface TotalDelMes {
  readonly moneda: Moneda;
  readonly entra: number;
  readonly sale: number;
}

export type TramoDeLaLista =
  | {
      readonly clase: 'mes';
      /** `AAAA-MM`. */
      readonly mes: string;
      /** De lo que se ve, una por moneda. Vacío si nada entra ni sale: solo hubo traspasos. */
      readonly totales: readonly TotalDelMes[];
    }
  | {
      readonly clase: 'dia';
      readonly dia: string;
      readonly movimientos: readonly Movimiento[];
    };

/** Vienen del último al primero, y así se quedan. */
export function porMesesYDias(
  movimientos: readonly Movimiento[],
  { gastos }: Pick<Libro, 'gastos'>,
  monedas: readonly Moneda[],
): readonly TramoDeLaLista[] {
  const meses = new Map<string, Map<string, Movimiento[]>>();
  for (const uno of movimientos) {
    const mes = uno.dia.slice(0, 7);
    const dias = meses.get(mes) ?? new Map<string, Movimiento[]>();
    meses.set(mes, dias);
    const suyos = dias.get(uno.dia) ?? [];
    dias.set(uno.dia, suyos);
    suyos.push(uno);
  }
  return [...meses].flatMap(([mes, dias]): readonly TramoDeLaLista[] => {
    const todos = [...dias.values()].flat();
    const totales = monedas
      .map((moneda): TotalDelMes => {
        const suyos = todos.filter((uno) => uno.moneda === moneda);
        return {
          moneda,
          entra: suyos.reduce(
            (total, { tipo, valor }) => total + (tipo === 'ingreso' ? valor : 0),
            0,
          ),
          sale: suyos.reduce((total, { id }) => total + (gastos.get(id) ?? 0), 0),
        };
      })
      .filter(({ entra, sale }) => entra !== 0 || sale !== 0);
    return [
      { clase: 'mes', mes, totales },
      ...[...dias].map(([dia, suyos]): TramoDeLaLista => ({
        clase: 'dia',
        dia,
        movimientos: suyos,
      })),
    ];
  });
}

// ── Por qué se puede filtrar ─────────────────────────────────────────────

export interface LoQueSeFiltra {
  readonly tipos: readonly TipoDeMovimiento[];
  readonly cuentas: readonly string[];
  readonly categorias: readonly string[];
  readonly etiquetas: readonly string[];
  readonly personas: readonly string[];
}

/** Lo más usado, delante. Lo que se escribió de dos maneras cuenta una vez, como la última. */
function porUso<T extends string>(unos: readonly T[]): readonly T[] {
  const veces = new Map<string, { readonly como: T; cuantas: number }>();
  for (const uno of unos) {
    const clave = igualar(uno);
    const ya = veces.get(clave);
    if (ya === undefined) veces.set(clave, { como: uno, cuantas: 1 });
    else ya.cuantas += 1;
  }
  return [...veces.values()]
    .sort((una, otra) => otra.cuantas - una.cuantas)
    .map(({ como }) => como);
}

/** Solo lo que hay: un filtro que no encuentra nada no ayuda a nadie. */
export const loQueSeFiltra = (movimientos: readonly Movimiento[]): LoQueSeFiltra => {
  const hay = (unos: readonly (string | null)[]): readonly string[] =>
    porUso(unos.filter((uno) => uno !== null));
  return {
    tipos: porUso(movimientos.map(({ tipo }) => tipo)),
    cuentas: hay(movimientos.flatMap(({ cuenta, cuentaDestino }) => [cuenta, cuentaDestino])),
    categorias: hay(movimientos.map(categoriaDe)),
    etiquetas: hay(movimientos.flatMap(({ etiquetas }) => etiquetas)),
    personas: hay(movimientos.flatMap(personasDe)),
  };
};
