// Las cuentas con las horas de un día.
//
// Dentro de un día las horas son minutos desde las doce de la noche: sumar, comparar y restar
// es sumar, comparar y restar. Solo se vuelve a `HH:MM` para guardar o para enseñar.
import { aMinutoDelDia } from '@shared/services/notificaciones/programacion';

/** De un minuto a otro del mismo día. */
export interface Rato {
  readonly desde: number;
  readonly hasta: number;
}

export const FIN_DEL_DIA = 24 * 60;
/** A las 9:07 no se queda con nadie: se propone a y cuarto, a y media, menos cuarto o en punto. */
const CUARTO = 15;

/** De una que ya está comprobada: la que no se entienda, son las doce de la noche. */
export const enMinutos = (hora: string): number => aMinutoDelDia(hora) ?? 0;

/** Las doce de la noche del que acaba no se pueden escribir en él: es un minuto antes. */
export function enHora(minutos: number): string {
  const cabe = Math.min(FIN_DEL_DIA - 1, Math.max(0, minutos));
  const con2 = (valor: number): string => String(valor).padStart(2, '0');
  return `${con2(Math.floor(cabe / 60))}:${con2(cabe % 60)}`;
}

export const aCuartos = (minutos: number): number => Math.ceil(minutos / CUARTO) * CUARTO;

export const loQueDura = ({ desde, hasta }: Rato): number => Math.max(0, hasta - desde);

/** Lo que tienen en común, o `null` si nada. */
export function loComun(uno: Rato, otro: Rato): Rato | null {
  const desde = Math.max(uno.desde, otro.desde);
  const hasta = Math.min(uno.hasta, otro.hasta);
  return desde < hasta ? { desde, hasta } : null;
}

/** En orden, y los que se tocan, en uno. */
export function juntarRatos(ratos: readonly Rato[]): readonly Rato[] {
  const juntos: { desde: number; hasta: number }[] = [];
  for (const { desde, hasta } of [...ratos].sort((a, b) => a.desde - b.desde)) {
    const ultimo = juntos.at(-1);
    if (ultimo === undefined || desde > ultimo.hasta) juntos.push({ desde, hasta });
    else ultimo.hasta = Math.max(ultimo.hasta, hasta);
  }
  return juntos;
}

/** Lo que queda de un rato al quitarle otros. */
export function loQueQueda(rato: Rato, quitar: readonly Rato[]): readonly Rato[] {
  const queda: Rato[] = [];
  let desde = rato.desde;
  for (const uno of juntarRatos(quitar)) {
    if (uno.hasta <= desde) continue;
    if (uno.desde >= rato.hasta) break;
    if (uno.desde > desde) queda.push({ desde, hasta: uno.desde });
    desde = uno.hasta;
  }
  if (desde < rato.hasta) queda.push({ desde, hasta: rato.hasta });
  return queda;
}
