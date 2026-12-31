// Los primeros pasos: qué cuentas se proponen, cuáles se crean y por dónde se sigue.
import { decimalesDe, type Moneda } from '@shared/i18n/dinero';
import type { TipoDeCuenta } from '@shared/services/contenido/finanzas';
import { igualar } from '@shared/services/contenido/palabras';

import { claveDe } from '../models/clave';
import {
  ESPACIO_PERSONAL,
  type ContenidoCuenta,
  type Cuenta,
  type Finanzas,
  type QueSeQuierePrimero,
} from '../models/finanzas';
import type { Vista } from '../models/vistas';
import { presupuestoVigente } from './presupuesto';

const SITIOS = [
  { id: 'efectivo', tipo: 'efectivo', en: 'todas' },
  { id: 'banco', tipo: 'banco', en: 'todas' },
  // Por su nombre solo donde existen. Fuera de Colombia, la billetera de cada quien.
  { id: 'nequi', tipo: 'billetera', en: 'COP' },
  { id: 'daviplata', tipo: 'billetera', en: 'COP' },
  { id: 'billetera', tipo: 'billetera', en: 'otras' },
  { id: 'ahorros', tipo: 'ahorros', en: 'todas' },
] as const satisfies readonly {
  readonly id: string;
  readonly tipo: TipoDeCuenta;
  readonly en: 'todas' | 'COP' | 'otras';
}[];
export type Sitio = (typeof SITIOS)[number];
export type IdDeSitio = Sitio['id'];

/** Lo que se ha puesto en cada uno. Con `null`, está elegido y no se sabe cuánto hay. */
export type LoPuesto = Readonly<Partial<Record<IdDeSitio, number | null>>>;

/** Los que se proponen: los de su moneda, menos los que ya están apuntados con ese nombre. */
export const sitiosParaEmpezar = (
  moneda: Moneda,
  cuentas: readonly Pick<Cuenta, 'nombre'>[],
  nombreDe: (sitio: IdDeSitio) => string,
): readonly Sitio[] => {
  const hay = new Set(cuentas.map(({ nombre }) => igualar(nombre.trim())));
  return SITIOS.filter(
    ({ id, en }) =>
      (en === 'todas' || (en === 'COP') === (moneda === 'COP')) && !hay.has(igualar(nombreDe(id))),
  );
};

/** Las que se guardan. Lo que no se sabe empieza en cero, y se dice al preguntarlo. */
export const cuentasPorCrear = (
  sitios: readonly Sitio[],
  puesto: LoPuesto,
  {
    moneda,
    hoy,
    nombreDe,
  }: {
    readonly moneda: Moneda;
    readonly hoy: string;
    readonly nombreDe: (sitio: IdDeSitio) => string;
  },
): readonly ContenidoCuenta[] =>
  sitios
    .filter(({ id }) => puesto[id] !== undefined)
    .map(({ id, tipo }) => ({
      clase: 'cuenta',
      espacio: ESPACIO_PERSONAL,
      nombre: nombreDe(id),
      tipo,
      moneda,
      inicial: puesto[id] ?? 0,
      desde: hoy,
      cuadres: [],
      cerrada: false,
      nota: '',
    }));

/**
 * Lo ya escrito, al cambiar de moneda. Se guarda en la parte más pequeña de cada una: sin esto,
 * 50.000 pesos pasarían a leerse como 500 dólares.
 */
export function puestoEnOtraMoneda(puesto: LoPuesto, de: Moneda, a: Moneda): LoPuesto {
  const por = 10 ** (decimalesDe(a) - decimalesDe(de));
  return Object.fromEntries(
    Object.entries(puesto).map(([id, valor]) => [
      id,
      valor === null ? null : Math.round(valor * por),
    ]),
  );
}

/** A dónde se va al acabar. A quien ya tiene de eso, a verlo; si no, a poner lo primero. */
export function porDondeSeSigue(
  primero: QueSeQuierePrimero | null,
  finanzas: Finanzas,
  hoy: string,
): Vista | null {
  const mes = hoy.slice(0, 7);
  switch (primero) {
    case null:
      return null;
    case 'registrar':
      return { nombre: 'escribir', clave: claveDe('movimiento', { como: 'gasto' }) };
    case 'presupuesto':
      return presupuestoVigente(finanzas, mes) === null
        ? { nombre: 'escribir', clave: claveDe('presupuesto', { id: mes }) }
        : { nombre: 'presupuesto' };
    case 'deudas':
      return finanzas.deudas.length === 0
        ? { nombre: 'escribir', clave: claveDe('deuda') }
        : { nombre: 'deudas' };
    case 'ahorro':
      return finanzas.ahorros.length === 0
        ? { nombre: 'escribir', clave: claveDe('ahorro') }
        : { nombre: 'ahorros' };
  }
}
