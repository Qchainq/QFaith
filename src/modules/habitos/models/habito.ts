// Modelo de Hábitos (Documento 11, módulo 4).
//
// Una regla del proyecto pesa sobre todo este módulo: **nada de rachas
// punitivas** (invariante 12). No hay «llevas 3 días sin», no se cuentan
// fallos y no existe el concepto de racha rota. Lo único que se registra es
// lo que la persona sí hizo.
import { z } from 'zod';

import type { ConMarca } from '@shared/database/tipos';
import { moverDia } from '@shared/i18n/calendario';

/** Coincide con el enum `habit_frequency` del esquema. */
export const FRECUENCIAS = ['daily', 'weekly', 'monthly', 'custom'] as const;
export type Frecuencia = (typeof FRECUENCIAS)[number];

/** Categorías generales, nunca texto de la persona. */
export const CATEGORIAS_HABITO = [
  'oracion',
  'lectura',
  'gratitud',
  'servicio',
  'ayuno',
  'comunidad',
  'descanso',
  'otro',
] as const;
export type CategoriaHabito = (typeof CATEGORIAS_HABITO)[number];

/**
 * Lo que viaja cifrado.
 *
 * El título de un hábito puede ser «dejar de beber» o «volver a hablar con mi
 * padre». No es un dato neutro por mucho que parezca una lista de tareas.
 */
export const esquemaContenidoHabito = z.object({
  titulo: z.string().max(200),
  descripcion: z.string(),
});
export type ContenidoHabito = z.infer<typeof esquemaContenidoHabito>;

/** Días de la semana en los que toca. 1 es lunes, 7 domingo (ISO 8601). */
export const esquemaConfiguracion = z.object({
  dias: z.array(z.number().int().min(1).max(7)).max(7),
});
export type ConfiguracionRepeticion = z.infer<typeof esquemaConfiguracion>;

export interface Habito extends ContenidoHabito {
  readonly id: string;
  readonly categoria: CategoriaHabito | null;
  readonly frecuencia: Frecuencia;
  readonly configuracion: ConfiguracionRepeticion;
  readonly fechaInicio: string;
  readonly fechaFin: string | null;
  readonly recordatorioActivo: boolean;
  readonly horaRecordatorio: string | null;
  readonly activo: boolean;
  readonly creadoEn: string;
  readonly actualizadoEn: string;
}

/** Con las demás, los días los pone la propia frecuencia. */
export const seEligenDias = (frecuencia: Frecuencia): boolean =>
  frecuencia === 'weekly' || frecuencia === 'custom';

/** Un día cumplido. No existe registro para un día no cumplido. */
export interface RegistroHabito {
  readonly id: string;
  readonly habitoId: string;
  readonly fecha: string;
  readonly nota: string;
}

export const esquemaContenidoRegistro = z.object({ nota: z.string() });

/** Para decir cómo fue. Lo largo tiene su sitio en el diario. */
export const LARGO_DE_LA_NOTA = 1000;

export interface BorradorHabito extends ContenidoHabito, ConMarca {
  readonly id?: string;
  readonly categoria?: CategoriaHabito | null;
  readonly frecuencia?: Frecuencia;
  readonly configuracion?: ConfiguracionRepeticion;
  readonly fechaInicio?: string;
  /** El último día, si se propone por un tiempo: cuarenta días de oración. */
  readonly fechaFin?: string | null;
  readonly activo?: boolean;
  /**
   * Si este hábito avisa, y a qué hora local.
   *
   * La hora es local y con la forma `HH:MM`: «las ocho» es a las ocho donde
   * está la persona, también después de un vuelo o de un cambio de hora.
   */
  readonly recordatorioActivo?: boolean;
  readonly horaRecordatorio?: string | null;
}

export const esquemaBorradorHabito = z
  .object({
    titulo: z
      .string()
      .trim()
      .min(1, 'habitos.errores.tituloVacio')
      .max(200, 'habitos.errores.tituloLargo'),
    descripcion: z.string().trim(),
    categoria: z.enum(CATEGORIAS_HABITO).nullable().optional(),
    frecuencia: z.enum(FRECUENCIAS).optional(),
    configuracion: esquemaConfiguracion.optional(),
    fechaInicio: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'habitos.errores.fechaInvalida')
      .optional(),
    fechaFin: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'habitos.errores.fechaInvalida')
      .nullable()
      .optional(),
    recordatorioActivo: z.boolean().optional(),
    horaRecordatorio: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'habitos.errores.horaInvalida')
      .nullable()
      .optional(),
  })
  // Un recordatorio encendido sin hora no sonaría nunca, y nadie lo diría.
  .refine(
    (borrador) => borrador.recordatorioActivo !== true || borrador.horaRecordatorio !== null,
    'habitos.errores.horaInvalida',
  );

/** Lo que hay en el formulario, tal como se escribe. */
export const esquemaFormularioHabito = z.object({
  titulo: z.string(),
  descripcion: z.string(),
  categoria: z.enum(CATEGORIAS_HABITO).nullable(),
  frecuencia: z.enum(FRECUENCIAS),
  /** Lo que se dejó a medias antes de que se pudieran elegir no los trae. */
  dias: esquemaConfiguracion.shape.dias.default([]),
  /** El último día, o vacío si no tiene fin. */
  hasta: z.string().default(''),
  recordar: z.boolean(),
  /** Puede estar a medio escribir. */
  hora: z.string(),
});

export type FormularioHabito = z.infer<typeof esquemaFormularioHabito>;

export const esquemaFormularioComoFue = z.object({ nota: z.string() });
export type FormularioComoFue = z.infer<typeof esquemaFormularioComoFue>;

/** Lo que se cuenta de un día se deja a medias aparte del propio hábito. */
const DE_UN_DIA = 'como-fue:';
export const claveDeComoFue = (habitoId: string, fecha: string): string =>
  `${DE_UN_DIA}${habitoId}:${fecha}`;

/** De qué hábito y de qué día, o `null` si esa clave es de otra cosa. */
export function diaDeComoFue(
  clave: string,
): { readonly habitoId: string; readonly fecha: string } | null {
  if (!clave.startsWith(DE_UN_DIA)) return null;
  const [habitoId = '', fecha = ''] = clave.slice(DE_UN_DIA.length).split(':');
  return { habitoId, fecha };
}

/** Día de hoy en el calendario del dispositivo, no en UTC. */
export function fechaDeHoy(ahora: Date = new Date()): string {
  const con2 = (valor: number): string => String(valor).padStart(2, '0');
  return `${ahora.getFullYear()}-${con2(ahora.getMonth() + 1)}-${con2(ahora.getDate())}`;
}

/**
 * Cuántos días de los últimos `ventana` se cumplieron.
 *
 * Se cuenta lo hecho, nunca lo no hecho: la diferencia no es cosmética. Un
 * «7 de los últimos 30» acompaña; un «llevas 23 días sin» culpabiliza, y el
 * Documento 13 lo prohíbe expresamente.
 */
export function cumplidosRecientes(fechas: readonly string[], hoy: string, ventana = 30): number {
  const desde = moverDia(hoy, 1 - ventana);
  return fechas.filter((fecha) => fecha >= desde && fecha <= hoy).length;
}

/**
 * Hasta dónde se puede ir atrás a anotar: el año anterior al primero de estos días.
 *
 * Un hábito se crea a veces cuando ya se lleva tiempo con él.
 */
export function desdeCuandoSeAnota(dias: readonly string[]): string {
  const primerAno = Math.min(...dias.map((dia) => Number(dia.slice(0, 4))));
  return `${primerAno - 1}-01-01`;
}
