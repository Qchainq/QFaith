// Lo que se comparte de una petición, con quién y hasta cuándo.
//
// Lo que sale no es la petición: es una copia con un título y un texto, los que
// la persona decide enviar esa vez. Los nombres de quienes aparecen en ella, sus
// avances y sus fotos no caben aquí, y es a propósito.
import { z } from 'zod';

import type { Camino, Motivo, Via } from '@shared/services/supabase/repositorioComparticion';

export const MAXIMO_TITULO_COMPARTIDO = 200;
/** Va una copia por persona: con quinientas, cada letra se envía quinientas veces. */
export const MAXIMO_DETALLE_COMPARTIDO = 2000;

export const esquemaContenidoCompartido = z.object({
  titulo: z
    .string()
    .trim()
    .min(1, 'oracion.errores.tituloVacio')
    .max(MAXIMO_TITULO_COMPARTIDO, 'oracion.errores.tituloLargo'),
  detalle: z.string().trim().max(MAXIMO_DETALLE_COMPARTIDO, 'compartir.errores.textoLargo'),
});

export type ContenidoCompartido = z.infer<typeof esquemaContenidoCompartido>;

/** Un sitio por el que se puede compartir. */
export interface Destino extends Camino {
  /** El de la iglesia o el grupo; en un acompañamiento, el de quien acompaña. */
  readonly nombre: string | null;
  /**
   * Con qué nombre me ven a mí ahí. Es el que puse en esa iglesia, y no el de mi perfil:
   * ese no se le enseña a nadie.
   */
  readonly miNombre: string | null;
}

/**
 * Con qué nombre la verán. Antes de elegir dónde, solo se sabe si es el mismo en todas
 * partes: si no lo es, `undefined`, que no es lo mismo que no haber puesto ninguno.
 */
export function miNombreEn(
  destinos: readonly Destino[],
  elegido: Destino | null,
): string | null | undefined {
  if (elegido !== null) return elegido.miNombre;
  const [primero, ...resto] = destinos;
  return resto.every(({ miNombre }) => miNombre === primero?.miNombre)
    ? primero?.miNombre
    : undefined;
}

export const claveDeCamino = ({ via, id }: Camino): string => `${via}:${id}`;

/** A quién le llegaría, contado antes de enviar nada. */
export interface Alcance {
  /** Con quién se puede. Se envía a estas personas y a ninguna más. */
  readonly personas: readonly { readonly usuarioId: string; readonly publicaBase64: string }[];
  /** Cuántas no la recibirían, por no haber abierto la aplicación desde que esto existe. */
  readonly sinClave: number;
  readonly demasiadas: boolean;
}

export const DURACIONES = ['siempre', 'semana', 'mes'] as const;
export type Duracion = (typeof DURACIONES)[number];

const DIAS: Readonly<Record<Duracion, number | null>> = { siempre: null, semana: 7, mes: 30 };

export function caducidad(duracion: Duracion, ahora: Date): string | null {
  const dias = DIAS[duracion];
  return dias === null ? null : new Date(ahora.getTime() + dias * 86_400_000).toISOString();
}

/** Un sitio en el que la petición ya está compartida. */
export interface Compartida extends Camino {
  readonly personas: number;
  readonly caducaEn: string | null;
}

/** Una petición de otra persona. Lo que dice nunca se guarda en el teléfono. */
export interface Recibida extends ContenidoCompartido {
  readonly id: string;
  /** Cuál es, para quien la escribió. La misma aunque la vuelva a compartir. */
  readonly peticionId: string;
  /** Todas las que dicen lo mismo: puede llegar por el grupo y por la iglesia. */
  readonly copias: readonly string[];
  readonly via: Via;
  /** La cuenta de quien la comparte. */
  readonly deId: string;
  /** Cómo se hace llamar en la iglesia. `null` si no lo ha puesto, o si no es de ninguna suya. */
  readonly de: string | null;
  readonly recibidaEn: string;
}

/** Lo que puede hacer quien recibe. Nada de esto se le dice a quien envía. */
export type AccionSobreLoRecibido =
  | { readonly hacer: 'quitar'; readonly peticion: Recibida }
  | { readonly hacer: 'dejarDeRecibir'; readonly peticion: Recibida }
  | {
      readonly hacer: 'avisar';
      readonly peticion: Recibida;
      readonly motivo: Motivo;
      readonly dejarDeRecibir: boolean;
    }
  | { readonly hacer: 'volverARecibir'; readonly personaId: string };

/** Alguien de quien se ha dejado de recibir. Sin nombre si ya no está en la iglesia. */
export interface SinRecibir {
  readonly personaId: string;
  readonly nombre: string | null;
}

export interface Recibidas {
  readonly peticiones: readonly Recibida[];
  /** Las que este dispositivo no ha podido abrir. Se dice cuántas son. */
  readonly ilegibles: number;
  /** Hay más, y se enseñan solo las últimas. */
  readonly hayMas: boolean;
}

/**
 * Quién de «Personas» sale nombrado en el texto que se va a enviar.
 *
 * Son nombres de gente que no ha decidido nada de esto: se avisa antes, no
 * después.
 */
export function nombresEnElTexto(personas: readonly string[], texto: string): readonly string[] {
  const normal = (valor: string): string =>
    ` ${valor
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[\s.,;:¡!¿?"'()«»\-–—/]+/g, ' ')} `;
  const donde = normal(texto);
  // El nombre de pila basta: se escribe «Ana» de quien se apuntó como «Ana Ruiz».
  return personas.filter((persona) => {
    const [pila = ''] = normal(persona).trim().split(' ');
    return pila.length > 1 && donde.includes(` ${pila} `);
  });
}
