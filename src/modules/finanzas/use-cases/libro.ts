// El libro: qué le hace cada movimiento a cada cuenta, a cada deuda y a cada ahorro.
//
// Los saldos no se guardan. Se cuentan siempre desde el principio, con lo que hay apuntado: un
// saldo guardado aparte y otro que sale de sumar acabarían sin decir lo mismo, y no habría forma
// de saber cuál miente. Son sumas de enteros: con miles de movimientos no se nota.
//
// Todo lo que se dice aquí es **lo apuntado**, no lo que tiene el banco.
import type { Moneda } from '@shared/i18n/dinero';

import type { Ahorro, Cuenta, Deuda, Finanzas, Movimiento } from '../models/finanzas';

export interface Libro {
  /** El saldo de cada cuenta. */
  readonly cuentas: ReadonlyMap<string, number>;
  /** Lo que queda por pagar de cada deuda. Negativo si se pagó de más. */
  readonly deudas: ReadonlyMap<string, number>;
  /** Lo que hay apartado en cada ahorro. */
  readonly ahorros: ReadonlyMap<string, number>;
  /** De cada movimiento, cuánto es gasto. Solo los que tienen algo. */
  readonly gastos: ReadonlyMap<string, number>;
}

/** Lo que llega a la otra parte: es otra cifra solo si es otra moneda. */
export const loQueLlega = ({ valor, valorDestino }: Movimiento): number => valorDestino ?? valor;

/** Del más antiguo al más nuevo. Los del mismo día, como se fueron apuntando. */
export const enOrden = (uno: Movimiento, otro: Movimiento): number =>
  uno.dia.localeCompare(otro.dia) ||
  uno.creadoEn.localeCompare(otro.creadoEn) ||
  uno.id.localeCompare(otro.id);

interface Apunte {
  readonly cuenta: string;
  readonly cuanto: number;
}

/** Lo que suma o resta en las cuentas. */
export function enLasCuentas(movimiento: Movimiento): readonly Apunte[] {
  const { tipo, valor, cuenta, cuentaDestino } = movimiento;
  const en = (cual: string | null, cuanto: number): readonly Apunte[] =>
    cual === null ? [] : [{ cuenta: cual, cuanto }];
  switch (tipo) {
    case 'ingreso':
    case 'prestamo':
    case 'ajuste':
      return en(cuenta, valor);
    case 'gasto':
    case 'pago':
      return en(cuenta, -valor);
    case 'traspaso':
    case 'aporte':
      return [...en(cuenta, -valor), ...en(cuentaDestino, loQueLlega(movimiento))];
    case 'retiro':
      return [...en(cuenta, valor), ...en(cuentaDestino, -loQueLlega(movimiento))];
  }
}

/** Lo que sube o baja una deuda. */
export function enLaDeuda(movimiento: Movimiento): number {
  const { tipo, valor, interes } = movimiento;
  switch (tipo) {
    // Lo que se compra con la tarjeta, y lo que se pide de más.
    case 'gasto':
    case 'prestamo':
      return loQueLlega(movimiento);
    case 'ajuste':
      return valor;
    // Los intereses se pagan, pero no quitan deuda.
    case 'pago':
      return interes - loQueLlega(movimiento);
    default:
      return 0;
  }
}

/** Lo que sube o baja lo apartado. */
export function enElAhorro(movimiento: Movimiento): number {
  switch (movimiento.tipo) {
    case 'aporte':
      return loQueLlega(movimiento);
    case 'retiro':
    case 'gasto':
      return -loQueLlega(movimiento);
    default:
      return 0;
  }
}

/**
 * Lo que había al empezar ya cuenta con lo de antes: un gasto de la semana pasada, apuntado hoy en
 * una cuenta que empezó hoy, es un gasto de la semana pasada y no toca su saldo.
 */
export const esDeAntes = (
  { dia }: Pick<Movimiento, 'dia'>,
  { desde }: { desde: string },
): boolean => dia < desde;

export function abrirLibro({ cuentas, deudas, ahorros, movimientos }: Finanzas): Libro {
  const porId = <T extends { readonly id: string }>(unos: readonly T[]) =>
    new Map(unos.map((uno) => [uno.id, uno]));
  const cualCuenta = porId(cuentas);
  const cualDeuda = porId(deudas);
  const cualAhorro = porId(ahorros);
  const alEmpezar = (unos: readonly (Cuenta | Deuda | Ahorro)[]) =>
    new Map(unos.map(({ id, inicial }) => [id, inicial]));

  const saldos = alEmpezar(cuentas);
  const porPagar = alEmpezar(deudas);
  const apartado = alEmpezar(ahorros);
  const gastos = new Map<string, number>();
  /** Lo comprado con cada deuda que aún no se ha pagado: ya contó como gasto ese día. */
  const compras = new Map<string, number>();

  const mover = (
    en: Map<string, number>,
    cual: { readonly id: string; readonly desde: string } | undefined,
    movimiento: Movimiento,
    cuanto: number,
  ): void => {
    if (cual === undefined || cuanto === 0 || esDeAntes(movimiento, cual)) return;
    en.set(cual.id, (en.get(cual.id) ?? 0) + cuanto);
  };

  for (const movimiento of [...movimientos].sort(enOrden)) {
    const { id, tipo, valor, interes, deudaId, ahorroId } = movimiento;
    for (const { cuenta, cuanto } of enLasCuentas(movimiento)) {
      mover(saldos, cualCuenta.get(cuenta), movimiento, cuanto);
    }
    const deuda = deudaId === null ? undefined : cualDeuda.get(deudaId);
    mover(porPagar, deuda, movimiento, enLaDeuda(movimiento));
    mover(
      apartado,
      ahorroId === null ? undefined : cualAhorro.get(ahorroId),
      movimiento,
      enElAhorro(movimiento),
    );

    if (tipo === 'gasto') {
      gastos.set(id, valor);
      if (deudaId !== null) {
        compras.set(deudaId, (compras.get(deudaId) ?? 0) + loQueLlega(movimiento));
      }
    }
    if (tipo === 'pago') {
      // Al pagar la tarjeta, lo comprado con ella ya se contó: solo es gasto nuevo lo demás.
      const pagado = loQueLlega(movimiento);
      const sinPagar = deudaId === null ? 0 : (compras.get(deudaId) ?? 0);
      const deLoComprado = Math.min(sinPagar, Math.max(0, pagado - interes));
      if (deudaId !== null) compras.set(deudaId, sinPagar - deLoComprado);
      const nuevo = pagado - deLoComprado;
      // En la moneda de la cuenta de la que sale.
      if (nuevo > 0)
        gastos.set(id, pagado === valor ? nuevo : Math.round((valor * nuevo) / pagado));
    }
  }
  return { cuentas: saldos, deudas: porPagar, ahorros: apartado, gastos };
}

// ── Lo que hay hoy ───────────────────────────────────────────────────────

export interface LoQueHayHoy {
  readonly moneda: Moneda;
  /** `false` si no se ha apuntado ninguna cuenta de esta moneda: entonces no se sabe. */
  readonly conCuentas: boolean;
  /** Lo que se puede usar sin tocar lo apartado. Puede ser negativo. */
  readonly disponible: number;
  readonly ahorros: number;
  readonly deudas: number;
  /** Lo que se tiene menos lo que se debe. Según lo apuntado. */
  readonly patrimonio: number;
}

export function loQueHayHoy(finanzas: Finanzas, libro: Libro, moneda: Moneda): LoQueHayHoy {
  const suma = (unos: readonly number[]): number => unos.reduce((total, uno) => total + uno, 0);
  const abiertas = finanzas.cuentas.filter((una) => !una.cerrada && una.moneda === moneda);
  const saldoDe = ({ id }: Cuenta): number => libro.cuentas.get(id) ?? 0;
  const paraGuardar = abiertas.filter(({ tipo }) => tipo === 'ahorros');
  const paraUsar = abiertas.filter(({ tipo }) => tipo !== 'ahorros');

  // Lo apartado en una cuenta de ahorros ya está en su saldo. En las demás, hay que quitarlo de lo
  // disponible; y lo que está en casa o en otro sitio, sumarlo.
  const idsDeGuardar = new Set(paraGuardar.map(({ id }) => id));
  const idsDeUsar = new Set(paraUsar.map(({ id }) => id));
  const aparte = finanzas.ahorros.filter(
    (uno) =>
      !uno.cerrado &&
      uno.moneda === moneda &&
      !(uno.cuenta !== null && idsDeGuardar.has(uno.cuenta)),
  );
  const apartadoEn = ({ id }: Ahorro): number => Math.max(0, libro.ahorros.get(id) ?? 0);

  const disponible =
    suma(paraUsar.map(saldoDe)) -
    suma(aparte.filter(({ cuenta }) => cuenta !== null && idsDeUsar.has(cuenta)).map(apartadoEn));
  const ahorros = suma(paraGuardar.map(saldoDe)) + suma(aparte.map(apartadoEn));
  const deudas = suma(
    finanzas.deudas
      .filter((una) => una.moneda === moneda)
      .map(({ id }) => Math.max(0, libro.deudas.get(id) ?? 0)),
  );
  return {
    moneda,
    conCuentas: abiertas.length > 0,
    disponible,
    ahorros,
    deudas,
    patrimonio: disponible + ahorros - deudas,
  };
}

/** Las monedas que se usan, la suya primero. Nunca se suman unas con otras. */
export function monedasEnUso(finanzas: Finanzas): readonly Moneda[] {
  const { ajustes, cuentas, movimientos, deudas, ahorros, fijos } = finanzas;
  return [
    ...new Set([
      ajustes.moneda,
      ...[cuentas, deudas, ahorros, fijos, movimientos].flatMap((unos) =>
        unos.map(({ moneda }) => moneda),
      ),
    ]),
  ];
}

// ── Cuadrar con el banco ─────────────────────────────────────────────────

/** Cuándo se tocó por última vez lo que cuenta de un movimiento. */
const ultimoCambio = ({ cambios, creadoEn }: Movimiento): string =>
  cambios.reduce((ultimo, { cuando }) => (cuando > ultimo ? cuando : ultimo), creadoEn);

/**
 * Se comparó con el banco después de apuntarlo, y desde entonces no se ha tocado. Se deduce: una
 * marca puesta a mano seguiría diciendo que sí después de cambiar el valor.
 */
export function estaCuadrado(movimiento: Movimiento, cuentas: readonly Cuenta[]): boolean {
  const suyas = enLasCuentas(movimiento).map(({ cuenta }) => cuenta);
  if (suyas.length === 0) return false;
  const cambio = ultimoCambio(movimiento);
  return suyas.every((id) =>
    cuentas
      .find((una) => una.id === id)
      ?.cuadres.some(({ dia, cuando }) => dia >= movimiento.dia && cuando >= cambio),
  );
}
