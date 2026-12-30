// Modelo del módulo de Oración (Documento 11, módulo 3).
//
// Igual que en el Diario, lo que decide la privacidad es en qué lado de la
// frontera cae cada campo. Aquí hay una diferencia importante: el **estado**
// y la **categoría** viajan en claro, para no descargar toda la vida de oración
// de alguien cada vez. A cambio, son códigos cerrados, nunca texto de la persona.
// Del recordatorio solo se dice que lo hay: cuándo suena va cifrado.
import { z } from 'zod';

import { CAMPOS_DE_ADJUNTOS } from '@modules/archivos/models/formulario';
import { esquemaAvisoEscrito } from '@modules/notificaciones/models/aviso';
import type { ConMarca } from '@shared/database/tipos';
import {
  esquemaReferencia,
  MAXIMO_DE_PASAJES,
  pasajesGuardados,
  type Referencia,
} from '@shared/services/contenido/referencia';
import { avisoGuardado, type Aviso } from '@shared/services/notificaciones/aviso';

/** Coincide con el enum `prayer_status` del esquema. */
export const ESTADOS_PETICION = ['active', 'answered', 'archived'] as const;
export type EstadoPeticion = (typeof ESTADOS_PETICION)[number];

/** Categorías del Documento 11. Códigos, no etiquetas escritas por el usuario. */
export const CATEGORIAS_PETICION = [
  'personal',
  'familia',
  'iglesia',
  'trabajo',
  'salud',
  'finanzas',
  'amigos',
  'ministerio',
] as const;
export type CategoriaPeticion = (typeof CATEGORIAS_PETICION)[number];

/**
 * Lo que viaja cifrado.
 *
 * `personas` es lo más delicado del módulo: son nombres de terceros que nunca
 * dieron su consentimiento para aparecer en un servidor. No salen del
 * dispositivo en claro bajo ningún concepto.
 */
export const esquemaContenidoPeticion = z.object({
  titulo: z.string().max(200),
  detalle: z.string(),
  personas: z.array(z.string().max(120)).max(50),
  aviso: avisoGuardado,
  pasajes: pasajesGuardados,
});

export type ContenidoPeticion = z.infer<typeof esquemaContenidoPeticion>;

export interface Peticion extends ContenidoPeticion {
  readonly id: string;
  readonly estado: EstadoPeticion;
  readonly categoria: CategoriaPeticion | null;
  readonly respondidaEn: string | null;
  readonly archivadaEn: string | null;
  readonly creadaEn: string;
  readonly actualizadaEn: string;
}

/** Avance anotado sobre una petición. Se guarda aparte para no perder el recorrido. */
export interface AvancePeticion {
  readonly id: string;
  readonly peticionId: string;
  readonly texto: string;
  readonly creadoEn: string;
}

export const esquemaContenidoAvance = z.object({ texto: z.string() });

/** Lo que hay en la hoja de un avance. Su borrador se guarda con la petición de la que es. */
export const esquemaFormularioAvance = z.object({ texto: z.string() });
export type FormularioAvance = z.infer<typeof esquemaFormularioAvance>;

/** Con qué se pide abrir esa hoja, que no es la petición. */
const DE_UN_AVANCE = 'avance:';
export const claveDeAvance = (peticionId: string): string => DE_UN_AVANCE + peticionId;
export const esClaveDeAvance = (clave: string): boolean => clave.startsWith(DE_UN_AVANCE);
export const peticionDelAvance = (clave: string): string => clave.slice(DE_UN_AVANCE.length);

/** Lo que hay en el formulario, tal como se escribe: las personas, en una línea. */
export const esquemaFormularioPeticion = z.object({
  titulo: z.string(),
  detalle: z.string(),
  personas: z.string(),
  categoria: z.enum(CATEGORIAS_PETICION).nullable(),
  aviso: esquemaAvisoEscrito,
  // Los borradores de antes de que se pudieran enlazar no los llevan.
  pasajes: pasajesGuardados,
  /** Uno escrito que todavía no se ha añadido. */
  pasaje: z.string().default(''),
  ...CAMPOS_DE_ADJUNTOS,
});

export type FormularioPeticion = z.infer<typeof esquemaFormularioPeticion>;

export interface BorradorPeticion extends Omit<ContenidoPeticion, 'aviso' | 'pasajes'>, ConMarca {
  readonly id?: string;
  readonly categoria?: CategoriaPeticion | null;
  /** `null` lo quita. Sin decirlo, se queda como estaba. */
  readonly aviso?: Aviso | null;
  /** Sin decirlos, se quedan los que estaban. */
  readonly pasajes?: readonly Referencia[];
}

export const esquemaBorradorPeticion = z.object({
  titulo: z
    .string()
    .trim()
    .min(1, 'oracion.errores.tituloVacio')
    .max(200, 'oracion.errores.tituloLargo'),
  detalle: z.string().trim(),
  personas: z
    .array(z.string().trim().min(1).max(120, 'oracion.errores.personaLarga'))
    .max(50, 'oracion.errores.demasiadasPersonas'),
  categoria: z.enum(CATEGORIAS_PETICION).nullable(),
  pasajes: z.array(esquemaReferencia).max(MAXIMO_DE_PASAJES, 'biblia.errores.demasiadosPasajes'),
});
