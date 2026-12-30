// Lo que alguien prepara para predicar o enseñar, y cuánto lleva.
//
// No es lo mismo que un sermón: un sermón es lo que se escucha, y sus notas son de quien lo
// oye. Esto es de quien va a hablar.
import { z } from 'zod';

import type { ConMarca } from '@shared/database/tipos';
import { esquemaAntelacion, esquemaDia, esquemaHora } from '@shared/services/contenido/agenda';
import { CLASES_DE_PREDICACION, esquemaPasos } from '@shared/services/contenido/lider';
import { esquemaReferencia, MAXIMO_DE_PASAJES } from '@shared/services/contenido/referencia';
import type { Guardado } from '@shared/services/contenido/repositorioCifrado';

export const LARGO_DEL_TITULO = 200;
export const LARGO_DEL_LUGAR = 200;
export const LARGO_DE_LA_IDEA = 1_000;
export const LARGO_DEL_BOSQUEJO = 50_000;

export const esquemaContenidoPredicacion = z.object({
  titulo: z.string().min(1).max(LARGO_DEL_TITULO),
  clase: z.enum(CLASES_DE_PREDICACION),
  /** Cuándo toca, o `null` si todavía no tiene día. */
  fecha: esquemaDia.nullable(),
  hora: esquemaHora.nullable().catch(null),
  lugar: z.string().max(LARGO_DEL_LUGAR).catch(''),
  pasajes: z.array(esquemaReferencia).max(MAXIMO_DE_PASAJES),
  /** Lo que se quiere que quede, en una frase. */
  idea: z.string().max(LARGO_DE_LA_IDEA),
  bosquejo: z.string().max(LARGO_DEL_BOSQUEJO),
  /** Lo que hay que hacer para tenerla. Cuántos quedan es cuánto falta. */
  pasos: esquemaPasos,
  /** Cuántos minutos antes se avisa, o `null` si no. */
  aviso: esquemaAntelacion.nullable().catch(null),
});
export type ContenidoPredicacion = z.infer<typeof esquemaContenidoPredicacion>;

export type Predicacion = Readonly<Guardado<ContenidoPredicacion>>;

export interface BorradorPredicacion extends ContenidoPredicacion, ConMarca {
  readonly id?: string;
}

/**
 * Lo que hay en el formulario mientras se escribe. Vacío es que no está puesto, y puede
 * haber algo a medias: una hora sin terminar, un pasaje sin añadir o un paso sin nada.
 */
export const esquemaFormularioPredicacion = z.object({
  titulo: z.string(),
  clase: z.enum(CLASES_DE_PREDICACION),
  fecha: z.string(),
  hora: z.string(),
  aviso: esquemaAntelacion.nullable(),
  lugar: z.string(),
  pasajes: z.array(esquemaReferencia),
  pasaje: z.string(),
  idea: z.string(),
  bosquejo: z.string(),
  pasos: z.array(z.object({ id: z.string(), texto: z.string(), hecho: z.boolean() })),
});
export type FormularioPredicacion = z.infer<typeof esquemaFormularioPredicacion>;
