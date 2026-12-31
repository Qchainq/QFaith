// Las cuentas de los intereses.
//
// Son una ayuda para entender una deuda, no la liquidación del banco: él cuenta por días, suma
// seguros y comisiones, y puede cambiar la tasa. Por eso, al apuntar una cuota, los intereses se
// proponen y se pueden corregir.
import type { Repeticion } from '@shared/services/contenido/agenda';

import type { CadaCuantoLaTasa, Cuando } from '../models/finanzas';

const MESES_DEL_ANO = 12;
const DIAS_DEL_ANO = 365;

/** Cuántas veces al año cae algo que se repite así. Sin repetición, se cuenta por meses. */
export function vecesAlAno(repeticion: Repeticion | null): number {
  if (repeticion === null) return MESES_DEL_ANO;
  const { cada, intervalo, dias } = repeticion;
  const suelto = {
    dia: DIAS_DEL_ANO,
    semana: (DIAS_DEL_ANO / 7) * Math.max(1, dias.length),
    mes: MESES_DEL_ANO,
    ano: 1,
  }[cada];
  return suelto / intervalo;
}

/**
 * La tasa de un mes, en tanto por uno.
 *
 * La anual es la efectiva, que es como la dan los bancos: un 26,8 % al año no es un 2,23 % al mes,
 * sino un 2 %, porque los intereses de cada mes también dan intereses.
 */
export const tasaDelMes = (tasa: number | null, es: CadaCuantoLaTasa): number => {
  if (tasa === null || tasa <= 0) return 0;
  return es === 'mensual' ? tasa / 100 : (1 + tasa / 100) ** (1 / MESES_DEL_ANO) - 1;
};

interface ConTasa {
  readonly tasa: number | null;
  readonly tasaEs: CadaCuantoLaTasa;
}

/** La de cada vez que se paga: si es cada quince días, la de quince días. */
export const tasaPorVez = ({
  tasa,
  tasaEs,
  cuando,
}: ConTasa & { readonly cuando: Pick<Cuando, 'repeticion'> | null }): number =>
  (1 + tasaDelMes(tasa, tasaEs)) ** (MESES_DEL_ANO / vecesAlAno(cuando?.repeticion ?? null)) - 1;

/** La efectiva anual, en tanto por ciento: para comparar una mensual con otra anual. */
export const tasaAnual = ({ tasa, tasaEs }: ConTasa): number | null =>
  tasa === null ? null : tasaEs === 'anual' ? tasa : ((1 + tasa / 100) ** MESES_DEL_ANO - 1) * 100;

/** De una cuota, cuánto son intereses. Nunca más que la cuota. */
export const interesDe = (
  deuda: Parameters<typeof tasaPorVez>[0],
  porPagar: number,
  cuota: number,
): number => Math.min(Math.max(0, Math.round(porPagar * tasaPorVez(deuda))), cuota);

/** Lo que se paga o se aparta cada vez, dicho por meses. */
export const alMes = (valor: number, cuando: Pick<Cuando, 'repeticion'> | null): number =>
  Math.round((valor * vecesAlAno(cuando?.repeticion ?? null)) / MESES_DEL_ANO);

/**
 * En qué se convierte lo que se aparta cada mes si da intereses, mes a mes. El primero es lo que
 * ya había. Es para enseñar cómo funciona el interés compuesto: no promete nada.
 */
export function creciendo(
  {
    inicial,
    aporte,
    tasa,
  }: { readonly inicial: number; readonly aporte: number; readonly tasa: number },
  meses: number,
): readonly { readonly puesto: number; readonly total: number }[] {
  const alMesTasa = tasaDelMes(tasa, 'anual');
  const curva = [{ puesto: inicial, total: inicial }];
  let total = inicial;
  for (let mes = 1; mes <= meses; mes += 1) {
    total = total * (1 + alMesTasa) + aporte;
    curva.push({ puesto: inicial + aporte * mes, total: Math.round(total) });
  }
  return curva;
}
