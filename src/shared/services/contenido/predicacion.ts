// Lo que lleva dentro una predicación además de lo de siempre, para quien tiene que
// entenderlo fuera de su módulo: la papelera, la búsqueda y quien elige entre dos versiones.
//
// Lo escrito no lleva `catch`, por lo mismo que en `lider.ts`: si un bloque no se entendiera
// y se diera por no puesto, al guardar el siguiente se perdería. Lo que falta porque se
// guardó antes de que existiera sí se da por no puesto, que es lo que es.
import { z } from 'zod';

import { esDia } from '@shared/i18n/calendario';

import { MAXIMO_DE_PASOS } from './lider';
import { esquemaReferencia, MAXIMO_DE_PASAJES, type Referencia } from './referencia';

/** Una historia suelta, que todavía no es de ninguna predicación. */
export const CLASE_ILUSTRACION = 'ilustracion';

/** Las partes de las que puede estar hecho un bosquejo. En este orden se ofrecen. */
export const CLASES_DE_BLOQUE = [
  'introduccion',
  'lectura',
  'punto',
  'explicacion',
  'ilustracion',
  'aplicacion',
  'transicion',
  'conclusion',
  'llamado',
  'libre',
] as const;
export type ClaseDeBloque = (typeof CLASES_DE_BLOQUE)[number];

export const LARGO_DE_LA_SERIE = 80;
export const MAXIMO_DE_BLOQUES = 60;
/** Lo que cabe en el bosquejo, entre todos sus bloques: más de dos horas hablando. */
export const LARGO_DEL_BOSQUEJO = 120_000;
export const LARGO_DEL_TITULO_DE_UN_BLOQUE = 200;
export const LARGO_DE_UNA_RESPUESTA = 5_000;
export const LARGO_DE_LOS_APUNTES = 50_000;
export const LARGO_DEL_PROPOSITO = 1_000;
export const LARGO_DE_COMO_FUE = 5_000;
/** Diez horas. Más que eso no es una predicación: es un dedo que resbaló. */
export const MAXIMO_DE_MINUTOS = 600;
/** Los últimos. Lo que se tardó hace un mes ya no dice nada. */
export const MAXIMO_DE_ENSAYOS = 10;
export const MAXIMO_DE_VECES = 200;

const esquemaId = z.string().min(1).max(64);
const esquemaMinutos = z.number().int().positive().max(MAXIMO_DE_MINUTOS).nullable();
/** Los de una parte. Con su fracción: los del ensayo son los que fueron, y suman lo que duró. */
const esquemaMinutosDeUnaParte = z.number().positive().max(MAXIMO_DE_MINUTOS).nullable();
const esquemaSegundos = z.number().int().nonnegative();
const esquemaElDia = z.string().refine(esDia);

export const esquemaBloque = z.object({
  id: esquemaId,
  clase: z.enum(CLASES_DE_BLOQUE),
  titulo: z.string().max(LARGO_DEL_TITULO_DE_UN_BLOQUE),
  texto: z.string().max(LARGO_DEL_BOSQUEJO),
  pasajes: z.array(esquemaReferencia).max(MAXIMO_DE_PASAJES),
  /** Cuánto se quiere que dure, o `null` para calcularlo por lo que haya escrito. */
  minutos: esquemaMinutosDeUnaParte,
  /** De qué ilustración suelta se trajo, para saber dónde se ha usado cada una. */
  deIlustracion: esquemaId.nullable().default(null),
  /** Qué frase de ayuda le puso la forma con la que se empezó. Es un código, no un texto. */
  guia: z.string().max(40).default(''),
});
export interface Bloque extends Readonly<Omit<z.infer<typeof esquemaBloque>, 'pasajes'>> {
  readonly pasajes: readonly Referencia[];
}

/** Lo que se contestó a una pregunta. Cuál es va con su código. */
export const esquemaRespuesta = z.object({
  pregunta: z.string().min(1).max(40),
  texto: z.string().max(LARGO_DE_UNA_RESPUESTA),
});
export type Respuesta = Readonly<z.infer<typeof esquemaRespuesta>>;

export const esquemaEstudio = z.object({
  respuestas: z.array(esquemaRespuesta).max(60),
  apuntes: z.string().max(LARGO_DE_LOS_APUNTES),
});
export interface Estudio {
  readonly respuestas: readonly Respuesta[];
  readonly apuntes: string;
}

/** Para qué se predica: que quien escuche sepa, sienta y haga. */
export const esquemaProposito = z.object({
  sepa: z.string().max(LARGO_DEL_PROPOSITO),
  sienta: z.string().max(LARGO_DEL_PROPOSITO),
  haga: z.string().max(LARGO_DEL_PROPOSITO),
});
export type Proposito = Readonly<z.infer<typeof esquemaProposito>>;

/** Una vez que se dio en voz alta para probarla. */
export const esquemaEnsayo = z.object({
  /** El instante en que se empezó. */
  fecha: z.string().refine((instante) => !Number.isNaN(Date.parse(instante))),
  segundos: esquemaSegundos,
  porBloque: z.array(z.object({ id: esquemaId, segundos: esquemaSegundos })).max(200),
});
export interface Ensayo {
  readonly fecha: string;
  readonly segundos: number;
  readonly porBloque: readonly { readonly id: string; readonly segundos: number }[];
}

/** Una vez que se dio de verdad. */
export const esquemaVez = z.object({
  id: esquemaId,
  fecha: esquemaElDia,
  lugar: z.string().max(200),
  minutos: esquemaMinutos,
  comoFue: z.string().max(LARGO_DE_COMO_FUE),
  cambiaria: z.string().max(LARGO_DE_COMO_FUE),
  /** Se dio con la predicación de la que se sacó esta. Es historia: esta aún no se ha dado. */
  deAntes: z.literal(true).optional(),
});
export type Vez = Readonly<z.infer<typeof esquemaVez>>;

/** Para qué día se quiere un paso. */
const esquemaDiaDeUnPaso = z.object({ id: esquemaId, dia: esquemaElDia });

/**
 * Lo que ganó una predicación con el taller.
 *
 * Los días de los pasos van aparte y no dentro de cada paso: una versión que no los conozca
 * escribe la lista de pasos entera al marcar uno, y se los llevaría (`conservar.ts`).
 */
export const esquemaDelTaller = z.object({
  /** Vacía si no es de ninguna. */
  serie: z.string().max(LARGO_DE_LA_SERIE).default(''),
  /** Cuánto se quiere que dure. */
  minutos: esquemaMinutos.default(null),
  estudio: esquemaEstudio.default(() => ({ respuestas: [], apuntes: '' })),
  proposito: esquemaProposito.default(() => ({ sepa: '', sienta: '', haga: '' })),
  bloques: z
    .array(esquemaBloque)
    .max(MAXIMO_DE_BLOQUES)
    .default(() => []),
  diasDePasos: z
    .array(esquemaDiaDeUnPaso)
    .max(MAXIMO_DE_PASOS)
    .default(() => []),
  ensayos: z
    .array(esquemaEnsayo)
    .max(MAXIMO_DE_ENSAYOS)
    .default(() => []),
  veces: z
    .array(esquemaVez)
    .max(MAXIMO_DE_VECES)
    .default(() => []),
});
export type LoDelTaller = z.infer<typeof esquemaDelTaller>;

/** De un bloque de una versión más nueva se enseña lo que se entienda, que es lo escrito. */
const bloquePorEnsenar = z.object({
  id: z.string().catch(''),
  clase: esquemaBloque.shape.clase.catch('libre'),
  titulo: z.string().catch(''),
  texto: z.string().catch(''),
  pasajes: esquemaBloque.shape.pasajes.catch([]),
  minutos: esquemaMinutosDeUnaParte.catch(null),
});

/**
 * Cada cosa por su lado, para enseñar lo que se entienda aunque otra no. Aquí sí se perdona:
 * solo se lee, y nada de lo que salga se guarda.
 */
export const tallerPorEnsenar = z.object({
  serie: esquemaDelTaller.shape.serie.catch(''),
  minutos: esquemaDelTaller.shape.minutos.catch(null),
  estudio: esquemaDelTaller.shape.estudio.catch({ respuestas: [], apuntes: '' }),
  proposito: esquemaDelTaller.shape.proposito.catch({ sepa: '', sienta: '', haga: '' }),
  bloques: z.array(bloquePorEnsenar).catch([]),
  diasDePasos: esquemaDelTaller.shape.diasDePasos.catch([]),
  ensayos: esquemaDelTaller.shape.ensayos.catch([]),
  veces: esquemaDelTaller.shape.veces.catch([]),
});
