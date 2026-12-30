// Cuándo suena un recordatorio.
//
// El Documento 13 lo dice de forma explícita: **nunca programes recordatorios
// con cálculos fijos de segundos** cuando deban respetar la hora local. Aquí
// no se calcula ningún instante. Se dice «cada día a las ocho» y es el sistema
// operativo quien lo repite, con lo que tres cosas dejan de ser asunto nuestro:
//
//   · **El cambio de hora.** Las ocho son las ocho el domingo del cambio.
//   · **Los viajes.** Las ocho son las ocho donde está la persona. Android no
//     recoloca el aviso que ya tenía puesto, y por eso se vuelve a programar
//     todo cada vez que se abre la aplicación.
//   · **Mañana.** Antes se programaba solo la siguiente vez, así que quien no
//     abría QFaith dejaba de recibir el aviso que había pedido para abrirlo.
//
// Lo que suena una sola vez sí es un instante, y se saca del calendario del teléfono:
// ese día, a esa hora, donde esté la persona al programarlo.
import { diaDeLaSemanaDe } from '@shared/i18n/calendario';

/** Minutos desde medianoche, hora local. */
export type MinutoDelDia = number;

/** Días de la semana según ISO 8601: 1 es lunes y 7, domingo. */
export type DiaSemana = number;

export type Repeticion =
  | { readonly tipo: 'diaria' }
  | { readonly tipo: 'semanal'; readonly dias: readonly DiaSemana[] }
  | { readonly tipo: 'mensual'; readonly dia: number }
  /** Ese día y ninguno más. `AAAA-MM-DD`. */
  | { readonly tipo: 'unica'; readonly fecha: string };

export interface Recordatorio {
  /** Hora local a la que debe sonar. */
  readonly minutoDelDia: MinutoDelDia;
  readonly repeticion: Repeticion;
}

export const MINUTOS_POR_DIA = 1440;

/**
 * Hasta dónde se mira, y se programa lo que va suelto. Quien no abra la aplicación en este
 * tiempo deja de recibir lo suelto; lo que se repite sigue.
 */
export const DIAS_POR_DELANTE = 60;

/** ¿Le toca sonar ese día? */
export function tocaEse(repeticion: Repeticion, fecha: string): boolean {
  switch (repeticion.tipo) {
    case 'diaria':
      return true;
    case 'semanal':
      return repeticion.dias.includes(diaDeLaSemanaDe(fecha));
    case 'mensual':
      return repeticion.dia === Number(fecha.slice(8));
    case 'unica':
      return repeticion.fecha === fecha;
  }
}

/** El instante de un día y una hora, en el huso del teléfono. */
export function instanteDe(fecha: string, minutoDelDia: MinutoDelDia): Date {
  const [ano = 0, mes = 0, dia = 0] = fecha.split('-').map(Number);
  return new Date(ano, mes - 1, dia, Math.floor(minutoDelDia / 60), minutoDelDia % 60);
}

/** Convierte «08:30» en minutos desde medianoche. */
export function aMinutoDelDia(hora: string): MinutoDelDia | null {
  const coincidencia = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hora.trim());
  if (coincidencia === null) return null;
  return Number(coincidencia[1]) * 60 + Number(coincidencia[2]);
}

export function aHora(minuto: MinutoDelDia): string {
  const normalizado = ((minuto % MINUTOS_POR_DIA) + MINUTOS_POR_DIA) % MINUTOS_POR_DIA;
  const horas = Math.floor(normalizado / 60);
  return `${String(horas).padStart(2, '0')}:${String(normalizado % 60).padStart(2, '0')}`;
}

/**
 * Lo que alguien escribe cuando le piden una hora, como «HH:MM».
 *
 * Se admite «8», «8:30», «8.30» y «830» porque es como se escribe en un
 * teléfono, y pedir los ceros sería corregir a alguien que se ha explicado
 * perfectamente. Devuelve `null` si no hay forma de saber qué hora es.
 */
export function leerHora(texto: string): string | null {
  const coincidencia = /^(\d{1,2})(?:[:.h ]?([0-5]\d))?$/.exec(texto.trim());
  if (coincidencia === null) return null;
  const hora = `${(coincidencia[1] ?? '').padStart(2, '0')}:${coincidencia[2] ?? '00'}`;
  return aMinutoDelDia(hora) === null ? null : hora;
}
