// Lo que se guarda de un acompañamiento.
//
// **Va cifrado entero, también qué es cada cosa** (migración 0047). Casi todo esto habla de otra
// persona, que a lo mejor ni sabe que existe la aplicación: que alguien tenga escritas notas
// delicadas de ella ya es algo que no tiene por qué saber nadie.
//
// De un proceso, de con quién se comparte y de a quién hay que atender hay uno por persona, así
// que su identificador sale de lo que es y dos teléfonos sin conexión hablan de lo mismo. Los
// avances y las notas son cada uno el suyo.
//
// **Leer no recorta.** Aquí no se dice cuánto cabe, sino al escribir (`topes.ts`): lo que han
// juntado dos teléfonos, o ha escrito una versión posterior, puede pasarse, y vaciar una lista
// porque se pasa sería perderla en cuanto se guardara cualquier otra cosa.
import { z } from 'zod';

import { esquemaDia } from '@shared/services/contenido/agenda';
import type { Guardado } from '@shared/services/contenido/repositorioCifrado';

import { ETAPAS } from './etapas';

export const LARGO_DE_UN_OBJETIVO = 300;
export const LARGO_DE_UN_TEMA = 120;
export const LARGO_DE_UN_AVANCE = 2000;
export const LARGO_DE_UNA_NOTA = 10_000;
export const LARGO_DE_UNAS_PALABRAS = 500;
export const LARGO_DEL_PUNTO_DE_PARTIDA = 2000;
export const LARGO_DEL_NOMBRE = 80;
export const OBJETIVOS_COMO_MUCHO = 40;
export const TEMAS_COMO_MUCHO = 60;
export const PASOS_COMO_MUCHO = 200;
export const PROPUESTAS_COMO_MUCHO = 40;
export const AVANCES_COMO_MUCHO = 2000;
/** De lo que alguien cuenta de sí. Lo de antes sigue siendo suyo, pero ya no se enseña. */
export const AVANCES_QUE_SE_ENSENAN = 30;

const esquemaId = z.string().min(1).max(64);
/** Lo que una versión de antes no escribía. Lo que está y no se entiende no es una lista vacía. */
const lista = <T extends z.ZodType>(de: T) => z.array(de).default([]);
const esquemaPalabras = z.object({
  texto: z.string().min(1),
  dia: esquemaDia,
});
export type Palabras = Readonly<z.infer<typeof esquemaPalabras>>;

// ── El proceso ───────────────────────────────────────────────────────────

/**
 * En qué queda un objetivo.
 *
 *   · `propuesto`: lo ha pensado quien acompaña, y falta hablarlo o que la persona conteste.
 *   · `porHablar`: ella quiere hablarlo antes.
 *   · `ahoraNo`: ha dicho que ahora no. No es un fracaso, y no se le insiste.
 *   · `dejado`: se acordó y se decidió dejarlo.
 */
export const ESTADOS_DE_OBJETIVO = [
  'propuesto',
  'porHablar',
  'acordado',
  'ahoraNo',
  'logrado',
  'dejado',
] as const;
export type EstadoDeObjetivo = (typeof ESTADOS_DE_OBJETIVO)[number];

export const esquemaObjetivo = z.object({
  id: esquemaId,
  texto: z.string().min(1),
  estado: z.enum(ESTADOS_DE_OBJETIVO),
  /** Cuándo se pensó. */
  desde: esquemaDia,
  acordadoEl: esquemaDia.nullable().catch(null),
  /** Cuándo se quedó en mirar cómo va. */
  revisar: esquemaDia.nullable().catch(null),
  logradoEl: esquemaDia.nullable().catch(null),
  /** Lo propuso la persona. */
  deElla: z.boolean().catch(false),
  /**
   * Cuántas veces se ha propuesto. Cambiar lo que dice, o volver a proponerlo, es otra: lo que
   * la persona contestó a la de antes no vale para esta.
   */
  vuelta: z.number().int().min(1).catch(1),
  /** La respuesta suya que ya está apuntada aquí. Sin esto se apuntaría en cada ronda. */
  respuestaVista: z.string().max(64).catch(''),
});
export type Objetivo = Readonly<z.infer<typeof esquemaObjetivo>>;

export const esquemaTema = z.object({
  id: esquemaId,
  texto: z.string().min(1),
  desde: esquemaDia,
  /** El día en que se dio por hablado, o `null` si se sigue con él. */
  hasta: esquemaDia.nullable().catch(null),
});
export type Tema = Readonly<z.infer<typeof esquemaTema>>;

const esquemaPaso = z.object({
  /** `null`: se dejó sin decir ninguna. */
  etapa: z.enum(ETAPAS).nullable(),
  dia: esquemaDia,
});
export type Paso = Readonly<z.infer<typeof esquemaPaso>>;

/** Por qué termina. Ninguno es malo. */
export const MOTIVOS_DE_CIERRE = [
  'caminaPorSuCuenta',
  'acompanaAOtros',
  'sigueConOtraPersona',
  'seMudo',
  'loDejamos',
] as const;
export type MotivoDeCierre = (typeof MOTIVOS_DE_CIERRE)[number];

export const esquemaCierre = z.object({
  dia: esquemaDia,
  motivo: z.enum(MOTIVOS_DE_CIERRE).catch('loDejamos'),
  /** Qué deja este tiempo. Es para quien acompaña. */
  balance: z.string().catch(''),
  /** Lo que se le dice a la persona, si participa. */
  palabras: z.string().catch(''),
  /**
   * Cuándo se hizo de verdad, en UTC. El día lo escribe quien acompaña, y puede ser de hace
   * meses: con él no se sabría si ella participaba ya.
   */
  hechoEn: z.string().max(40).optional().catch(undefined),
});
export type Cierre = Readonly<z.infer<typeof esquemaCierre>>;

export const esquemaProceso = z.object({
  clase: z.literal('proceso'),
  personaId: esquemaId,
  /** Cuál de los que ha tenido con ella, desde 1. */
  numero: z.number().int().min(1),
  inicio: esquemaDia,
  /** Cómo estaba al empezar, y qué buscaba. */
  puntoDePartida: z.string().catch(''),
  /** Por dónde ha ido pasando. Está en la última. */
  pasos: z.array(esquemaPaso),
  objetivos: z.array(esquemaObjetivo),
  temas: z.array(esquemaTema),
  cierre: esquemaCierre.nullable(),
  /** Lo que se escribió al cerrarlo, si después se reabrió. */
  cierreDeAntes: esquemaCierre.optional().catch(undefined),
});
export type ContenidoProceso = Readonly<z.infer<typeof esquemaProceso>>;

// ── Lo que se va apuntando ───────────────────────────────────────────────

export const CLASES_DE_AVANCE = ['paso', 'decision', 'respuesta', 'dificil'] as const;
export type ClaseDeAvance = (typeof CLASES_DE_AVANCE)[number];

export const esquemaAvance = z.object({
  clase: z.literal('avance'),
  personaId: esquemaId,
  dia: esquemaDia,
  texto: z.string().min(1),
  que: z.enum(CLASES_DE_AVANCE).catch('paso'),
  /** Con qué objetivo tiene que ver, si con alguno. Vacío si con ninguno. */
  objetivoId: z.string().max(64).catch(''),
});
export type ContenidoAvance = Readonly<z.infer<typeof esquemaAvance>>;

/** Si la persona sabe que está escrito. No impide guardarlo: hace pensarlo. */
export const CONSENTIMIENTOS = ['mePidio', 'loSabe', 'todaviaNo'] as const;
export type Consentimiento = (typeof CONSENTIMIENTOS)[number];

/** El mismo que en `SobreCifrado`. */
const esquemaSobre = z.object({
  encryptedPayload: z.string().min(1),
  encryptionVersion: z.number().int(),
  keyId: z.string().min(1),
  nonce: z.string().min(1),
  contentHash: z.string(),
});

/**
 * Una nota protegida: lo que alguien contó y no debería leer nadie por encima del hombro.
 *
 * Lo que dice va en otro sobre dentro de este, y solo se abre después de identificarse. Así lo
 * que recorre todos los registros —la búsqueda, los cambios por decidir, la papelera— sabe que
 * hay una nota, y no lo que pone.
 */
export const esquemaNota = z.object({
  clase: z.literal('nota'),
  personaId: esquemaId,
  dia: esquemaDia,
  /** Cuándo se quedó en mirar si todavía hace falta guardarla. */
  repasar: esquemaDia.nullable().catch(null),
  /**
   * De quién es el sobre de dentro. No es el identificador del registro: al quedarse con las dos
   * versiones de un conflicto, una cambia de identificador y dejaría de abrirse.
   */
  selloId: esquemaId,
  sobre: esquemaSobre,
});
export type ContenidoNota = Readonly<z.infer<typeof esquemaNota>>;

/** Lo de dentro. */
export const esquemaDentroDeNota = z.object({
  texto: z.string().min(1),
  consentimiento: z.enum(CONSENTIMIENTOS).catch('todaviaNo'),
});
export type DentroDeNota = Readonly<z.infer<typeof esquemaDentroDeNota>>;

// ── Con quién se comparte, y a quién atender ─────────────────────────────

/** Lo que quien acompaña enseña además de los objetivos. Todo apagado hasta que lo encienda. */
export const LO_QUE_SE_COMPARTE = ['etapa', 'proxima', 'encargos'] as const;
export type LoQueSeComparte = (typeof LO_QUE_SE_COMPARTE)[number];

const esquemaComparto = z.object({
  etapa: z.boolean().catch(false),
  proxima: z.boolean().catch(false),
  encargos: z.boolean().catch(false),
});
export type Comparto = Readonly<z.infer<typeof esquemaComparto>>;

const NADA: Comparto = { etapa: false, proxima: false, encargos: false };

export const esquemaVinculo = z.object({
  clase: z.literal('vinculo'),
  personaId: esquemaId,
  /** La que se le ha dado y todavía no ha aceptado. */
  invitacion: z
    .object({
      id: esquemaId,
      codigo: z.string().min(1).max(20),
      /** Hasta cuándo vale, en UTC. `null` si el servidor todavía no la tiene. */
      vence: z.string().max(40).nullable().catch(null),
    })
    .nullable()
    .catch(null),
  /** El que hay en el servidor, o vacío si no participa. */
  acompanamientoId: z.string().max(64).catch(''),
  /** Con qué nombre le ve ella. */
  miNombre: z.string().catch(''),
  comparto: esquemaComparto.catch(NADA),
  /** Unas palabras de ánimo. Son unas: las nuevas sustituyen a las de antes. No es un chat. */
  palabras: esquemaPalabras.nullable().catch(null),
  /** El «me gustaría hablar» que ya se ha atendido. */
  hablarAtendido: z.string().max(64).catch(''),
  /** Lo suyo que ya se ha leído, por sus identificadores. A ella no se le dice. */
  leido: lista(z.string().max(64)),
  /**
   * Desde cuándo participa, en UTC y según el servidor. Lo que terminó antes no se le enseña:
   * nadie contaba entonces con que lo leyera.
   */
  participaDesde: z.string().max(40).optional().catch(undefined),
  /**
   * Las invitaciones que ya no se quieren y quizá sigan abiertas. Se retiran en cuanto haya red.
   */
  porRetirar: lista(esquemaId),
});
export type ContenidoVinculo = Readonly<z.infer<typeof esquemaVinculo>>;

export const sinVinculo = (personaId: string): ContenidoVinculo => ({
  clase: 'vinculo',
  personaId,
  invitacion: null,
  acompanamientoId: '',
  miNombre: '',
  comparto: NADA,
  palabras: null,
  hablarAtendido: '',
  leido: [],
  porRetirar: [],
});

/** Alguien que ahora necesita más cuidado. Lo dice quien acompaña, no una cuenta de días. */
export const esquemaAtencion = z.object({
  clase: z.literal('atencion'),
  personaId: esquemaId,
  /** `null`: ya no. */
  desde: esquemaDia.nullable(),
  /** Hasta cuándo, o `null` si hasta que se quite. */
  hasta: esquemaDia.nullable().catch(null),
  motivo: z.string().catch(''),
});
export type ContenidoAtencion = Readonly<z.infer<typeof esquemaAtencion>>;

// ── Lo de quien es acompañado ────────────────────────────────────────────

export const RESPUESTAS = ['acepto', 'hablarlo', 'ahoraNo'] as const;
export type Respuesta = (typeof RESPUESTAS)[number];

export const esquemaRespuesta = z.object({
  id: esquemaId,
  objetivoId: esquemaId,
  vuelta: z.number().int().min(1),
  respuesta: z.enum(RESPUESTAS),
  dia: esquemaDia,
  /** Si quiere decir algo. */
  nota: z.string().catch(''),
  /** Lo que decía el objetivo. Si ya dice otra cosa, no es a eso a lo que contestó. */
  texto: z.string().optional().catch(undefined),
});
export type RespuestaAObjetivo = Readonly<z.infer<typeof esquemaRespuesta>>;

export const esquemaAvancePropio = z.object({
  id: esquemaId,
  dia: esquemaDia,
  texto: z.string().min(1),
  objetivoId: z.string().max(64).catch(''),
  /** Se lo enseña a quien le acompaña. Se elige en cada uno, y se puede cambiar después. */
  compartido: z.boolean().catch(false),
});
export type AvancePropio = Readonly<z.infer<typeof esquemaAvancePropio>>;

export const esquemaPropuesto = z.object({
  id: esquemaId,
  texto: z.string().min(1),
  dia: esquemaDia,
});
export type Propuesto = Readonly<z.infer<typeof esquemaPropuesto>>;

export const esquemaMio = z.object({
  clase: z.literal('mio'),
  acompanamientoId: esquemaId,
  /** Quién le acompaña, con el nombre con el que invitó. */
  quien: z.string().catch(''),
  desde: esquemaDia,
  /** Ha dejado de enseñar nada, sin terminar. Lo que apunte se queda aquí. */
  enPausa: z.boolean().catch(false),
  /** El nombre con el que quiere que le vean. */
  miNombre: z.string().catch(''),
  respuestas: lista(esquemaRespuesta),
  /**
   * Lo que aceptó, con sus palabras. Al terminar se borra lo que enseñaba la otra persona, y lo
   * que alguien decidió sigue siendo suyo.
   */
  acepte: lista(esquemaPropuesto),
  propuestos: lista(esquemaPropuesto),
  avances: lista(esquemaAvancePropio),
  /** De los compromisos, los que dice que ya hizo. */
  hechos: lista(z.string().max(64)),
  /** «Me gustaría hablar». El último, y de qué día. */
  hablar: z.object({ id: esquemaId, dia: esquemaDia }).nullable().catch(null),
  /** Cuando terminó, y con qué palabras. */
  fin: z
    .object({ dia: esquemaDia, palabras: z.string().catch('') })
    .nullable()
    .catch(null),
  /**
   * Qué día se vio aquí que quien acompaña lo daba por terminado. Desde ahí se cuenta para
   * terminarlo del todo: el día que puso quien acompaña puede ser de hace meses. No está cuando
   * ya se terminó del todo.
   */
  finVisto: esquemaDia.optional().catch(undefined),
});
export type ContenidoMio = Readonly<z.infer<typeof esquemaMio>>;

// ── Todo ─────────────────────────────────────────────────────────────────

export const ESQUEMAS = {
  proceso: esquemaProceso,
  avance: esquemaAvance,
  nota: esquemaNota,
  vinculo: esquemaVinculo,
  atencion: esquemaAtencion,
  mio: esquemaMio,
} as const;

export const esquemaAcompanamiento = z.discriminatedUnion('clase', [
  esquemaProceso,
  esquemaAvance,
  esquemaNota,
  esquemaVinculo,
  esquemaAtencion,
  esquemaMio,
]);
export type ContenidoAcompanamiento = z.infer<typeof esquemaAcompanamiento>;
export type RegistroDeAcompanamiento = Readonly<Guardado<ContenidoAcompanamiento>>;

export type Proceso = Readonly<Guardado<ContenidoProceso>>;
export type Avance = Readonly<Guardado<ContenidoAvance>>;
export type Nota = Readonly<Guardado<ContenidoNota>>;
export type Mio = Readonly<Guardado<ContenidoMio>>;

export type ConIdentidad = ContenidoProceso | ContenidoVinculo | ContenidoAtencion | ContenidoMio;

/** De qué es lo que se guarda, sin la clave: de aquí sale su identificador. */
export const nombreDe = (contenido: ConIdentidad): string => {
  switch (contenido.clase) {
    case 'proceso':
      return `proceso/${contenido.personaId}/${contenido.numero}`;
    case 'vinculo':
      return `vinculo/${contenido.personaId}`;
    case 'atencion':
      return `atencion/${contenido.personaId}`;
    case 'mio':
      return `mio/${contenido.acompanamientoId}`;
  }
};

export const etapaDe = ({ pasos }: Pick<ContenidoProceso, 'pasos'>) => pasos.at(-1)?.etapa ?? null;

/** Los que siguen en pie: lo que se acordó y lo que falta por hablar. */
export const estaEnPie = ({ estado }: Pick<Objetivo, 'estado'>): boolean =>
  estado === 'acordado' || estado === 'propuesto' || estado === 'porHablar';

export const sinNadaMio = (
  acompanamientoId: string,
  como: Pick<ContenidoMio, 'quien' | 'desde'> & Partial<Pick<ContenidoMio, 'miNombre'>>,
): ContenidoMio => ({
  clase: 'mio',
  acompanamientoId,
  miNombre: '',
  ...como,
  enPausa: false,
  respuestas: [],
  acepte: [],
  propuestos: [],
  avances: [],
  hechos: [],
  hablar: null,
  fin: null,
});
