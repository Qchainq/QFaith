// Modelo de la Biblioteca de Vida (Documento 11, módulo 6): lo que una persona ha escrito
// en toda la aplicación, para volver a encontrarlo.
//
// Es un índice y no una copia. De cada cosa se sabe dónde está, de qué día es, de qué trata
// y qué pasajes cita; lo que dice se abre en su sitio cuando se va a ver. Con el texto
// copiado aquí, borrarlo o guardarlo en el Arca dejaría un rastro legible en otro lado.
//
// Todo se deduce en el dispositivo, después de descifrar. Lo único que se guarda y se
// sincroniza es lo que la persona corrige: el tema que le pone a algo con su mano.
import { z } from 'zod';

import type { RegistroLocal } from '@shared/database/tipos';
import type { TipoContenido } from '@shared/services/contenido/catalogo';
import type { Referencia } from '@shared/services/contenido/referencia';

/** Los diez temas del Documento 11. Son descriptivos, nunca un juicio. */
export const TEMAS = [
  'perdon',
  'fe',
  'esperanza',
  'familia',
  'servicio',
  'ansiedad',
  'gozo',
  'amor',
  'liderazgo',
  'evangelismo',
] as const;
export type Tema = (typeof TEMAS)[number];

/**
 * De dónde sale lo que hay aquí, y de qué tipo es cada original. A él lleva su línea.
 *
 * Los nombres son los que admite `source_type` en el servidor (migraciones 0009 y 0040).
 */
export const TIPO_DEL_ORIGINAL = {
  diario: 'journal_entries',
  oracion: 'prayers',
  memorial: 'memorials',
  notaSermon: 'sermon_notes',
  notaBiblica: 'bible_notes',
  lecturaDePlan: 'reading_progress',
} as const satisfies Record<string, TipoContenido>;
export type Origen = keyof typeof TIPO_DEL_ORIGINAL;
export type TipoOriginal = (typeof TIPO_DEL_ORIGINAL)[Origen];
export const ORIGENES = Object.keys(TIPO_DEL_ORIGINAL) as readonly Origen[];

/**
 * Lo que viaja cifrado: los temas que la persona ha elegido para algo suyo. Ninguno también
 * es una elección: «esto no trata de nada de eso».
 *
 * `titulo`, `resumen` y `temas` son de las fichas que hacían las versiones de antes, con un
 * trozo de lo escrito. Van vacíos: aquí no se copia nada.
 */
export const esquemaContenidoElemento = z.object({
  titulo: z.string().max(200),
  resumen: z.string().max(500),
  temas: z.array(z.enum(TEMAS)).max(TEMAS.length),
  temasAMano: z.array(z.enum(TEMAS)).max(TEMAS.length).optional(),
});
export type ContenidoElemento = z.infer<typeof esquemaContenidoElemento>;

/** Los temas que alguien le ha puesto a algo suyo. */
export interface Correccion {
  readonly id: string;
  readonly origen: Origen;
  readonly origenId: string;
  readonly temas: readonly Tema[];
}

/** Algo escrito, visto desde aquí. */
export interface Pieza {
  /** El de su original. */
  readonly id: string;
  readonly origen: Origen;
  /** `AAAA-MM-DD`, el de lo que cuenta y no el de cuándo se tecleó. Un recuerdo puede no
   * tenerlo, y no se le inventa. */
  readonly dia: string | null;
  readonly temas: readonly Tema[];
  /** Los temas los ha puesto la persona. */
  readonly aMano: boolean;
  readonly pasajes: readonly Referencia[];
  /** Cerrado, tal como está guardado. Se abre al enseñarlo. */
  readonly registro: RegistroLocal;
  /** Lo que se fue anotando en una petición, de lo primero a lo último. */
  readonly avances: readonly RegistroLocal[];
}
