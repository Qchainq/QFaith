// Que los avisos de eventos digan siempre la verdad de lo que la iglesia tiene anunciado.
//
// El evento es de la iglesia y puede cambiar sin que la persona haga nada. Lo que no puede
// pasar es que el teléfono avise de algo cancelado, o a la hora que era antes.
import type { Evento } from '@modules/iglesia/models/iglesia';
import { diaDe } from '@shared/i18n/fechas';
import { horaDe } from '@shared/i18n/horas';

import {
  ANTELACIONES,
  MINUTOS_ANTES,
  type Antelacion,
  type AvisoDeEvento,
} from '../models/avisoDeEvento';
import { proximoAvisoDe, type ApunteConAviso } from './recordatoriosDeAgenda';

/** Lo que se sabe de una iglesia. `null` si ya no se está en ella. */
export type LoAnunciado = readonly Pick<
  Evento,
  'id' | 'iglesiaId' | 'comienzaEn' | 'estado' | 'inscrito'
>[];

/**
 * Los que siguen valiendo, cada uno a su hora de ahora.
 *
 * Se quita el del que se canceló, el del que se dejó la plaza y el del que ya no está. De las
 * demás iglesias no se toca nada: no se ha preguntado por ellas.
 */
export function avisosAlDia(
  avisos: readonly AvisoDeEvento[],
  iglesiaId: string,
  anunciado: LoAnunciado | null,
): readonly AvisoDeEvento[] {
  const deHoy = avisos.flatMap((aviso) => {
    if (aviso.iglesiaId !== iglesiaId) return [aviso];
    const evento = anunciado?.find(({ id }) => id === aviso.eventoId);
    if (evento === undefined || !evento.inscrito || evento.estado === 'cancelled') return [];
    return [
      evento.comienzaEn === aviso.comienzaEn ? aviso : { ...aviso, comienzaEn: evento.comienzaEn },
    ];
  });
  // El mismo si no ha cambiado nada: guardarlo volvería a programarlo todo.
  return deHoy.length === avisos.length && deHoy.every((uno, i) => uno === avisos[i])
    ? avisos
    : deHoy;
}

/** Pone, cambia o quita el de un evento. De paso se olvidan los de lo que ya pasó. */
export function conAvisoDe(
  avisos: readonly AvisoDeEvento[],
  eventoId: string,
  nuevo: AvisoDeEvento | null,
  ahora: Date,
): readonly AvisoDeEvento[] {
  const quedan = avisos.filter(
    (uno) => uno.eventoId !== eventoId && Date.parse(uno.comienzaEn) > ahora.getTime(),
  );
  return nuevo === null ? quedan : [...quedan, nuevo];
}

/** Un evento avisa como una cita de la agenda. */
export const comoCita = ({ eventoId, comienzaEn, antelacion }: AvisoDeEvento): ApunteConAviso => ({
  id: eventoId,
  clase: 'cita',
  fecha: diaDe(comienzaEn),
  hora: horaDe(comienzaEn),
  aviso: MINUTOS_ANTES[antelacion],
  repeticion: null,
  completadaEn: null,
  saltadas: [],
  hechas: [],
});

export const pedidoDeEvento = (aviso: AvisoDeEvento, ahora: Date) =>
  proximoAvisoDe(comoCita(aviso), ahora, 'Iglesia');

/** Con cuáles todavía se llega a tiempo. */
export const antelacionesATiempo = (comienzaEn: string, ahora: Date): readonly Antelacion[] =>
  ANTELACIONES.filter(
    (una) => Date.parse(comienzaEn) - MINUTOS_ANTES[una] * 60_000 > ahora.getTime(),
  );
