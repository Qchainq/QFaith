// Qué se ofrece organizar ahora. Una sola cosa cada vez, y ninguna si no viene a cuento.
//
// Son ofrecimientos, no deberes: cada uno se puede dejar con un toque, y lo que se deja no
// vuelve al rato (invariante 12). Tampoco sale otro detrás: quien acaba de decir «ahora no»
// no ha pedido la siguiente. Y lo que alguien deja una y otra vez deja de ofrecérsele a diario.
import { diaDeLaSemanaDe, moverDia } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';

import {
  DIAS_DE_LA_SEMANA,
  semanaPorPreparar,
  type ContenidoDiaPreparado,
  type ContenidoHorario,
  type ContenidoSemana,
} from '../../models/organizacion';
import type { Ahora } from './huecos';
import { enMinutos } from './ratos';

export type LoQueToca =
  | { readonly que: 'semana'; readonly lunes: string }
  /** El día siguiente. Por la mañana, a quien no lo hizo anoche, el que empieza: `esHoy`. */
  | { readonly que: 'manana'; readonly dia: string; readonly esHoy?: true }
  | { readonly que: 'repasar'; readonly cuantas: number };

export interface ParaSaberQueToca {
  readonly horario: Pick<ContenidoHorario, 'semanaEl' | 'avisoDeManana' | 'descanso'>;
  /** Las preparadas, y las que se dejaron. Guardadas, llevan cuándo. */
  readonly semanas: ReadonlyMap<string, ContenidoSemana & { readonly actualizadoEn?: string }>;
  readonly dias: ReadonlyMap<string, ContenidoDiaPreparado>;
  readonly cuando: Ahora;
  /** Las tareas que se quedaron sin hacer su día. */
  readonly deAntes: number;
}

/** Quien no la preparó el domingo la puede preparar el lunes. */
const DIAS_PARA_PREPARARLA = 1;
/** Desde esta hora se piensa en mañana, si no se ha dicho otra. */
const AL_ACABAR_EL_DIA = '19:00';
/** Cuándo se empieza un día. Antes se duerme, y después ya se está en él. */
const AL_EMPEZAR_EL_DIA = { desde: '05:00', hasta: '11:00' } as const;
/** Una o dos cosas de antes se ven solas: no hace falta ponerse a repasar. */
const LAS_QUE_SE_REPASAN = 3;
/** Repasadas, o dejadas, no se ofrece otra vez hasta la semana siguiente. */
const DIAS_ENTRE_REPASOS = 7;
/** Dejado tantas veces seguidas, preparar el día no le sirve a esa persona, o no ahora. */
const VECES_DEJADO = 3;
/** Y entonces se ofrece una vez a la semana, por si acaso. */
const DIAS_SI_SE_DEJA = 7;
/** Hasta dónde se mira atrás para saber si se usa. */
const DIAS_QUE_CUENTAN = 14;

/** La semana que se prepara estos días, esté ya o no. `null` si no es el momento. */
function semanaDeEstosDias({
  horario,
  cuando: { hoy },
}: Pick<ParaSaberQueToca, 'horario' | 'cuando'>): string | null {
  const hace = (diaDeLaSemanaDe(hoy) - horario.semanaEl + DIAS_DE_LA_SEMANA) % DIAS_DE_LA_SEMANA;
  // La del día en que se dijo: quien la prepara los jueves no tiene otra el viernes.
  return hace > DIAS_PARA_PREPARARLA ? null : semanaPorPreparar(moverDia(hoy, -hace));
}

/** La semana que toca preparar, o `null` si no es el momento o ya está. */
export function semanaQueToca({
  semanas,
  ...para
}: Pick<ParaSaberQueToca, 'horario' | 'semanas' | 'cuando'>): string | null {
  const lunes = semanaDeEstosDias(para);
  return lunes === null || semanas.has(lunes) ? null : lunes;
}

/** Los días que se prepararon, o se dejaron, hasta uno. El último primero. */
const preparadosHasta = (
  dias: ParaSaberQueToca['dias'],
  hasta: string,
): readonly ContenidoDiaPreparado[] =>
  Array.from({ length: DIAS_QUE_CUENTAN }, (_, i) => dias.get(moverDia(hasta, -i))).filter(
    (uno) => uno?.preparado === true,
  ) as readonly ContenidoDiaPreparado[];

/** Se ha dejado una y otra vez, sin elegir nada, y la última fue hace poco. */
function seDeja(dias: ParaSaberQueToca['dias'], dia: string): boolean {
  const ultimos = preparadosHasta(dias, moverDia(dia, -1)).slice(0, VECES_DEJADO);
  const [ultimo] = ultimos;
  return (
    ultimo !== undefined &&
    ultimos.length === VECES_DEJADO &&
    ultimos.every(({ importantes }) => importantes.length === 0) &&
    ultimo.dia > moverDia(dia, -DIAS_SI_SE_DEJA)
  );
}

/** El día que toca preparar: por la noche, mañana; por la mañana, hoy. */
function diaQueToca({
  horario: { avisoDeManana, descanso },
  semanas,
  dias,
  cuando: { hoy, ahora },
}: ParaSaberQueToca): string | null {
  const porPreparar = (dia: string): boolean =>
    dias.get(dia)?.preparado !== true && diaDeLaSemanaDe(dia) !== descanso;

  if (ahora >= enMinutos(avisoDeManana ?? AL_ACABAR_EL_DIA)) {
    const manana = moverDia(hoy, 1);
    // A quien pidió que se lo recordaran, siempre: lo quiere.
    if (avisoDeManana !== null) return dias.get(manana)?.preparado === true ? null : manana;
    // Quien acaba de organizar la semana ya ha pensado en mañana; quien acaba de dejarla, hoy no
    // quiere organizar nada.
    const deLaSemana = [...semanas.values()].some(
      ({ preparadaEl, actualizadoEn }) =>
        (preparadaEl ?? (actualizadoEn === undefined ? null : diaDe(actualizadoEn))) === hoy,
    );
    return deLaSemana || seDeja(dias, manana) || !porPreparar(manana) ? null : manana;
  }

  // Por la mañana, solo a quien lo usa y anoche no se puso. A los demás, dos al día serían muchas.
  const loUsa = preparadosHasta(dias, moverDia(hoy, -1)).some(
    ({ importantes }) => importantes.length > 0,
  );
  const empezando =
    ahora >= enMinutos(AL_EMPEZAR_EL_DIA.desde) && ahora < enMinutos(AL_EMPEZAR_EL_DIA.hasta);
  return empezando && loUsa && porPreparar(hoy) ? hoy : null;
}

function tocaRepasar(para: ParaSaberQueToca): boolean {
  const {
    horario: { avisoDeManana, descanso },
    dias,
    cuando: { hoy, ahora },
    deAntes,
  } = para;
  if (deAntes < LAS_QUE_SE_REPASAN) return false;
  // El día de descanso no se saca lo que quedó por hacer.
  if (diaDeLaSemanaDe(hoy) === descanso) return false;
  // De noche se mira a mañana, y al preparar la semana ya se pregunta por lo pendiente.
  if (ahora >= enMinutos(avisoDeManana ?? AL_ACABAR_EL_DIA)) return false;
  if (semanaDeEstosDias(para) !== null) return false;
  // Quien ha preparado este día ya vio ahí lo que quedó, y lo dejó como quiso.
  if ((dias.get(hoy)?.importantes.length ?? 0) > 0) return false;
  return !Array.from({ length: DIAS_ENTRE_REPASOS }, (_, i) => moverDia(hoy, -i)).some(
    (dia) => dias.get(dia)?.repasado === true,
  );
}

export function loQueToca(para: ParaSaberQueToca): LoQueToca | null {
  const lunes = semanaQueToca(para);
  if (lunes !== null) return { que: 'semana', lunes };
  const dia = diaQueToca(para);
  if (dia !== null) {
    return { que: 'manana', dia, ...(dia === para.cuando.hoy ? { esHoy: true as const } : {}) };
  }
  return tocaRepasar(para) ? { que: 'repasar', cuantas: para.deAntes } : null;
}
