// Modelo del módulo de IA.
//
// Todo lo que dice el usuario y todo lo que responde el asistente va cifrado,
// también que una respuesta lo fuera a una crisis. Fuera del sobre queda lo mínimo
// para ordenar la conversación.
import { z } from 'zod';

export const TIPOS_CONVERSACION = ['general', 'biblia', 'devocional', 'plan', 'pulso'] as const;
export type TipoConversacion = (typeof TIPOS_CONVERSACION)[number];

export const esquemaContenidoConversacion = z.object({ titulo: z.string().max(200) });
export const esquemaContenidoMensaje = z.object({
  texto: z.string(),
  // Una marca que no se entienda no puede dejar sin abrir el mensaje.
  categoriaSeguridad: z.enum(['crisis']).nullish().catch(null),
  cortada: z.boolean().nullish().catch(null),
  // Solo si el reloj del teléfono iba por detrás de lo último que se dijo.
  dichoEn: z.iso.datetime().nullish().catch(null),
});

export type ContenidoMensaje = z.input<typeof esquemaContenidoMensaje>;

/** Lo que hay en el campo, sin enviar. */
export const esquemaMensajeSinEnviar = z.object({ texto: z.string() });

export type MensajeSinEnviar = z.infer<typeof esquemaMensajeSinEnviar>;

export interface Conversacion {
  readonly id: string;
  readonly titulo: string;
  readonly tipo: TipoConversacion;
  readonly creadaEn: string;
  readonly actualizadaEn: string;
}

export interface Mensaje {
  readonly id: string;
  readonly conversacionId: string;
  readonly rol: 'usuario' | 'asistente';
  readonly texto: string;
  /** Solo el hecho de que hubo crisis. Nunca cuál fue la señal. */
  readonly categoriaSeguridad: 'crisis' | null;
  /** Es una respuesta que se quedó a medias por larga. */
  readonly cortada: boolean;
  readonly creadoEn: string;
}

/**
 * Título a partir del primer mensaje.
 *
 * Se recorta mucho a propósito: aunque va cifrado, un título largo acaba
 * apareciendo en listas, capturas y previsualizaciones.
 */
export function tituloDesde(texto: string): string {
  const limpio = texto.replace(/\s+/g, ' ').trim();
  return limpio.length <= 60 ? limpio : `${limpio.slice(0, 59).trimEnd()}…`;
}
