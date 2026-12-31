// Cómo va una deuda: cuánto queda, cuánto se ha avanzado y si con su cuota baja de verdad.
import { mesDe } from '@shared/i18n/calendario';
import type { Moneda } from '@shared/i18n/dinero';

import type { Ajustes, Deuda, Finanzas, MetodoDePago, Movimiento } from '../models/finanzas';
import { compromisoDe, historiaDe, type HistoriaDeVeces } from './historiaDeVeces';
import { alMes, tasaDelMes } from './interes';
import type { Libro } from './libro';
import { claveDeMes, moverClave } from './periodo';
import { enPlan, simular, type Simulacion } from './planDeDeudas';

/**
 * `sinSaldo` es la tarjeta con la que ahora no se debe nada: no se ha terminado de nada, se sigue
 * usando.
 */
export type EstadoDeDeuda = 'saldada' | 'sinSaldo' | 'cuotaAtras' | 'alDia';

export interface ComoVaUnaDeuda {
  readonly estado: EstadoDeDeuda;
  /** Lo que queda por pagar. Nunca menos que nada. */
  readonly saldo: number;
  /** Lo que se pagó de más. */
  readonly deMas: number;
  /** Desde cuánto se cuenta el avance. */
  readonly deCuanto: number;
  readonly pagado: number;
  /** De 0 a 1. `null` en una tarjeta: sube y baja, y no avanza hacia ningún sitio. */
  readonly parte: number | null;
  readonly cuotasPagadas: number;
  /** `null` si no se ha dicho cuántas son. */
  readonly cuotasQueQuedan: number | null;
  /** Los intereses de un mes, con lo que se debe hoy. */
  readonly interesDelMes: number;
  /** Lo que se paga en cuotas en un mes. */
  readonly alMes: number;
  /** Los intereses del mes se llevan la cuota entera: así no se acaba. */
  readonly noBaja: boolean;
  /** De una tarjeta con tope, lo que aún se podría usar. */
  readonly cupoLibre: number | null;
  readonly veces: HistoriaDeVeces;
}

const SIN_VECES: HistoriaDeVeces = { vencidas: [], proxima: null, pasadas: [] };

export const saldoDe = (libro: Pick<Libro, 'deudas'>, { id }: Pick<Deuda, 'id'>): number =>
  Math.max(0, libro.deudas.get(id) ?? 0);

/** Pagos de esa deuda desde que se apunta aquí. Del último al primero, como llegan. */
export const pagosDe = (deuda: Deuda, movimientos: readonly Movimiento[]) =>
  movimientos.filter(
    ({ tipo, deudaId, dia }) => tipo === 'pago' && deudaId === deuda.id && dia >= deuda.desde,
  );

/**
 * Las cuotas pagadas aquí desde un día. Con fecha de pago, solo cuentan las que son de una vez: un
 * abono de más baja la deuda, y no es una cuota.
 */
export const cuotasDesde = (
  deuda: Deuda,
  movimientos: readonly Movimiento[],
  primera: string | null,
): number =>
  pagosDe(deuda, movimientos).filter(({ origen }) =>
    primera === null ? true : origen !== null && origen.dia >= primera,
  ).length;

export function comoVaLaDeuda(
  deuda: Deuda,
  finanzas: Finanzas,
  libro: Libro,
  hoy: string,
): ComoVaUnaDeuda {
  const { cuota, cuotas, cuando, cupo, tipo } = deuda;
  const segunElLibro = libro.deudas.get(deuda.id) ?? deuda.inicial;
  const saldo = Math.max(0, segunElLibro);
  const esTarjeta = tipo === 'tarjeta';

  // Si se pidió más después, se cuenta desde lo más que se ha llegado a saber que se debía.
  const deCuanto = Math.max(deuda.valorInicial ?? 0, deuda.inicial, saldo);
  const pagado = deCuanto - saldo;
  const compromiso = compromisoDe(finanzas, libro, deuda.id);
  // Sin día de pago, o ya saldada: no pide nada.
  const veces = compromiso === null ? SIN_VECES : historiaDe(compromiso, finanzas.movimientos, hoy);
  const cuotasPagadas =
    deuda.pagadasAntes + cuotasDesde(deuda, finanzas.movimientos, cuando?.primera ?? null);

  const alMesPaga = cuota === null ? 0 : alMes(cuota, cuando);
  const interesDelMes = Math.round(saldo * tasaDelMes(deuda.tasa, deuda.tasaEs));
  return {
    estado:
      saldo === 0
        ? esTarjeta
          ? 'sinSaldo'
          : 'saldada'
        : veces.vencidas.length > 0
          ? 'cuotaAtras'
          : 'alDia',
    saldo,
    deMas: Math.max(0, -segunElLibro),
    deCuanto,
    pagado,
    parte: esTarjeta || deCuanto === 0 ? null : pagado / deCuanto,
    cuotasPagadas: cuotas === null ? cuotasPagadas : Math.min(cuotas, cuotasPagadas),
    cuotasQueQuedan: cuotas === null ? null : Math.max(0, cuotas - cuotasPagadas),
    interesDelMes,
    alMes: alMesPaga,
    noBaja: saldo > 0 && alMesPaga > 0 && interesDelMes >= alMesPaga,
    cupoLibre: cupo === null ? null : Math.max(0, cupo - saldo),
    veces,
  };
}

/** El día en que se acabó, que es el del último pago. */
export const saldadaEl = (deuda: Deuda, movimientos: readonly Movimiento[]): string | null =>
  pagosDe(deuda, movimientos)[0]?.dia ?? null;

// ── El plan ──────────────────────────────────────────────────────────────

export interface PlanDeDeudas {
  readonly deudas: readonly Deuda[];
  /** Lo que se debe entre todas, hoy. */
  readonly saldo: number;
  /** Lo que suman las cuotas en un mes. */
  readonly enCuotas: number;
  /** Cada una con su cuota y nada más. */
  readonly comoAhora: Simulacion;
  readonly bola: Simulacion;
  readonly avalancha: Simulacion;
  /** Las que no dicen su cuota o su tasa: el cálculo las da por cero. */
  readonly sinCuota: readonly Deuda[];
  readonly sinTasa: readonly Deuda[];
  /** Las que con su cuota no bajan. */
  readonly noBajan: readonly Deuda[];
}

/** Con las de una moneda: lo que sobra de unas no paga las otras sin cambiarlo antes. */
export function planDe(
  { deudas }: Pick<Finanzas, 'deudas'>,
  libro: Pick<Libro, 'deudas'>,
  moneda: Moneda,
  extra: number,
): PlanDeDeudas {
  const suyas = deudas.filter((una) => una.moneda === moneda && saldoDe(libro, una) > 0);
  const contadas = suyas.map((una) => enPlan(una, saldoDe(libro, una)));
  const noBajan = new Set(
    contadas
      .filter(({ saldo, tasa, cuota }) => cuota > 0 && Math.round(saldo * tasa) >= cuota)
      .map(({ id }) => id),
  );
  return {
    deudas: suyas,
    saldo: contadas.reduce((total, una) => total + una.saldo, 0),
    enCuotas: contadas.reduce((total, una) => total + una.cuota, 0),
    comoAhora: simular(contadas, null),
    bola: simular(contadas, 'bola', extra),
    avalancha: simular(contadas, 'avalancha', extra),
    sinCuota: suyas.filter(({ cuota }) => cuota === null || cuota === 0),
    sinTasa: suyas.filter(({ tasa }) => tasa === null),
    noBajan: suyas.filter(({ id }) => noBajan.has(id)),
  };
}

/** Lo extra se dice en la moneda de la persona: con las de otra, no se cuenta. */
export const extraEn = (
  { moneda: suya, extra }: Pick<Ajustes, 'moneda' | 'extra'>,
  moneda: Moneda,
): number => (moneda === suya ? extra : 0);

/** `AAAA-MM`: el mes en que se acabaría. */
export const mesDelFin = (hoy: string, meses: number): string =>
  moverClave(claveDeMes(mesDe(hoy)), meses);

/** En qué se distinguen las dos, con las cifras de la persona. */
export interface Diferencia {
  /** Lo que la avalancha ahorra en intereses. */
  readonly menosIntereses: number;
  /** Cuántos meses antes se acaba la primera con la bola de nieve. */
  readonly laPrimeraAntes: number;
}

export function diferenciaEntre({ bola, avalancha }: Pick<PlanDeDeudas, 'bola' | 'avalancha'>) {
  const primera = ({ orden }: Simulacion): number =>
    orden.length === 0 ? 0 : Math.min(...orden.map(({ mes }) => mes));
  return bola.meses === null || avalancha.meses === null
    ? null
    : ({
        menosIntereses: Math.max(0, bola.intereses - avalancha.intereses),
        laPrimeraAntes: Math.max(0, primera(avalancha) - primera(bola)),
      } satisfies Diferencia);
}

/** A cuál va lo extra este mes. `null` si no queda ninguna. */
export function laQueTocaAhora(
  plan: PlanDeDeudas,
  metodo: MetodoDePago,
  libro: Pick<Libro, 'deudas'>,
): Deuda | null {
  const saldo = (una: Deuda): number => saldoDe(libro, una);
  const tasa = (una: Deuda): number => tasaDelMes(una.tasa, una.tasaEs);
  // El mismo orden que usa la simulación.
  const [primera] = [...plan.deudas].sort((una, otra) =>
    metodo === 'bola'
      ? saldo(una) - saldo(otra) || tasa(otra) - tasa(una)
      : tasa(otra) - tasa(una) || saldo(una) - saldo(otra),
  );
  return primera ?? null;
}
