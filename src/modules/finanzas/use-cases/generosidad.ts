// Lo que se ha dado en un tiempo, y a qué. Solo se suma: ni metas, ni proporciones, ni compararlo
// con otro mes. De cuánto da cada quien no hay nada que decirle.
import { esDia } from '@shared/i18n/calendario';
import type { Moneda } from '@shared/i18n/dinero';
import { DESTINOS_DE_DAR, type DestinoDeDar } from '@shared/services/contenido/finanzas';

import type { Finanzas, Movimiento } from '../models/finanzas';
import type { Libro } from './libro';
import { categoriaDeGasto, esDelPeriodo, periodoDeMes, totalesDe, type Periodo } from './periodo';

export const TIEMPOS_DE_DAR = ['mes', 'ano', 'todo'] as const;
export type TiempoDeDar = (typeof TIEMPOS_DE_DAR)[number];

/** `mes` es `AAAA-MM`: de él sale también el año. */
export function periodoDeDar(tiempo: TiempoDeDar, mes: string): Periodo {
  const ano = mes.slice(0, 4);
  if (tiempo === 'mes') return periodoDeMes(mes);
  if (tiempo === 'ano') return { desde: `${ano}-01-01`, hasta: `${ano}-12-31` };
  // Más allá no hay días que se puedan escribir.
  return { desde: '0000-01-01', hasta: '9999-12-31' };
}

/** El mismo mes de otro año, para pasar de año en año. */
export const moverAno = (mes: string, cuantos: number): string => {
  const otro = `${Number(mes.slice(0, 4)) + cuantos}${mes.slice(4)}`;
  return esDia(`${otro}-01`) ? otro : mes;
};

export interface LoDado {
  readonly moneda: Moneda;
  readonly total: number;
  /** En el orden en que se ofrecen, no de más a menos: no es una clasificación. */
  readonly porDestino: readonly {
    readonly destino: DestinoDeDar | 'sinDecir';
    readonly cuanto: number;
  }[];
}

/** Uno por moneda en la que se haya dado algo. */
export const loDado = (
  finanzas: Finanzas,
  libro: Libro,
  periodo: Periodo,
  monedas: readonly Moneda[],
): readonly LoDado[] =>
  monedas.flatMap((moneda) => {
    const { dado, porDestino } = totalesDe(finanzas, libro, periodo, moneda);
    return dado === 0
      ? []
      : [
          {
            moneda,
            total: dado,
            porDestino: ([...DESTINOS_DE_DAR, 'sinDecir'] as const).flatMap((destino) => {
              const cuanto = porDestino.get(destino) ?? 0;
              return cuanto === 0 ? [] : [{ destino, cuanto }];
            }),
          },
        ];
  });

/** Los movimientos con los que se dio, los últimos primero. */
export const vecesQueSeDio = (
  { movimientos }: Pick<Finanzas, 'movimientos'>,
  periodo: Periodo,
): readonly Movimiento[] =>
  movimientos
    .filter(
      (uno) =>
        uno.tipo === 'gasto' &&
        categoriaDeGasto(uno) === 'generosidad' &&
        esDelPeriodo(uno, periodo),
    )
    .sort(
      (uno, otro) => otro.dia.localeCompare(uno.dia) || otro.creadoEn.localeCompare(uno.creadoEn),
    );
