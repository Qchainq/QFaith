// Cuánto se tarda en salir de las deudas, y cuánto cuesta.
//
// Dos formas conocidas de repartir lo mismo: **bola de nieve**, primero la más pequeña, que se nota
// antes; **avalancha**, primero la de más interés, que sale más barata. No se dice cuál es mejor: se
// enseñan las dos con las cifras de la persona, y elige ella.
//
// Se cuenta mes a mes: se añaden los intereses, se paga la cuota de cada una, y lo que sobra —lo
// extra y las cuotas de las que ya se acabaron— va entero a la que toca.
import { proximasVeces } from '@modules/agenda/models/repeticion';

import type { Deuda, MetodoDePago } from '../models/finanzas';
import { alMes, tasaDelMes, tasaPorVez } from './interes';

/** Cincuenta años. Más allá no es un plan: con esa cuota no se acaba. */
const MESES_COMO_MUCHO = 600;
/** Si llega a deber tantas veces lo de hoy, ya no se acaba. */
const SE_FUE = 10;

export interface DeudaEnPlan {
  readonly id: string;
  readonly saldo: number;
  /** Al mes, en tanto por uno. */
  readonly tasa: number;
  /** Al mes. */
  readonly cuota: number;
}

export const enPlan = (deuda: Deuda, saldo: number): DeudaEnPlan => ({
  id: deuda.id,
  saldo,
  tasa: tasaDelMes(deuda.tasa, deuda.tasaEs),
  cuota: deuda.cuota === null ? 0 : alMes(deuda.cuota, deuda.cuando),
});

export interface Simulacion {
  /** `null` si pagando eso no se acaba nunca: la cuota no llega ni a los intereses. */
  readonly meses: number | null;
  readonly intereses: number;
  /** En qué orden se acaban, y en qué mes cada una. */
  readonly orden: readonly { readonly id: string; readonly mes: number }[];
  /** Lo que queda al empezar y al acabar cada mes. */
  readonly curva: readonly number[];
  /** Las que no se acaban, si las hay. */
  readonly sinFin: readonly string[];
}

const PRIMERO: Record<MetodoDePago, (una: DeudaEnPlan, otra: DeudaEnPlan) => number> = {
  bola: (una, otra) => una.saldo - otra.saldo || otra.tasa - una.tasa,
  avalancha: (una, otra) => otra.tasa - una.tasa || una.saldo - otra.saldo,
};

/** Sin `metodo`, cada una con su cuota y nada más: es como se está ahora. */
export function simular(
  deudas: readonly DeudaEnPlan[],
  metodo: MetodoDePago | null,
  extra = 0,
): Simulacion {
  // Quién va primero se decide al empezar: que otra se quede más pequeña por el camino no cambia el
  // plan que la persona ya tiene en la cabeza.
  const enSuOrden = [...deudas.filter(({ saldo }) => saldo > 0)].sort(
    metodo === null ? () => 0 : PRIMERO[metodo],
  );
  const queda = new Map(enSuOrden.map(({ id, saldo }) => [id, saldo]));
  const total = (): number => [...queda.values()].reduce((suma, uno) => suma + uno, 0);
  const orden: { id: string; mes: number }[] = [];
  const alEmpezar = total();
  const curva = [alEmpezar];
  let intereses = 0;
  const alMesEntre = enSuOrden.reduce((suma, { cuota }) => suma + cuota, 0) + extra;

  for (let mes = 1; mes <= MESES_COMO_MUCHO && total() > 0; mes += 1) {
    let libre = metodo === null ? 0 : alMesEntre;
    for (const { id, tasa, cuota } of enSuOrden) {
      const saldo = queda.get(id) ?? 0;
      if (saldo === 0) continue;
      const interes = Math.round(saldo * tasa);
      intereses += interes;
      const pago = Math.min(cuota, saldo + interes);
      queda.set(id, saldo + interes - pago);
      if (metodo !== null) libre -= pago;
    }
    for (const { id } of enSuOrden) {
      if (libre <= 0) break;
      const saldo = queda.get(id) ?? 0;
      const pago = Math.min(libre, saldo);
      queda.set(id, saldo - pago);
      libre -= pago;
    }
    for (const { id } of enSuOrden) {
      if (queda.get(id) === 0 && !orden.some((una) => una.id === id)) orden.push({ id, mes });
    }
    curva.push(total());
    // Los intereses se la llevan: no va a volver.
    if (total() > alEmpezar * SE_FUE) break;
  }
  const sinFin = [...queda].filter(([, saldo]) => saldo > 0).map(([id]) => id);
  return {
    meses: sinFin.length > 0 ? null : curva.length - 1,
    intereses,
    orden,
    curva,
    sinFin,
  };
}

export interface Fila {
  readonly numero: number;
  /** `null` si la deuda no tiene día. */
  readonly dia: string | null;
  readonly cuota: number;
  readonly interes: number;
  readonly capital: number;
  readonly queda: number;
}

/** Cuántas filas se enseñan como mucho: veinte años de cuotas. */
const FILAS_COMO_MUCHO = 240;

/**
 * Cuota a cuota: cuánto se va en intereses y cuánto baja la deuda. Vacía si no hay cuota, o si con
 * ella no se acaba.
 */
export function tablaDe(deuda: Deuda, saldo: number, desde: string): readonly Fila[] {
  const { cuota, cuando } = deuda;
  if (cuota === null || cuota === 0 || saldo <= 0) return [];
  const tasa = tasaPorVez(deuda);
  if (Math.round(saldo * tasa) >= cuota) return [];
  const filas: Omit<Fila, 'dia'>[] = [];
  let queda = saldo;
  while (queda > 0 && filas.length < FILAS_COMO_MUCHO) {
    const interes = Math.round(queda * tasa);
    const pago = Math.min(cuota, queda + interes);
    queda = queda + interes - pago;
    filas.push({ numero: filas.length + 1, cuota: pago, interes, capital: pago - interes, queda });
  }
  const dias =
    cuando === null
      ? []
      : proximasVeces(
          { fecha: cuando.primera, repeticion: cuando.repeticion, saltadas: cuando.saltadas },
          desde,
          filas.length,
        );
  return filas.map((fila, i) => ({ ...fila, dia: dias[i] ?? null }));
}
