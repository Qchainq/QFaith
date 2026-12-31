// Lo que lleva dentro un apunte de la agenda, y cómo se dice.
//
// Está aquí y no en su módulo porque lo enseñan también los cambios por decidir y la
// papelera: dos versiones de una cita que solo cambian en la hora tienen que verse
// distintas, y la hora va dentro de lo cifrado.
import type { TFunction } from 'i18next';
import { z } from 'zod';

import { diaDeLaSemanaDe, esDia, escrituraDelCalendario } from '@shared/i18n/calendario';
import { fechaLegible } from '@shared/i18n/fechas';
import { esquemaDias } from '@shared/services/notificaciones/aviso';

export const CADAS = ['dia', 'semana', 'mes', 'ano'] as const;
export type Cada = (typeof CADAS)[number];

/** El quinto no lo tienen todos los meses: es el último. */
export const EL_ULTIMO = 5;
export const INTERVALO_MAXIMO = 99;

export const esquemaDia = z.string().refine(esDia);
export const esquemaHora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

/** Cuatro semanas. Con más tiempo ya no es un aviso, es otra cita. */
export const AVISO_MAXIMO = 4 * 7 * 24 * 60;
export const esquemaAntelacion = z.number().int().min(0).max(AVISO_MAXIMO);

export const esquemaRepeticion = z.object({
  cada: z.enum(CADAS),
  /** Con 2, una semana sí y otra no. */
  intervalo: z.number().int().min(1).max(INTERVALO_MAXIMO),
  /** De 1, lunes, a 7, domingo. Solo cada semana. */
  dias: esquemaDias,
  /**
   * Solo cada mes: el primer domingo, el segundo jueves… Qué día de la semana es lo dice
   * el de la primera vez. `null` es el mismo número: cada día 14.
   */
  orden: z.number().int().min(1).max(EL_ULTIMO).nullable(),
  /** El último día en que puede caer, o `null` si no se acaba. */
  hasta: esquemaDia.nullable(),
});
export type Repeticion = z.infer<typeof esquemaRepeticion>;

// ── Para organizar el tiempo ─────────────────────────────────────────────

/** De qué parte de la vida es algo. Lo de la iglesia y lo de casa no se mezclan. */
export const AMBITOS = ['ministerio', 'familia', 'personal', 'trabajo'] as const;
export type Ambito = (typeof AMBITOS)[number];

/** Cuánto corre algo por hacer, de más a menos. */
export const PRIORIDADES = ['urgente', 'importante', 'normal', 'baja'] as const;
export type Prioridad = (typeof PRIORIDADES)[number];

/** Para qué se aparta un rato que no es una cita con nadie. */
export const BLOQUES = [
  'oracion',
  'estudio',
  'familia',
  'descanso',
  /** Preparar una predicación o una enseñanza. */
  'preparacion',
  /** Ponerse con lo que hay por hacer. */
  'pendientes',
] as const;
export type ClaseDeBloque = (typeof BLOQUES)[number];

const UN_DIA = 24 * 60;
/** Lo que se tarda en llegar. Más de medio día ya no es un traslado, es un viaje. */
export const TRASLADO_MAXIMO = UN_DIA / 2;
/** Lo que se le echa a algo por hacer. */
export const LO_QUE_LLEVA_MAXIMO = UN_DIA;
export const MAXIMO_DE_ESPERAS = 20;

/**
 * Lo que se añadió para organizar el tiempo. Lo que falta, o no se entiende, es `null`: un
 * teléfono sin actualizar no lo escribe, y el que sí lo sabe no pierde nada.
 */
export const LO_DE_ORGANIZAR = {
  ambito: z.enum(AMBITOS).nullable().catch(null),
  prioridad: z.enum(PRIORIDADES).nullable().catch(null),
  /** Un rato apartado. `null` es una cita. */
  bloque: z.enum(BLOQUES).nullable().catch(null),
  /** Los minutos que se tarda en llegar. */
  traslado: z.number().int().min(1).max(TRASLADO_MAXIMO).nullable().catch(null),
  /** Los minutos que lleva hacerlo. */
  lleva: z.number().int().min(1).max(LO_QUE_LLEVA_MAXIMO).nullable().catch(null),
  /** Las tareas que tienen que estar hechas antes. */
  esperaA: z.array(z.string().min(1).max(64)).max(MAXIMO_DE_ESPERAS).catch([]),
  /** De un rato apartado para prepararla, qué predicación. Vacío si no es de ninguna. */
  preparaA: z.string().max(64).catch(''),
} as const;

/** Desde y hasta qué hora se cuenta con alguien, dentro del mismo día. */
export const esquemaJornada = z
  .object({ desde: esquemaHora, hasta: esquemaHora })
  .refine(({ desde, hasta }) => desde < hasta);
export type Jornada = Readonly<z.infer<typeof esquemaJornada>>;

const DE_LUNES_A_VIERNES = '1,2,3,4,5';

/** «Cada martes», «Cada 2 meses, el primer domingo», «Cada año, hasta el 1 de mayo de 2027». */
export function repeticionLegible(
  t: TFunction,
  idioma: string,
  repeticion: Repeticion,
  fecha: string | null,
): string {
  const { intervalo, hasta } = repeticion;
  const cadaCuanto = t(`repeticion.${repeticion.cada}`, { count: intervalo });
  const cual = cualDeEllos(t, idioma, repeticion, fecha);
  const entera =
    cual === null
      ? cadaCuanto
      : repeticion.cada === 'semana' && intervalo === 1
        ? cual.laborables
          ? t('repeticion.soloLaborables')
          : t('repeticion.cadaUno', { dia: cual.escrito })
        : t('repeticion.conDetalle', { cada: cadaCuanto, detalle: cual.escrito });
  return hasta === null
    ? entera
    : t('repeticion.hasta', { repeticion: entera, fecha: fechaLegible(hasta, idioma) });
}

/** Qué día de la semana o del mes, o `null` si no hace falta decirlo. */
function cualDeEllos(
  t: TFunction,
  idioma: string,
  { cada, dias, orden }: Repeticion,
  fecha: string | null,
): { readonly escrito: string; readonly laborables: boolean } | null {
  const { diaEnFrase } = escrituraDelCalendario(idioma);
  const suyo = fecha === null ? null : diaDeLaSemanaDe(fecha);
  if (cada === 'semana') {
    const cuales = dias.length > 0 ? [...dias].sort() : suyo === null ? [] : [suyo];
    if (cuales.join() === DE_LUNES_A_VIERNES) {
      return { escrito: t('repeticion.laborables'), laborables: true };
    }
    const nombres = cuales.map(diaEnFrase);
    const ultimo = nombres.pop();
    if (ultimo === undefined) return null;
    const antes = nombres.join(', ');
    return {
      escrito: antes === '' ? ultimo : t('repeticion.y', { antes, ultimo }),
      laborables: false,
    };
  }
  if (cada !== 'mes' || fecha === null || suyo === null) return null;
  return {
    escrito:
      orden === null
        ? t('repeticion.elDia', { numero: Number(fecha.slice(8)) })
        : t(`repeticion.orden.${orden}`, { dia: diaEnFrase(suyo) }),
    laborables: false,
  };
}

const TRAMOS = [
  ['semanas', 7 * 24 * 60],
  ['dias', 24 * 60],
  ['horas', 60],
  ['minutos', 1],
] as const;

/** Las que se ofrecen al apuntar algo, en minutos. `null` es que no avise. */
export const ANTELACIONES: readonly (number | null)[] = [null, 0, 10, 30, 60, 24 * 60];

/** «Al empezar», «10 minutos antes», «1 día antes». */
export function antelacionLegible(t: TFunction, minutos: number): string {
  const tramo = TRAMOS.find(([, cuanto]) => minutos >= cuanto && minutos % cuanto === 0);
  if (tramo === undefined) return t('antelacion.nada');
  const [unidad, cuanto] = tramo;
  return t(`antelacion.${unidad}`, { count: minutos / cuanto });
}

/** Lo que se enseña de un apunte aunque vaya cifrado. Lo que no se entienda no se dice. */
export const esquemaDatosDeAgenda = z.object({
  clase: z.string().catch(''),
  fecha: esquemaDia.nullable().catch(null),
  hora: esquemaHora.nullable().catch(null),
  fechaFin: esquemaDia.nullable().catch(null),
  horaFin: esquemaHora.nullable().catch(null),
  lugar: z.string().catch(''),
  aviso: esquemaAntelacion.nullable().catch(null),
  repeticion: esquemaRepeticion.nullable().catch(null),
  saltadas: z.array(esquemaDia).catch([]),
  hechas: z.array(esquemaDia).catch([]),
  encargadaA: z.string().catch(''),
  ...LO_DE_ORGANIZAR,
});
export type DatosDeAgenda = z.infer<typeof esquemaDatosDeAgenda>;
