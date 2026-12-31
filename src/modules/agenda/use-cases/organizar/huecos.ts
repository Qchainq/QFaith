// Cuándo queda sitio.
//
// Solo se propone dentro de las horas que cada quien ha dicho, nunca en su día de descanso, y
// contando con lo que se tarda en ir y en volver.
import { diasEntre } from '../../models/repeticion';
import { moverDia } from '@shared/i18n/calendario';

import { jornadaDe, type ContenidoHorario } from '../../models/organizacion';
import { loOcupado, type Dias, type Ocupado } from './ocupado';
import { aCuartos, enHora, enMinutos, loQueDura, loQueQueda, type Rato } from './ratos';

export type Horario = Pick<ContenidoHorario, 'jornadas' | 'descanso' | 'respiro'>;

/** El día y los minutos que han pasado de él. */
export interface Ahora {
  readonly hoy: string;
  readonly ahora: number;
}

/** Un sitio concreto donde poner algo. */
export interface Hueco {
  readonly dia: string;
  readonly hora: string;
  readonly horaFin: string;
}

/** Lo que quita, con el camino de ida, el de vuelta y el respiro que se quiera dejar. */
const conSuCamino = ({ desde, hasta, renglon }: Ocupado, respiro: number): Rato => {
  const aparte = (renglon.traslado ?? 0) + respiro;
  return { desde: desde - aparte, hasta: hasta + aparte };
};

/** Lo que queda libre ese día. Vacío en el de descanso, y hoy desde ahora. */
export function libreEse(
  dia: string,
  { dias, horario, cuando }: Donde,
  /** Si se cuenta con alguien fuera de su horario: solo si lo pide. */
  jornada: Rato | null = suJornada(horario, dia),
): readonly Rato[] {
  if (jornada === null || dia < cuando.hoy) return [];
  const desde =
    dia === cuando.hoy ? Math.max(jornada.desde, aCuartos(cuando.ahora)) : jornada.desde;
  if (desde >= jornada.hasta) return [];
  return loQueQueda(
    { desde, hasta: jornada.hasta },
    loOcupado(dias, dia).map((uno) => conSuCamino(uno, horario.respiro)),
  );
}

export interface Donde {
  /** Lo que ya hay. Con la víspera del primero, por lo que acabe de madrugada. */
  readonly dias: Dias;
  readonly horario: Horario;
  readonly cuando: Ahora;
}

function suJornada(horario: Horario, dia: string): Rato | null {
  const jornada = jornadaDe(horario, dia);
  return jornada && { desde: enMinutos(jornada.desde), hasta: enMinutos(jornada.hasta) };
}

export const MOMENTOS = ['manana', 'tarde', 'noche'] as const;
export type Momento = (typeof MOMENTOS)[number];

/** Dónde se empieza a mirar. La noche acaba con el día. */
export const RATO_DE_CADA_MOMENTO: Readonly<Record<Momento, Rato>> = {
  manana: { desde: 5 * 60, hasta: 13 * 60 },
  tarde: { desde: 13 * 60, hasta: 19 * 60 },
  noche: { desde: 19 * 60, hasta: 24 * 60 },
};

export const comoHueco = (dia: string, desde: number, minutos: number): Hueco => ({
  dia,
  hora: enHora(desde),
  horaFin: enHora(desde + minutos),
});

/** A qué hora cabe en esos ratos. Si puede ser, en su momento o cerca de la hora que se dice. */
export function dondeCabe(
  libres: readonly Rato[],
  minutos: number,
  { momento, cerca }: { readonly momento?: Momento | null; readonly cerca?: number | null } = {},
): number | null {
  const cabenEn = (ratos: readonly Rato[]): readonly Rato[] =>
    ratos
      .map(({ desde, hasta }) => ({ desde: aCuartos(desde), hasta }))
      .filter((rato) => loQueDura(rato) >= minutos);
  const todos = cabenEn(libres);
  if (cerca !== undefined && cerca !== null) {
    // En cada hueco, lo más cerca que se pueda empezar.
    const empiezan = todos.map(({ desde, hasta }) =>
      Math.min(Math.max(desde, aCuartos(cerca)), Math.floor((hasta - minutos) / 15) * 15),
    );
    return empiezan.sort((a, b) => Math.abs(a - cerca) - Math.abs(b - cerca) || a - b)[0] ?? null;
  }
  if (momento !== undefined && momento !== null) {
    const suyo = RATO_DE_CADA_MOMENTO[momento];
    // Basta con que empiece en él: lo que empieza por la tarde puede acabar de noche.
    const dentro = todos
      .map(({ desde, hasta }) => ({ desde: Math.max(desde, suyo.desde), hasta }))
      .find((rato) => rato.desde < suyo.hasta && loQueDura(rato) >= minutos);
    if (dentro !== undefined) return dentro.desde;
  }
  return todos[0]?.desde ?? null;
}

/** Hasta cuándo se busca: quien no tiene un rato en un mes no necesita otra propuesta. */
export const DIAS_QUE_SE_MIRAN = 30;

/**
 * Otros sitios para algo, los más cercanos a donde se quería. Como mucho uno por día, para que
 * haya entre qué elegir.
 */
export function buscarHuecos(
  donde: Donde,
  {
    dia,
    minutos,
    cerca = null,
    momento = null,
    cuantos = 3,
    traslado = 0,
  }: {
    /** Desde qué día se busca. */
    readonly dia: string;
    readonly minutos: number;
    /** A qué hora se quería, en minutos. */
    readonly cerca?: number | null;
    readonly momento?: Momento | null;
    readonly cuantos?: number;
    /** Lo que se tarda en llegar a ello. */
    readonly traslado?: number;
  },
): readonly Hueco[] {
  const desde = dia < donde.cuando.hoy ? donde.cuando.hoy : dia;
  const huecos: Hueco[] = [];
  for (let i = 0; i < DIAS_QUE_SE_MIRAN && huecos.length < cuantos; i += 1) {
    const cual = moverDia(desde, i);
    const empieza = dondeCabe(libreEse(cual, donde), minutos + 2 * traslado, {
      momento,
      cerca: cerca === null ? null : cerca - traslado,
    });
    if (empieza !== null) huecos.push(comoHueco(cual, empieza + traslado, minutos));
  }
  return huecos;
}

/** Los días de uno a otro, los dos incluidos. */
export const diasDe = (desde: string, hasta: string): readonly string[] =>
  desde > hasta
    ? []
    : Array.from({ length: diasEntre(desde, hasta) + 1 }, (_, i) => moverDia(desde, i));
