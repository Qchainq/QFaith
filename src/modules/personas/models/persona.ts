// A quién acompaña alguien: su nombre, unas notas y su cumpleaños.
//
// Lo que tiene con ella —las citas, las oraciones, lo que hablaron— no se guarda aquí. Vive
// donde se escribió y se busca por el nombre, que es como se escribe: nadie elige a Marta de
// una lista para apuntarse un café con Marta.
//
// **Quien se nombra es otra persona, que no ha aceptado nada.** Va cifrado entero, no sale
// en ningún aviso y no hay manera de compartirlo.
import { z } from 'zod';

import { esquemaCumple } from '@shared/services/contenido/lider';
import type { Guardado } from '@shared/services/contenido/repositorioCifrado';

export const LARGO_DEL_NOMBRE = 120;
export const LARGO_DE_LAS_NOTAS = 10_000;
/** Los que se recuerdan de antes. Nadie cambia de nombre veinte veces. */
export const NOMBRES_DE_ANTES = 20;

export const esquemaContenidoPersona = z.object({
  nombre: z.string().min(1).max(LARGO_DEL_NOMBRE),
  /** Con los que se la apuntó antes de corregirlo: lo de entonces sigue siendo suyo. */
  nombresDeAntes: z.array(z.string().max(LARGO_DEL_NOMBRE)).max(NOMBRES_DE_ANTES).catch([]),
  /** `MM-DD`, o `null` si no se sabe. */
  cumple: esquemaCumple.nullable().catch(null),
  /** Avisar el día antes. */
  avisoDeCumple: z.boolean().catch(false),
  notas: z.string().max(LARGO_DE_LAS_NOTAS),
});
export type ContenidoPersona = z.infer<typeof esquemaContenidoPersona>;

export type Persona = Readonly<Guardado<ContenidoPersona>>;

/** Lo que se escribe. Los nombres de antes los lleva quien guarda. */
export interface BorradorPersona extends Omit<ContenidoPersona, 'nombresDeAntes'> {
  readonly id?: string;
}
