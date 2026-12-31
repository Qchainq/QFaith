// Cómo organiza alguien su tiempo: con qué horas cuenta, la semana que preparó, lo que más le
// importa de un día y cómo quiere que Inicio le acompañe. Y su foto, que no es de su tiempo pero
// se guarda igual: cifrada, y una sola.
//
// **Va cifrado entero.** A qué hora se levanta alguien, qué noche guarda para su familia y qué
// día descansa cuentan su vida tanto como sus citas (migración 0046).
//
// De cada cosa hay una sola: un horario, un Inicio, una foto, una semana de cada lunes, un día de
// cada fecha. Por eso su identificador sale de lo que es, y dos teléfonos sin conexión hablan de lo
// mismo.
import { z } from 'zod';

import { diaDeLaSemanaDe, moverDia } from '@shared/i18n/calendario';
import {
  esquemaDia,
  esquemaHora,
  esquemaJornada,
  type Jornada,
} from '@shared/services/contenido/agenda';
import type { Guardado } from '@shared/services/contenido/repositorioCifrado';

export const DIAS_DE_LA_SEMANA = 7;
/** Más de tres cosas importantes son una lista, y una lista no dice por dónde empezar. */
export const MAXIMO_DE_IMPORTANTES = 3;
/** Si dos teléfonos eligieron cada uno las suyas, se quedan todas: quitar una lo decide alguien. */
const IMPORTANTES_DE_DOS = 2 * MAXIMO_DE_IMPORTANTES;
const APUNTES_DE_UNA_SEMANA = 200;
/** Nadie tiene tantas cosas a la vez en un día. */
const A_SABIENDAS = 60;

/** De 1, lunes, a 7, domingo. */
const esquemaDiaDeLaSemana = z.number().int().min(1).max(DIAS_DE_LA_SEMANA);

/** Lo que hay que apartar para preparar una predicación, y en ratos de cuánto. */
const esquemaPreparacion = z.object({
  minutos: z
    .number()
    .int()
    .min(15)
    .max(60 * 60),
  rato: z.number().int().min(15).max(480),
  /** Apartarlo en cuanto la predicación tenga día, sin preguntar. */
  sola: z.boolean(),
});
export type Preparacion = Readonly<z.infer<typeof esquemaPreparacion>>;

const PREPARACION: Preparacion = { minutos: 240, rato: 60, sola: false };
const JORNADA: Jornada = { desde: '08:00', hasta: '21:00' };

/** Con qué horas se cuenta, qué día se descansa y cuándo se prepara la semana. */
export const esquemaHorario = z.object({
  clase: z.literal('horario'),
  /** De lunes a domingo. `null` es que ese día no se cuenta con él. */
  jornadas: z
    .array(esquemaJornada.nullable().catch(JORNADA))
    .length(DIAS_DE_LA_SEMANA)
    .catch(() => Array.from({ length: DIAS_DE_LA_SEMANA }, () => JORNADA)),
  /** El día que descansa, o `null` si no ha dicho ninguno. Ahí no se propone nada. */
  descanso: esquemaDiaDeLaSemana.nullable().catch(null),
  /** Los minutos que se dejan entre una cosa y la siguiente. */
  respiro: z.number().int().min(0).max(120).catch(0),
  /** El día en que se prepara la semana. */
  semanaEl: esquemaDiaDeLaSemana.catch(DIAS_DE_LA_SEMANA),
  /** A qué hora se recuerda prepararla, o `null` si no se quiere. */
  avisoDeSemana: esquemaHora.nullable().catch(null),
  /** A qué hora se recuerda preparar el día siguiente, o `null` si no se quiere. */
  avisoDeManana: esquemaHora.nullable().catch(null),
  preparacion: esquemaPreparacion.catch(PREPARACION),
});
export type ContenidoHorario = Readonly<z.infer<typeof esquemaHorario>>;

/** El que vale mientras nadie diga otra cosa. */
export const HORARIO_SUPUESTO: ContenidoHorario = esquemaHorario.parse({ clase: 'horario' });

/** Una semana preparada. */
export const esquemaSemana = z.object({
  clase: z.literal('semana'),
  /** Su lunes. */
  lunes: esquemaDia,
  /** El día en que se dejó preparada, o `null` si se dijo que esta no o se deshizo. */
  preparadaEl: esquemaDia.nullable().catch(null),
  /** Los que se apuntaron al prepararla, para poder deshacerlo. */
  apuntes: z.array(z.string().max(64)).max(APUNTES_DE_UNA_SEMANA).catch([]),
});
export type ContenidoSemana = Readonly<z.infer<typeof esquemaSemana>>;

/** Lo que más importa de un día, y si ya se preparó la víspera. */
export const esquemaDiaPreparado = z.object({
  clase: z.literal('dia'),
  dia: esquemaDia,
  /** Las claves de sus renglones (`claveDe`), en el orden en que se eligieron. */
  importantes: z.array(z.string().max(200)).max(IMPORTANTES_DE_DOS).catch([]),
  /** Se preparó la víspera, o se dijo que esta vez no. */
  preparado: z.boolean().catch(false),
  /** Ese día se repasó lo que quedaba de antes, o se dijo que ahora no. */
  repasado: z.boolean().catch(false),
  /**
   * Lo que coincide y está bien así, por las claves de sus dos renglones. Quien organiza un
   * congreso está en dos sitios, y no hace falta decírselo cada vez que mira el día.
   */
  aSabiendas: z.array(z.string().max(400)).max(A_SABIENDAS).optional().catch(undefined),
});
export type ContenidoDiaPreparado = Readonly<z.infer<typeof esquemaDiaPreparado>>;

/** Para qué quiere que le ayude Inicio. Es la misma aplicación: cambia lo que se propone primero. */
export const EXPERIENCIAS = ['espiritual', 'discipulado', 'liderazgo'] as const;
export type Experiencia = (typeof EXPERIENCIAS)[number];

/** Lo que puede haber en «Tu camino de hoy», en el orden en que se recorre. */
export const PASOS_DEL_CAMINO = ['lee', 'ora', 'atiende', 'reflexiona'] as const;
export type PasoElegible = (typeof PASOS_DEL_CAMINO)[number];

/** Con cuánta calma se quiere ir. */
export const RITMOS = ['breve', 'normal', 'conCalma'] as const;
export type Ritmo = (typeof RITMOS)[number];

export const ACCESOS_A_LA_VISTA = 4;
/** Lo que se puede apuntar derecho desde Inicio. */
export const RAPIDOS_A_LA_VISTA = 4;

/** Cómo quiere que le acompañe Inicio. */
export const esquemaMiInicio = z.object({
  clase: z.literal('inicio'),
  /** `null` mientras no lo ha dicho: se propone una por lo que usa. */
  experiencia: z.enum(EXPERIENCIAS).nullable().catch(null),
  /** Lo que quiere en su camino. `null`: lo de su experiencia. */
  pasos: z
    .array(z.enum(PASOS_DEL_CAMINO))
    .min(1)
    .max(PASOS_DEL_CAMINO.length)
    .nullable()
    .catch(null),
  ritmo: z.enum(RITMOS).catch('normal'),
  /** Los módulos que tiene a mano (`Modulo`, en Inicio). `null`: los de su experiencia. */
  accesos: z.array(z.string().min(1).max(30)).max(ACCESOS_A_LA_VISTA).nullable().catch(null),
  /**
   * Lo que quiere poder apuntar de un toque (`Creable`, en Inicio). Puede ser nada. `null`: lo que
   * se le propone por lo que usa. Va aparte de los accesos: una versión que no lo conozca lo deja
   * como está, y lo que ya tuviera a mano no cambia.
   */
  rapidos: z.array(z.string().min(1).max(30)).max(RAPIDOS_A_LA_VISTA).nullable().catch(null),
});
export type ContenidoMiInicio = Readonly<z.infer<typeof esquemaMiInicio>>;

/** El que vale mientras nadie diga otra cosa. */
export const MI_INICIO_SUPUESTO: ContenidoMiInicio = esquemaMiInicio.parse({ clase: 'inicio' });

/** Una de 256 puntos pesa la cuarta parte. Más que esto no la ha hecho esta aplicación. */
const LETRAS_DE_UNA_FOTO = 120_000;

/** Un JPEG cuadrado y pequeño, en base64 y sin nada delante: lo que pinta `Monograma`. */
export const esquemaFoto = z
  .string()
  .max(LETRAS_DE_UNA_FOTO)
  .regex(/^[A-Za-z0-9+/]+={0,2}$/);

/**
 * La foto que se pone alguien, para verse al entrar.
 *
 * **Solo la ve esa persona.** `profiles.avatar_path` existe y no se usa: apuntaría a un archivo que
 * el servidor puede abrir, y una cara dice quién es alguien mejor que su nombre. Por eso va aquí
 * dentro, y no la reciben ni la iglesia, ni quien acompaña, ni aquellos a quienes se acompaña.
 */
export const esquemaRetrato = z.object({
  clase: z.literal('retrato'),
  /** `null`: no ha puesto ninguna, o la quitó. */
  foto: esquemaFoto.nullable().catch(null),
});
export type ContenidoRetrato = Readonly<z.infer<typeof esquemaRetrato>>;

export const SIN_RETRATO: ContenidoRetrato = esquemaRetrato.parse({ clase: 'retrato' });

export const esquemaOrganizacion = z.discriminatedUnion('clase', [
  esquemaHorario,
  esquemaSemana,
  esquemaDiaPreparado,
  esquemaMiInicio,
  esquemaRetrato,
]);
export type ContenidoOrganizacion = z.infer<typeof esquemaOrganizacion>;
export type Organizacion = Readonly<Guardado<ContenidoOrganizacion>>;

/** De qué es lo que se guarda, sin la clave: de aquí sale su identificador. */
export const nombreDe = (contenido: ContenidoOrganizacion): string => {
  switch (contenido.clase) {
    case 'horario':
      return 'horario';
    case 'semana':
      return `semana/${contenido.lunes}`;
    case 'dia':
      return `dia/${contenido.dia}`;
    case 'inicio':
      return 'inicio';
    case 'retrato':
      return 'retrato';
  }
};

/** El lunes de la semana de un día. Aquí las semanas acaban en domingo, en todos los idiomas. */
export const lunesDe = (dia: string): string => moverDia(dia, 1 - diaDeLaSemanaDe(dia));

/** Desde el viernes ya se piensa en la que viene. */
const YA_SE_PIENSA_EN_LA_QUE_VIENE = 5;

/**
 * El lunes de la semana que se prepara ese día: la que empieza, si está al caer.
 *
 * Quien la prepara un viernes, un sábado o un domingo piensa en la que viene; quien la prepara
 * un martes, en lo que queda de esta.
 */
export const semanaPorPreparar = (hoy: string): string =>
  moverDia(
    lunesDe(hoy),
    diaDeLaSemanaDe(hoy) >= YA_SE_PIENSA_EN_LA_QUE_VIENE ? DIAS_DE_LA_SEMANA : 0,
  );

/** Los días que quedan de esa semana, contando hoy. */
export const diasDeLaSemana = (lunes: string, hoy: string): readonly string[] =>
  Array.from({ length: DIAS_DE_LA_SEMANA }, (_, i) => moverDia(lunes, i)).filter(
    (dia) => dia >= hoy,
  );

/** Con qué horas se cuenta ese día. `null` si con ninguna. */
export const jornadaDe = (
  { jornadas, descanso }: Pick<ContenidoHorario, 'jornadas' | 'descanso'>,
  dia: string,
): Jornada | null => {
  const cual = diaDeLaSemanaDe(dia);
  return cual === descanso ? null : (jornadas[cual - 1] ?? null);
};
