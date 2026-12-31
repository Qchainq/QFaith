// Los dos avisos para organizarse: preparar la semana y preparar el día siguiente.
//
// No los lleva nadie apuntados: salen del horario, y mientras no se pidan no hay ninguno. Se
// callan solos cuando ya está hecho, o cuando se dijo que esta vez no: recordar lo que ya está
// sería estorbar.
import { IDENTIFICADOR_EN_AVISOS, type HerramientaQueAvisa } from '@modules/agenda/models/clave';
import { semanaPorPreparar, type ContenidoHorario } from '@modules/agenda/models/organizacion';
import { moverDia } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';
import {
  aMinutoDelDia,
  DIAS_POR_DELANTE,
  instanteDe,
  tocaEse,
  type Repeticion,
} from '@shared/services/notificaciones/programacion';
import type { RecordatorioPedido } from '@shared/services/notificaciones/servicioNotificaciones';

/** A qué hora se propone cada uno al encenderlo: el domingo por la tarde, y al acabar el día. */
export const HORA_PROPUESTA_DE: Readonly<Record<HerramientaQueAvisa, string>> = {
  semana: '18:00',
  manana: '21:00',
};

export interface ParaOrganizarse {
  readonly horario: Pick<ContenidoHorario, 'semanaEl' | 'avisoDeSemana' | 'avisoDeManana'>;
  /** Las preparadas, y las que se dejaron, por su lunes. */
  readonly semanas: { readonly has: (lunes: string) => boolean };
  /** Por su fecha. */
  readonly dias: ReadonlyMap<string, { readonly preparado: boolean }>;
}

const queDias = (
  cual: HerramientaQueAvisa,
  { semanaEl }: ParaOrganizarse['horario'],
): Repeticion => (cual === 'semana' ? { tipo: 'semanal', dias: [semanaEl] } : { tipo: 'diaria' });

/** Ese día no hace falta avisar: lo que se prepararía entonces ya está. */
const yaEsta = (cual: HerramientaQueAvisa, dia: string, { semanas, dias }: ParaOrganizarse) =>
  cual === 'semana'
    ? semanas.has(semanaPorPreparar(dia))
    : dias.get(moverDia(dia, 1))?.preparado === true;

/** Uno de los dos, o `undefined` si no se ha pedido. */
export function recordatorioDeOrganizar(
  cual: HerramientaQueAvisa,
  para: ParaOrganizarse,
  hoy: string,
): RecordatorioPedido | undefined {
  const { avisoDeSemana, avisoDeManana } = para.horario;
  const hora = cual === 'semana' ? avisoDeSemana : avisoDeManana;
  const minutoDelDia = hora === null ? null : aMinutoDelDia(hora);
  if (minutoDelDia === null) return undefined;
  const repeticion = queDias(cual, para.horario);
  const descansos = Array.from({ length: DIAS_POR_DELANTE }, (_, i) => moverDia(hoy, i))
    .filter((dia) => tocaEse(repeticion, dia) && yaEsta(cual, dia, para))
    .map((dia) => ({ desde: dia, hasta: dia }));
  return {
    entidadId: IDENTIFICADOR_EN_AVISOS[cual],
    categoria: 'agenda',
    ruta: 'Agenda',
    asunto: cual,
    recordatorio: { minutoDelDia, repeticion },
    ...(descansos.length === 0 ? {} : { descansos }),
  };
}

export const recordatoriosDeOrganizar = (
  para: ParaOrganizarse,
  hoy: string,
): readonly RecordatorioPedido[] =>
  (['semana', 'manana'] as const).flatMap((cual) => recordatorioDeOrganizar(cual, para, hoy) ?? []);

export interface Proximo {
  readonly dia: string;
  /** Antes le tocaba otro día, y ese ya está preparado. */
  readonly seSalta: boolean;
}

/** Qué día suena el próximo. */
export function proximoDeOrganizar(
  { recordatorio: { minutoDelDia, repeticion }, descansos = [] }: RecordatorioPedido,
  ahora: Date,
): Proximo | null {
  const hoy = diaDe(ahora.toISOString());
  const leTocan = Array.from({ length: DIAS_POR_DELANTE }, (_, i) => moverDia(hoy, i)).filter(
    (dia) => tocaEse(repeticion, dia) && instanteDe(dia, minutoDelDia) > ahora,
  );
  const dia = leTocan.find((uno) => !descansos.some(({ desde }) => desde === uno));
  return dia === undefined ? null : { dia, seSalta: dia !== leTocan[0] };
}
