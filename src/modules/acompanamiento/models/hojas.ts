// Lo que cada una de las dos personas enseña a la otra.
//
// Una hoja por lado, que se escribe entera cada vez y se sella para quien la lee
// (`crypto/comparticion.ts`). Aquí está **todo** lo que sale: si algo no está en estos dos
// esquemas, la otra persona no lo ve. Las notas, los avances y el punto de partida que apunta
// quien acompaña no están, y no deben añadirse.
//
// Lo escribe el teléfono de otra persona, quizá con otra versión: al leerlo, lo que no se
// entiende se deja fuera de uno en uno y lo que se pasa se recorta. Aquí no se pierde nada: quien
// lo escribió lo tiene entero.
import { z } from 'zod';

import { esquemaDia, esquemaHora } from '@shared/services/contenido/agenda';

import { ETAPAS } from './etapas';
import {
  esquemaAvancePropio,
  esquemaPropuesto,
  esquemaRespuesta,
  ESTADOS_DE_OBJETIVO,
  LARGO_DE_UN_AVANCE,
  LARGO_DE_UN_OBJETIVO,
  LARGO_DE_UNAS_PALABRAS,
  LARGO_DEL_NOMBRE,
} from './registros';

export const ENCARGOS_COMO_MUCHO = 30;
export const LARGO_DE_UN_ENCARGO = 200;
/** De cada clase de cosas. Más, en una pantalla, no las leería nadie. */
const COSAS_COMO_MUCHO = 200;

const corto = (tope: number) =>
  z
    .string()
    .min(1)
    .transform((texto) => texto.slice(0, tope));

/** Las que se entienden, y ninguna dos veces. */
const lasQueSeEntienden = <T extends z.ZodType>(cada: T, claveDe: (una: z.infer<T>) => string) =>
  z.array(z.unknown()).transform((crudas) => {
    const buenas = new Map<string, z.infer<T>>();
    for (const cruda of crudas) {
      const { data } = cada.safeParse(cruda);
      if (data !== undefined && !buenas.has(claveDe(data))) buenas.set(claveDe(data), data);
      if (buenas.size >= COSAS_COMO_MUCHO) break;
    }
    return [...buenas.values()];
  });
const porId = ({ id }: { readonly id: string }): string => id;

const esquemaObjetivoVisto = z.object({
  id: z.string().min(1).max(64),
  texto: corto(LARGO_DE_UN_OBJETIVO),
  estado: z.enum(ESTADOS_DE_OBJETIVO).catch('propuesto'),
  vuelta: z.number().int().min(1).catch(1),
  revisar: esquemaDia.nullable().catch(null),
});
export type ObjetivoVisto = Readonly<z.infer<typeof esquemaObjetivoVisto>>;

const esquemaEncargoVisto = z.object({
  id: z.string().min(1).max(64),
  texto: corto(LARGO_DE_UN_ENCARGO),
  dia: esquemaDia.nullable().catch(null),
  hecho: z.boolean().catch(false),
});
export type EncargoVisto = Readonly<z.infer<typeof esquemaEncargoVisto>>;

/** Lo que ve quien es acompañado. */
export const esquemaHojaDeQuienAcompana = z.object({
  nombre: corto(LARGO_DEL_NOMBRE).catch(''),
  objetivos: lasQueSeEntienden(esquemaObjetivoVisto, porId).catch([]),
  /** Solo si quien acompaña quiere enseñarlo. Lo que falta no se enseña, y se dice. */
  etapa: z.enum(ETAPAS).nullable().catch(null),
  proxima: z
    .object({ dia: esquemaDia, hora: esquemaHora.nullable().catch(null) })
    .nullable()
    .catch(null),
  encargos: lasQueSeEntienden(esquemaEncargoVisto, porId).nullable().catch(null),
  palabras: z
    .object({ texto: corto(LARGO_DE_UNAS_PALABRAS), dia: esquemaDia })
    .nullable()
    .catch(null),
  /**
   * Se da por terminado. Quien lo lee se guarda las palabras, y a los treinta días su teléfono
   * lo termina del todo: entonces se borran las dos hojas. Mientras, se puede retomar.
   */
  fin: z
    .object({ dia: esquemaDia, palabras: corto(LARGO_DE_UNAS_PALABRAS).catch('') })
    .nullable()
    .catch(null),
});
export type HojaDeQuienAcompana = Readonly<z.infer<typeof esquemaHojaDeQuienAcompana>>;

/** Lo que ve quien acompaña. */
export const esquemaHojaDeQuienEsAcompanado = z.object({
  nombre: corto(LARGO_DEL_NOMBRE).catch(''),
  respuestas: lasQueSeEntienden(
    esquemaRespuesta.extend({ nota: corto(LARGO_DE_UNAS_PALABRAS).catch('') }),
    porId,
  ).catch([]),
  propuestos: lasQueSeEntienden(
    esquemaPropuesto.extend({ texto: corto(LARGO_DE_UN_OBJETIVO) }),
    porId,
  ).catch([]),
  /** Los últimos, el más reciente primero. */
  avances: lasQueSeEntienden(
    esquemaAvancePropio.omit({ compartido: true }).extend({ texto: corto(LARGO_DE_UN_AVANCE) }),
    porId,
  ).catch([]),
  hechos: lasQueSeEntienden(z.string().min(1).max(64), (id) => id).catch([]),
  hablar: z
    .object({ id: z.string().min(1).max(64), dia: esquemaDia })
    .nullable()
    .catch(null),
});
export type HojaDeQuienEsAcompanado = Readonly<z.infer<typeof esquemaHojaDeQuienEsAcompanado>>;

/** Un acompañamiento en marcha, con lo que enseña la otra persona ya abierto. */
interface EnMarcha {
  readonly id: string;
  readonly otraPersonaId: string;
  readonly iglesiaId: string | null;
  readonly desde: string | null;
  /** Con la que sellarle lo suyo. `null` si no ha abierto una versión que la publique. */
  readonly publicaBase64: string | null;
  /** El de la hoja propia que hay puesta, o `null` si no hay ninguna. */
  readonly miResumen: string | null;
  /** Hay hoja y no se puede abrir. */
  readonly ilegible: boolean;
}

export interface ALaQueAcompano extends EnMarcha {
  readonly soyMentor: true;
  /** De qué invitación nació, para saber de quién se trata. */
  readonly invitacionId: string | null;
  readonly hoja: HojaDeQuienEsAcompanado | null;
}

export interface QuienMeAcompana extends EnMarcha {
  readonly soyMentor: false;
  readonly hoja: HojaDeQuienAcompana | null;
}

export type Acompanamiento = ALaQueAcompano | QuienMeAcompana;
