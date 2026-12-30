// Lo que alguien prepara para predicar o enseñar, y cuánto lleva.
//
// No es lo mismo que un sermón: un sermón es lo que se escucha, y sus notas son de quien lo
// oye. Esto es de quien va a hablar.
import { z } from 'zod';

import type { ConMarca } from '@shared/database/tipos';
import { esquemaAntelacion, esquemaDia, esquemaHora } from '@shared/services/contenido/agenda';
import {
  CLASES_DE_PREDICACION,
  esquemaPasos,
  type ClaseDePredicacion,
  type Paso,
} from '@shared/services/contenido/lider';
import {
  CLASE_ILUSTRACION,
  esquemaBloque,
  esquemaDelTaller,
  esquemaVez,
  LARGO_DEL_BOSQUEJO,
  type Bloque,
  type Ensayo,
  type Estudio,
  type LoDelTaller,
  type Proposito,
  type Vez,
} from '@shared/services/contenido/predicacion';
import {
  esquemaReferencia,
  MAXIMO_DE_PASAJES,
  type Referencia,
} from '@shared/services/contenido/referencia';
import type { Guardado } from '@shared/services/contenido/repositorioCifrado';

export { LARGO_DEL_BOSQUEJO };
export const LARGO_DEL_TITULO = 200;
export const LARGO_DEL_LUGAR = 200;
export const LARGO_DE_LA_IDEA = 1_000;
export const LARGO_DE_UNA_ILUSTRACION = 20_000;

const esquemaDeSiempre = z.object({
  titulo: z.string().min(1).max(LARGO_DEL_TITULO),
  clase: z.enum(CLASES_DE_PREDICACION),
  /** Cuándo toca, o `null` si todavía no tiene día. */
  fecha: esquemaDia.nullable(),
  hora: esquemaHora.nullable().catch(null),
  lugar: z.string().max(LARGO_DEL_LUGAR).catch(''),
  pasajes: z.array(esquemaReferencia).max(MAXIMO_DE_PASAJES),
  /** Lo que se quiere que quede, en una frase. */
  idea: z.string().max(LARGO_DE_LA_IDEA),
  /**
   * El de antes de que se hiciera por bloques, de una pieza. Para leer lo que haya, esté
   * donde esté, `bloquesDe`.
   */
  bosquejo: z.string().max(LARGO_DEL_BOSQUEJO),
  /** Lo que hay que hacer para tenerla. Cuántos quedan es cuánto falta. */
  pasos: esquemaPasos,
  /** Cuántos minutos antes se avisa, o `null` si no. */
  aviso: esquemaAntelacion.nullable().catch(null),
});
/** Lo que ya tenía antes del taller, y lo que lleva el formulario. */
export type LoDeSiempre = z.infer<typeof esquemaDeSiempre>;

export const esquemaContenidoPredicacion = z.object({
  ...esquemaDeSiempre.shape,
  ...esquemaDelTaller.shape,
});
export type ContenidoPredicacion = z.infer<typeof esquemaContenidoPredicacion>;

/** Con lo que no se nombra se queda lo que hubiera guardado. */
export type PredicacionPorGuardar = LoDeSiempre & Partial<LoDelTaller>;

export type Predicacion = Readonly<Guardado<ContenidoPredicacion>>;

/** Una recién creada: lo que se empieza a llenar en el taller. */
export const tallerVacio = (): LoDelTaller => esquemaDelTaller.parse({});

/** Una historia que se apunta para cuando haga falta. Vive con las predicaciones. */
export const esquemaContenidoIlustracion = z.object({
  clase: z.literal(CLASE_ILUSTRACION),
  titulo: z.string().min(1).max(LARGO_DEL_TITULO),
  texto: z.string().max(LARGO_DE_UNA_ILUSTRACION),
  pasajes: z.array(esquemaReferencia).max(MAXIMO_DE_PASAJES),
});
export type ContenidoIlustracion = z.infer<typeof esquemaContenidoIlustracion>;
export type Ilustracion = Readonly<Guardado<ContenidoIlustracion>>;

export interface BorradorIlustracion extends ConMarca {
  readonly id?: string;
  readonly titulo: string;
  readonly texto: string;
  readonly pasajes: ContenidoIlustracion['pasajes'];
}

export const esquemaDeTeachings = z.discriminatedUnion('clase', [
  esquemaContenidoPredicacion,
  esquemaContenidoIlustracion,
]);
export type ContenidoDeTeachings = z.infer<typeof esquemaDeTeachings>;

/** Un paso, y para qué día se quiere. `null` es que no tiene. */
export type PasoConDia = Paso & { readonly dia: string | null };

/**
 * Una predicación como la ve el taller: el bosquejo siempre por bloques, aunque se
 * escribiera de una pieza, y cada paso con su día.
 *
 * De lo guardado a esto, y de vuelta, en `use-cases/taller.ts`.
 */
export interface Taller {
  readonly titulo: string;
  readonly clase: ClaseDePredicacion;
  readonly fecha: string | null;
  readonly hora: string | null;
  readonly lugar: string;
  readonly aviso: number | null;
  readonly serie: string;
  readonly minutos: number | null;
  readonly pasajes: readonly Referencia[];
  readonly estudio: Estudio;
  readonly idea: string;
  readonly proposito: Proposito;
  readonly bloques: readonly Bloque[];
  readonly pasos: readonly PasoConDia[];
  readonly ensayos: readonly Ensayo[];
  readonly veces: readonly Vez[];
}

/**
 * Qué se cambia en cada parada del taller. Cada una guarda solo lo suyo.
 *
 * En la del pasaje también se tocan los apuntes: ahí va lo que se trae de lo que ya se
 * tiene. Y las preguntas que ayudan a encontrar la idea son respuestas como las demás.
 */
export const PARTES_DEL_TALLER = {
  datos: ['titulo', 'clase', 'fecha', 'hora', 'lugar', 'aviso', 'serie', 'minutos'],
  pasaje: ['pasajes', 'estudio'],
  estudio: ['estudio'],
  idea: ['idea', 'proposito', 'estudio'],
  bosquejo: ['bloques', 'minutos'],
  pasos: ['pasos'],
  veces: ['veces'],
} as const satisfies Readonly<Record<string, readonly (keyof Taller)[]>>;
export type ParteDelTaller = keyof typeof PARTES_DEL_TALLER;
/** Lo que se ve y se cambia en una parada. */
export type LoDeLaParte<P extends ParteDelTaller> = Pick<
  Taller,
  (typeof PARTES_DEL_TALLER)[P][number]
>;

const textoSinTerminar = z.string();
/**
 * Unas partes del taller mientras se escriben, para el borrador de lo que no se pudo
 * guardar. Sin medidas: que no cupiera puede ser justo por lo que no se guardó.
 */
export const esquemaDePartesEscritas = z
  .object({
    titulo: textoSinTerminar,
    clase: z.enum(CLASES_DE_PREDICACION),
    fecha: esquemaDia.nullable(),
    hora: esquemaHora.nullable(),
    lugar: textoSinTerminar,
    aviso: esquemaAntelacion.nullable(),
    serie: textoSinTerminar,
    minutos: z.number().nullable(),
    pasajes: z.array(esquemaReferencia),
    estudio: z.object({
      respuestas: z.array(z.object({ pregunta: z.string(), texto: textoSinTerminar })),
      apuntes: textoSinTerminar,
    }),
    idea: textoSinTerminar,
    proposito: z.object({
      sepa: textoSinTerminar,
      sienta: textoSinTerminar,
      haga: textoSinTerminar,
    }),
    bloques: z.array(
      esquemaBloque.extend({
        titulo: textoSinTerminar,
        texto: textoSinTerminar,
        pasajes: z.array(esquemaReferencia),
        minutos: z.number().nullable(),
      }),
    ),
    pasos: z.array(
      z.object({
        id: z.string(),
        texto: textoSinTerminar,
        hecho: z.boolean(),
        dia: esquemaDia.nullable(),
      }),
    ),
    veces: z.array(esquemaVez.extend({ comoFue: textoSinTerminar, cambiaria: textoSinTerminar })),
  })
  .partial();

export interface BorradorPredicacion extends LoDeSiempre, ConMarca {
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
