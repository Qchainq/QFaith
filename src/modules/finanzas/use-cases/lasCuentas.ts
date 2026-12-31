// Dónde está el dinero: las cuentas con su saldo, y cuánto suman.
import type { Moneda } from '@shared/i18n/dinero';

import type { Cuadre, Cuenta, Finanzas, Movimiento } from '../models/finanzas';
import { enLasCuentas, esDeAntes, type Libro } from './libro';

export interface CuentaConSaldo {
  readonly cuenta: Cuenta;
  readonly saldo: number;
}

export interface CuentasDeUnaMoneda {
  readonly moneda: Moneda;
  /** Las de cada día, y cuánto suman. */
  readonly paraUsar: readonly CuentaConSaldo[];
  readonly suman: number;
  /** De ahí, lo que está apartado para algún ahorro. */
  readonly apartado: number;
  /** Las de ahorro van aparte: juntas, parecería que se puede gastar todo. */
  readonly paraGuardar: readonly CuentaConSaldo[];
  readonly guardan: number;
}

const suma = (unas: readonly CuentaConSaldo[]): number =>
  unas.reduce((total, { saldo }) => total + saldo, 0);

/** Lo apartado en una cuenta para sus ahorros abiertos. */
export const apartadoEn = (
  { ahorros }: Pick<Finanzas, 'ahorros'>,
  libro: Pick<Libro, 'ahorros'>,
  cuentaId: string,
): readonly { readonly id: string; readonly nombre: string; readonly cuanto: number }[] =>
  ahorros
    .filter(({ cuenta, cerrado }) => cuenta === cuentaId && !cerrado)
    .map(({ id, nombre }) => ({ id, nombre, cuanto: Math.max(0, libro.ahorros.get(id) ?? 0) }))
    .filter(({ cuanto }) => cuanto > 0);

/** Por monedas, que no se suman entre ellas. Las cerradas, a un lado. */
export function repartirCuentas(
  finanzas: Finanzas,
  libro: Libro,
  monedas: readonly Moneda[],
): {
  readonly abiertas: readonly CuentasDeUnaMoneda[];
  readonly cerradas: readonly CuentaConSaldo[];
} {
  const todas = finanzas.cuentas.map((cuenta): CuentaConSaldo => ({
    cuenta,
    saldo: libro.cuentas.get(cuenta.id) ?? 0,
  }));
  const abiertas = monedas
    .map((moneda): CuentasDeUnaMoneda => {
      const suyas = todas.filter(({ cuenta }) => !cuenta.cerrada && cuenta.moneda === moneda);
      const paraUsar = suyas.filter(({ cuenta }) => cuenta.tipo !== 'ahorros');
      const paraGuardar = suyas.filter(({ cuenta }) => cuenta.tipo === 'ahorros');
      return {
        moneda,
        paraUsar,
        suman: suma(paraUsar),
        apartado: paraUsar
          .flatMap(({ cuenta }) => apartadoEn(finanzas, libro, cuenta.id))
          .reduce((total, { cuanto }) => total + cuanto, 0),
        paraGuardar,
        guardan: suma(paraGuardar),
      };
    })
    .filter(({ paraUsar, paraGuardar }) => paraUsar.length + paraGuardar.length > 0);
  return { abiertas, cerradas: todas.filter(({ cuenta }) => cuenta.cerrada) };
}

/** Los que la mueven, del último al primero, y cuántos son de antes de empezar a llevarla. */
export function losDeLaCuenta(
  movimientos: readonly Movimiento[],
  cuenta: Pick<Cuenta, 'id' | 'desde'>,
): { readonly suyos: readonly Movimiento[]; readonly deAntes: number } {
  const suyos = movimientos.filter((uno) =>
    enLasCuentas(uno).some((apunte) => apunte.cuenta === cuenta.id),
  );
  return { suyos, deAntes: suyos.filter((uno) => esDeAntes(uno, cuenta)).length };
}

/** La última vez que se comparó con lo que había de verdad. */
export const ultimoCuadre = ({ cuadres }: Pick<Cuenta, 'cuadres'>): Cuadre | null =>
  cuadres.reduce<Cuadre | null>(
    (ultimo, uno) => (ultimo === null || uno.cuando >= ultimo.cuando ? uno : ultimo),
    null,
  );
