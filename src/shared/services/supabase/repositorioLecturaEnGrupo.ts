// Leer la Biblia en grupo: lo que tienen en común unas personas de la misma iglesia, o las que se
// han invitado con un código sin estar en ninguna.
//
// Qué se lee, desde cuándo y qué días es de todas ellas y va en claro, como un evento. Lo
// que alguien se lleva de una lectura llega aquí **ya sellado** para quien lo va a leer
// (`crypto/comparticion.ts`, `contextoDePensamiento`): este archivo nunca ve un texto. El plan de
// cada persona y por dónde va no pasan por aquí; están cifrados en su inscripción.
//
// No va por el motor de sincronización: no son registros de la persona. Se escribe siempre con
// funciones del servidor (migración 0038), que se pueden repetir sin que cambie nada. Hasta que
// esa migración está puesta, todo falla con `noDisponible`.
//
// Los planes guiados y el objetivo de cada semana llegaron después (0049). Sin ella se sigue
// leyendo en grupo como antes: las fichas no los traen (`objetivos: null`), y solo falla lo que es
// de ellos.
//
// Leer sin iglesia es de la 0050. Se piden aparte (`lecturasSinIglesia`): si eso contesta que no lo
// conoce, no se ofrece, y lo demás sigue igual.
import { z } from 'zod';

import { ErrorApp, esErrorApp } from '@shared/errores/erroresApp';
import { esDia } from '@shared/i18n/calendario';

import type { CopiaSellada, Motivo } from './repositorioComparticion';
import type { ClienteRest, RespuestaRest } from './rest';

// ── Lo que admite el servidor ────────────────────────────────────────────

/** Con quién. Coincide con `group_readings.audience`. */
export const ALCANCES_DE_LECTURA = ['group', 'church', 'invited'] as const;
export type AlcanceDeLectura = (typeof ALCANCES_DE_LECTURA)[number];

/**
 * Lo que se puede decir al marcarla. Coincide con `group_reading_marks.cheer`.
 *
 * Una lista cerrada, y no un campo: aquí no se escribe nada que haya que vigilar.
 */
export const ANIMOS = ['amen', 'did_me_good', 'thanks_for_reading', 'praying_for_group'] as const;
export type Animo = (typeof ANIMOS)[number];

/** En letras. El servidor solo ve el sobre y no puede contarlas: se mira antes de sellar. */
export const LARGO_DEL_PENSAMIENTO = 280;
export const LARGO_DEL_TITULO = 80;
export const LARGO_DEL_CODIGO = 8;
export const LARGO_DEL_OBJETIVO = 200;
/** Con el que se quiere que la vean a una donde no hay iglesia. */
export const LARGO_DEL_NOMBRE = 80;
/** En marcha a la vez, por persona. */
export const MAXIMO_DE_LECTURAS_ORGANIZADAS = 10;
export const MAXIMO_DE_PARTICIPANTES = 500;
/** Sin iglesia: es para gente que se conoce. */
export const MAXIMO_SIN_IGLESIA = 30;
export const MAXIMO_DE_DESCANSOS = 12;
/** Cuántas trae la lista. Primero, aquellas en las que se participa. */
export const MAXIMO_DE_FICHAS = 60;

// ── Lo que contesta ──────────────────────────────────────────────────────

/** Unos días en los que el grupo no lee, los dos incluidos. */
export interface DescansoDeLectura {
  readonly desde: string;
  readonly hasta: string;
}

/** Lo que quien organiza ha puesto para una semana, en vez de lo que trajera el plan. */
export interface ObjetivoDelGrupo {
  readonly id: string;
  /** Desde la 1. De lectura, y no de calendario (`lecturasPorSemana`). */
  readonly semana: number;
  readonly texto: string;
}

export interface FichaDeLectura {
  readonly id: string;
  /** `null` en las de quienes se han invitado sin estar en ninguna: siempre con un código. */
  readonly iglesiaId: string | null;
  /** Solo en las de un grupo. */
  readonly grupoId: string | null;
  readonly alcance: AlcanceDeLectura;
  /** `null` si ya no queda nadie. */
  readonly organizadorId: string | null;
  readonly titulo: string;
  /** `GEN 1-3|MAT 1`, como en un plan a medida. */
  readonly lecturas: readonly string[];
  /** `AAAA-MM-DD`. */
  readonly empieza: string;
  /** De 1, lunes, a 7, domingo. En orden. */
  readonly dias: readonly number[];
  /** En orden y sin pisarse. */
  readonly descansos: readonly DescansoDeLectura[];
  /** La cerró quien la organizaba, o se quedó sin nadie. No es que haya pasado el último día. */
  readonly cerrada: boolean;
  /** Cuándo se cerró. `null` si sigue en marcha. */
  readonly terminadaEn: string | null;
  readonly creadaEn: string;
  /** El de invitación. Solo lo sabe quien participa. */
  readonly codigo: string | null;
  readonly personas: number;
  readonly participo: boolean;
  /** Si las demás personas ven lo que voy leyendo. */
  readonly comparto: boolean;
  /** Porque la organizo, o porque lidero la iglesia. */
  readonly puedoRetirarla: boolean;
  /** Cuál de los planes que trae la aplicación se lee. `null` si es por capítulos. */
  readonly guia: number | null;
  /** En orden, y solo si se participa. `null` si el servidor todavía no sabe de objetivos. */
  readonly objetivos: readonly ObjetivoDelGrupo[] | null;
}

/** Una de las que no son de una iglesia. El nombre de quien la organiza no hay otro sitio donde verlo. */
export interface FichaSinIglesia {
  readonly ficha: FichaDeLectura;
  readonly organiza: string | null;
}

/** Lo que hay detrás de un código de invitación. */
export type LecturaPorCodigo =
  | { readonly clase: 'noExiste' }
  /** Es de una iglesia a la que no se pertenece. Con su código se puede pedir entrar. */
  | {
      readonly clase: 'otraIglesia';
      readonly iglesia: string;
      readonly codigoDeIglesia: string;
    }
  | {
      readonly clase: 'encontrada';
      /** `null` si no es de ninguna. */
      readonly iglesia: string | null;
      /** Cómo se llama quien la organiza. Solo se dice aquí cuando no es de una iglesia. */
      readonly organiza: string | null;
      readonly ficha: FichaDeLectura;
    };

export interface Participante {
  readonly usuarioId: string;
  readonly desde: string;
  /** El que ha elegido para esta, si no es de una iglesia. Allí es el que tenga en ella. */
  readonly nombre: string | null;
}

/** Alguien que ya la ha leído y ha querido decirlo. */
export interface MarcaDeLectura {
  readonly usuarioId: string;
  readonly numero: number;
  /** `AAAA-MM-DD`, el día de su teléfono. */
  readonly leida: string;
  readonly animo: Animo | null;
}

/** Lo que se apunta. Sin `animo` se queda el que hubiera; con `null`, se quita. */
export interface MarcaMia {
  readonly numero: number;
  readonly leida: string;
  readonly animo?: Animo | null;
}

export interface PensamientoSellado {
  readonly id: string;
  readonly autorId: string;
  readonly copia: Omit<CopiaSellada, 'destinatarioId'>;
  readonly enviadoEn: string;
}

export interface DestinatarioDeLectura {
  readonly usuarioId: string;
  /** `null` si no ha abierto la aplicación desde que existe esto: no le llegará, y se dice. */
  readonly publicaBase64: string | null;
}

export interface LecturaNueva {
  /** Lo pone el teléfono: repetir la petición con el mismo no crea otra. */
  readonly id: string;
  readonly donde:
    | { readonly alcance: 'group'; readonly grupoId: string }
    | { readonly alcance: 'church' | 'invited'; readonly iglesiaId: string }
    /** Sin iglesia. Hace falta decir cómo se quiere que la vean a una. */
    | { readonly alcance: 'invited'; readonly iglesiaId: null; readonly nombre: string };
  readonly titulo: string;
  readonly lecturas: readonly string[];
  readonly empieza: string;
  readonly dias: readonly number[];
  readonly comparto: boolean;
  /** El de un plan guiado. Las lecturas van igual: hay versiones que no lo conocerán. */
  readonly guia?: number | null;
}

// ── Por qué no ha podido ser ─────────────────────────────────────────────

const POR_CODIGO = {
  PT403: 'suspendido',
  '42501': 'noTeToca',
  PT404: 'noEsta',
  PT409: 'noCabe',
  PT410: 'cerrada',
  PT412: 'noComparto',
  PT425: 'aunNoLlega',
  PT429: 'demasiadas',
  // La función, o la tabla: el servidor todavía no tiene la migración 0038.
  PGRST202: 'noDisponible',
  PGRST205: 'noDisponible',
} as const;

/**
 *   · `suspendido`: esa persona tiene suspendido compartir.
 *   · `noTeToca`: lo decide quien organiza, o quien lidera la iglesia.
 *   · `noEsta`: se retiró, se ha salido, o el código no es ese.
 *   · `noCabe`: ya hay 500 personas al unirse (30 sin iglesia), o doce descansos al poner uno.
 *   · `cerrada`: terminó, y ya no se une nadie ni se mueve el calendario.
 *   · `noComparto`: se quiere apuntar lo leído sin compartir el avance.
 *   · `aunNoLlega`: se escribe sobre una a la que el grupo tardará en llegar (0044).
 *   · `demasiadas`: ya se organizan diez, o hoy se han probado muchos códigos o enviado mucho.
 *   · `noDisponible`: el servidor aún no sabe de lecturas en grupo.
 */
export type FalloDeLectura = (typeof POR_CODIGO)[keyof typeof POR_CODIGO];

/** Por qué dijo que no el servidor. `null` si es otra cosa: sin red, sin sesión, un fallo. */
export function falloDeLectura(causa: unknown): FalloDeLectura | null {
  if (!esErrorApp(causa)) return null;
  const codigo = causa.contexto.codigoPostgrest;
  return typeof codigo === 'string' && codigo in POR_CODIGO
    ? POR_CODIGO[codigo as keyof typeof POR_CODIGO]
    : null;
}

// ── Cómo se lee lo que contesta ──────────────────────────────────────────

const esquemaDia = z.string().refine(esDia);

const columnasDeFicha = {
  id: z.string(),
  church_id: z.string().nullable(),
  group_id: z.string().nullable(),
  audience: z.enum(ALCANCES_DE_LECTURA),
  organizer_user_id: z.string().nullable(),
  title: z.string(),
  readings: z.array(z.string()).min(1),
  starts_on: esquemaDia,
  weekdays: z.array(z.number().int().min(1).max(7)).min(1),
  pauses: z.array(z.object({ desde: esquemaDia, hasta: esquemaDia })),
  status: z.enum(['active', 'finished']),
  created_at: z.string(),
  finished_at: z.string().nullable(),
  join_code: z.string().nullable(),
  people: z.number(),
  participates: z.boolean(),
  shares_progress: z.boolean(),
  can_remove: z.boolean(),
  // Las de la 0049. Un servidor que no la tiene no las manda.
  guide_number: z.number().nullable().default(null),
  goals: z
    .array(z.object({ id: z.string(), week: z.number(), goal: z.string() }))
    .nullable()
    .default(null),
};

const comoFicha = (fila: z.infer<z.ZodObject<typeof columnasDeFicha>>): FichaDeLectura => ({
  id: fila.id,
  iglesiaId: fila.church_id,
  grupoId: fila.group_id,
  alcance: fila.audience,
  organizadorId: fila.organizer_user_id,
  titulo: fila.title,
  lecturas: fila.readings,
  empieza: fila.starts_on,
  dias: fila.weekdays,
  descansos: fila.pauses,
  cerrada: fila.status === 'finished',
  terminadaEn: fila.finished_at,
  creadaEn: fila.created_at,
  codigo: fila.join_code,
  personas: fila.people,
  participo: fila.participates,
  comparto: fila.shares_progress,
  puedoRetirarla: fila.can_remove,
  guia: fila.guide_number,
  objetivos:
    fila.goals?.map(({ id, week, goal }): ObjetivoDelGrupo => ({
      id,
      semana: week,
      texto: goal,
    })) ?? null,
});

const esquemaFicha = z.object(columnasDeFicha).transform(comoFicha);

/** Lo de la 0050. */
const deQuien = { organizer_name: z.string().nullable().default(null) };
const esquemaSinIglesia = z
  .object({ ...columnasDeFicha, ...deQuien })
  .transform((fila): FichaSinIglesia => ({
    ficha: comoFicha(fila),
    organiza: fila.organizer_name,
  }));

const esquemaPorCodigo = z.discriminatedUnion('belongs', [
  z
    .object({ belongs: z.literal(false), church_name: z.string(), church_slug: z.string() })
    .transform((fila): LecturaPorCodigo => ({
      clase: 'otraIglesia',
      iglesia: fila.church_name,
      codigoDeIglesia: fila.church_slug,
    })),
  z
    .object({
      belongs: z.literal(true),
      church_name: z.string().nullable(),
      ...columnasDeFicha,
      ...deQuien,
    })
    .transform((fila): LecturaPorCodigo => ({
      clase: 'encontrada',
      iglesia: fila.church_name,
      organiza: fila.organizer_name,
      ficha: comoFicha(fila),
    })),
]);

const esquemaParticipante = z
  .object({
    user_id: z.string(),
    joined_at: z.string(),
    display_name: z.string().nullable().default(null),
  })
  .transform((fila): Participante => ({
    usuarioId: fila.user_id,
    desde: fila.joined_at,
    nombre: fila.display_name,
  }));

const esquemaMarca = z
  .object({
    user_id: z.string(),
    reading_number: z.number(),
    read_on: esquemaDia,
    // Uno que esta versión no conoce no quita de la vista que la ha leído.
    cheer: z.enum(ANIMOS).nullable().catch(null),
  })
  .transform((fila): MarcaDeLectura => ({
    usuarioId: fila.user_id,
    numero: fila.reading_number,
    leida: fila.read_on,
    animo: fila.cheer,
  }));

const esquemaPensamiento = z
  .object({
    id: z.string(),
    author_user_id: z.string(),
    encrypted_shared_payload: z.string(),
    encrypted_content_key: z.string(),
    nonce: z.string(),
    created_at: z.string(),
  })
  .transform((fila): PensamientoSellado => ({
    id: fila.id,
    autorId: fila.author_user_id,
    copia: {
      cargaCifrada: fila.encrypted_shared_payload,
      efimeraPublica: fila.encrypted_content_key,
      nonce: fila.nonce,
    },
    enviadoEn: fila.created_at,
  }));

const esquemaDestinatario = z
  .object({ user_id: z.string(), public_key: z.string().nullable() })
  .transform((fila): DestinatarioDeLectura => ({
    usuarioId: fila.user_id,
    publicaBase64: fila.public_key,
  }));

const COL_MARCA = 'user_id,reading_number,read_on,cheer';
/** Más no contesta de una vez, y en un plan de toda la Biblia caben 1.189 marcas. */
const POR_PAGINA = 1000;

export function crearRepositorioLecturaEnGrupo(rest: ClienteRest) {
  /** Comprobado fila a fila. Lo que no se entiende es un fallo, y no una lista más corta. */
  function exigir<T>(
    respuesta: RespuestaRest<unknown>,
    operacion: string,
    esquema: z.ZodType<T>,
  ): readonly T[] {
    if (respuesta.estado >= 400) throw rest.comoError(respuesta, operacion);
    const leidas = z.array(esquema).safeParse(respuesta.filas);
    // Sin el error de zod: lleva dentro lo que no ha entendido.
    if (!leidas.success) {
      throw new ErrorApp({
        codigo: 'RESPUESTA_NO_ENTENDIDA',
        categoria: 'servidor',
        claveMensaje: 'errores.servidor',
        puedeReintentarse: false,
        contexto: { operacion },
      });
    }
    return leidas.data;
  }

  const preguntar = async <T>(
    funcion: string,
    cuerpo: unknown,
    esquema: z.ZodType<T>,
  ): Promise<readonly T[]> =>
    exigir(
      await rest.peticion({ metodo: 'POST', ruta: `/rpc/${funcion}`, cuerpo }),
      `llamar:${funcion}`,
      esquema,
    );

  const llamar = async (funcion: string, cuerpo: unknown): Promise<void> => {
    await preguntar(funcion, cuerpo, z.unknown());
  };

  /** En las que participo, y las que hay en marcha en mis grupos y mis iglesias. */
  const lecturas = (): Promise<readonly FichaDeLectura[]> =>
    preguntar('lecturas_en_grupo', {}, esquemaFicha);

  /** Las mías que no son de una iglesia. `noDisponible` si el servidor no admite leer sin ella. */
  const lecturasSinIglesia = (): Promise<readonly FichaSinIglesia[]> =>
    preguntar('lecturas_sin_iglesia', {}, esquemaSinIglesia);

  /** Da igual cómo se escriba: con minúsculas, espacios o guiones. */
  async function porCodigo(codigo: string): Promise<LecturaPorCodigo> {
    const filas = await preguntar('lectura_por_codigo', { p_codigo: codigo }, esquemaPorCodigo);
    return filas[0] ?? { clase: 'noExiste' };
  }

  /** Devuelve el código de invitación, si lo tiene. */
  async function crear(nueva: LecturaNueva): Promise<{ readonly codigo: string | null }> {
    const { donde } = nueva;
    const [creada] = await preguntar(
      'crear_lectura_en_grupo',
      {
        p_id: nueva.id,
        p_alcance: donde.alcance,
        p_iglesia: donde.alcance === 'group' ? null : donde.iglesiaId,
        p_grupo: donde.alcance === 'group' ? donde.grupoId : null,
        p_titulo: nueva.titulo,
        p_lecturas: nueva.lecturas,
        p_empieza: nueva.empieza,
        p_dias: nueva.dias,
        p_comparto: nueva.comparto,
        // Solo si lo es: con él, un servidor sin la 0049 no conoce la función, y una lectura por
        // capítulos no tiene por qué esperar a esa migración.
        ...(typeof nueva.guia === 'number' ? { p_guia: nueva.guia } : {}),
        // Lo mismo, con la 0050.
        ...('nombre' in donde ? { p_nombre: donde.nombre } : {}),
      },
      z.object({ join_code: z.string().nullable() }),
    );
    return { codigo: creada?.join_code ?? null };
  }

  /**
   * Quién participa. Solo lo sabe quien participa: a los demás les sale vacío.
   *
   * @param conNombre En las que no son de una iglesia. Pedirlo a un servidor sin la 0050 es un error.
   */
  async function participantes(
    lecturaId: string,
    conNombre = false,
  ): Promise<readonly Participante[]> {
    return exigir(
      await rest.peticion({
        metodo: 'GET',
        ruta:
          `/group_reading_members?reading_id=eq.${lecturaId}` +
          `&select=user_id,joined_at${conNombre ? ',display_name' : ''}` +
          '&order=joined_at.asc,user_id.asc',
      }),
      'leer:group_reading_members',
      esquemaParticipante,
    );
  }

  /** Quién ha leído esa y lo comparte. Nunca quién falta: no hay de dónde sacarlo. */
  async function quienHaLeido(parametros: {
    readonly lecturaId: string;
    readonly numero: number;
  }): Promise<readonly MarcaDeLectura[]> {
    return exigir(
      await rest.peticion({
        metodo: 'GET',
        ruta:
          `/group_reading_marks?reading_id=eq.${parametros.lecturaId}` +
          `&reading_number=eq.${parametros.numero}&select=${COL_MARCA}&order=read_on.asc,user_id.asc`,
      }),
      'leer:group_reading_marks',
      esquemaMarca,
    );
  }

  /** Todas las que tengo apuntadas allí, para subir las que falten. */
  async function misMarcas(parametros: {
    readonly lecturaId: string;
    readonly usuarioId: string;
  }): Promise<readonly MarcaDeLectura[]> {
    const todas: MarcaDeLectura[] = [];
    for (;;) {
      const pagina = exigir(
        await rest.peticion({
          metodo: 'GET',
          ruta:
            `/group_reading_marks?reading_id=eq.${parametros.lecturaId}` +
            `&user_id=eq.${parametros.usuarioId}&select=${COL_MARCA}` +
            `&order=reading_number.asc&limit=${POR_PAGINA}&offset=${todas.length}`,
        }),
        'leer:group_reading_marks',
        esquemaMarca,
      );
      todas.push(...pagina);
      if (pagina.length < POR_PAGINA) return todas;
    }
  }

  /** Quién ha dicho que cumplió el objetivo de esa semana. Tampoco hay de dónde sacar quién no. */
  const quienHaCumplido = async (parametros: {
    readonly lecturaId: string;
    readonly semana: number;
  }): Promise<readonly string[]> =>
    exigir(
      await rest.peticion({
        metodo: 'GET',
        ruta:
          `/group_reading_goal_marks?reading_id=eq.${parametros.lecturaId}` +
          `&week=eq.${parametros.semana}&select=user_id&order=user_id.asc`,
      }),
      'leer:group_reading_goal_marks',
      z.object({ user_id: z.string() }).transform((fila) => fila.user_id),
    );

  /** Las semanas que tengo apuntadas allí. */
  const misObjetivos = async (parametros: {
    readonly lecturaId: string;
    readonly usuarioId: string;
  }): Promise<readonly number[]> =>
    exigir(
      await rest.peticion({
        metodo: 'GET',
        ruta:
          `/group_reading_goal_marks?reading_id=eq.${parametros.lecturaId}` +
          `&user_id=eq.${parametros.usuarioId}&select=week&order=week.asc`,
      }),
      'leer:group_reading_goal_marks',
      z.object({ week: z.number() }).transform((fila) => fila.week),
    );

  /** Lo que se llevan de esa, también lo mío: cada cual tiene su copia. */
  async function pensamientos(parametros: {
    readonly lecturaId: string;
    readonly numero: number;
  }): Promise<readonly PensamientoSellado[]> {
    return exigir(
      await rest.peticion({
        metodo: 'GET',
        ruta:
          `/group_reading_thoughts?reading_id=eq.${parametros.lecturaId}` +
          `&reading_number=eq.${parametros.numero}` +
          '&select=id,author_user_id,encrypted_shared_payload,encrypted_content_key,nonce,created_at' +
          '&order=created_at.asc,id.asc',
      }),
      'leer:group_reading_thoughts',
      esquemaPensamiento,
    );
  }

  /** Para quién hay que sellar, quien escribe incluido. */
  const destinatarios = (lecturaId: string): Promise<readonly DestinatarioDeLectura[]> =>
    preguntar('destinatarios_de_lectura', { p_lectura: lecturaId }, esquemaDestinatario);

  /**
   * Una copia sellada por persona, todas a la vez. Volver a enviar cambia lo que decía.
   *
   * Devuelve a cuántas llega, contando la propia: quien se haya ido entretanto no la recibe.
   */
  async function enviarPensamiento(parametros: {
    readonly lecturaId: string;
    readonly numero: number;
    readonly copias: readonly CopiaSellada[];
  }): Promise<number> {
    const [enviado] = await preguntar(
      'enviar_pensamiento',
      {
        p_lectura: parametros.lecturaId,
        p_numero: parametros.numero,
        p_copias: parametros.copias.map((copia) => ({
          para: copia.destinatarioId,
          carga: copia.cargaCifrada,
          efimera: copia.efimeraPublica,
          nonce: copia.nonce,
        })),
      },
      z.object({ sent: z.number() }),
    );
    return enviado?.sent ?? 0;
  }

  return {
    lecturas,
    lecturasSinIglesia,
    porCodigo,
    crear,
    /** Con el código solo si es de invitación. Estando dentro, cambia si se comparte el avance. */
    unirse: (parametros: {
      readonly lecturaId: string;
      readonly codigo: string | null;
      readonly comparto: boolean;
      /** Donde no hay iglesia. Un servidor sin la 0050 no conoce la función con él. */
      readonly nombre?: string | undefined;
    }) =>
      llamar('unirse_a_lectura', {
        p_lectura: parametros.lecturaId,
        p_codigo: parametros.codigo,
        p_comparto: parametros.comparto,
        ...(parametros.nombre === undefined ? {} : { p_nombre: parametros.nombre }),
      }),
    /** Cómo quiero que me vean en una que no es de una iglesia. */
    ponermeNombre: (parametros: { readonly lecturaId: string; readonly nombre: string }) =>
      llamar('ponerme_nombre_en_lectura', {
        p_lectura: parametros.lecturaId,
        p_nombre: parametros.nombre,
      }),
    /** Solo quien organiza, y en las de invitación: el código cambia, y el de antes ya no vale. */
    sacar: (parametros: { readonly lecturaId: string; readonly personaId: string }) =>
      llamar('sacar_de_lectura', {
        p_lectura: parametros.lecturaId,
        p_persona: parametros.personaId,
      }),
    /** Allí se borra lo que se compartía. El plan de la persona no se toca. */
    salir: (lecturaId: string) => llamar('salir_de_lectura', { p_lectura: lecturaId }),
    participantes,

    /** Dejar de compartirlo borra del servidor lo que hubiera. */
    compartirAvance: (parametros: { readonly lecturaId: string; readonly comparto: boolean }) =>
      llamar('compartir_mi_avance', {
        p_lectura: parametros.lecturaId,
        p_comparto: parametros.comparto,
      }),
    quienHaLeido,
    misMarcas,
    /** Varias a la vez. Las que ya estaban se quedan con su fecha. */
    marcar: (parametros: { readonly lecturaId: string; readonly marcas: readonly MarcaMia[] }) =>
      llamar('marcar_lecturas', { p_lectura: parametros.lecturaId, p_marcas: parametros.marcas }),
    desmarcar: (parametros: { readonly lecturaId: string; readonly numero: number }) =>
      llamar('desmarcar_lectura', { p_lectura: parametros.lecturaId, p_numero: parametros.numero }),

    /** Solo quien organiza. Sin texto vuelve a valer el que trajera el plan, si traía. */
    ponerObjetivo: (parametros: {
      readonly lecturaId: string;
      readonly semana: number;
      readonly texto: string | null;
    }) =>
      llamar('poner_objetivo', {
        p_lectura: parametros.lecturaId,
        p_semana: parametros.semana,
        p_texto: parametros.texto,
      }),
    quienHaCumplido,
    misObjetivos,
    /** Como lo leído: solo compartiendo el avance, y repetirlo no cambia nada. */
    marcarObjetivos: (parametros: {
      readonly lecturaId: string;
      readonly semanas: readonly number[];
    }) =>
      llamar('marcar_objetivos', {
        p_lectura: parametros.lecturaId,
        p_semanas: parametros.semanas,
      }),
    desmarcarObjetivo: (parametros: { readonly lecturaId: string; readonly semana: number }) =>
      llamar('desmarcar_objetivo', {
        p_lectura: parametros.lecturaId,
        p_semana: parametros.semana,
      }),
    avisarDeObjetivo: (aviso: { readonly objetivoId: string; readonly motivo: Motivo }) =>
      llamar('avisar_de_objetivo', { p_objetivo: aviso.objetivoId, p_motivo: aviso.motivo }),

    /** Los que pisan a otro se juntan con él. */
    ponerDescanso: (parametros: DescansoDeLectura & { readonly lecturaId: string }) =>
      llamar('poner_descanso', {
        p_lectura: parametros.lecturaId,
        p_desde: parametros.desde,
        p_hasta: parametros.hasta,
      }),
    quitarDescanso: (parametros: { readonly lecturaId: string; readonly desde: string }) =>
      llamar('quitar_descanso', { p_lectura: parametros.lecturaId, p_desde: parametros.desde }),
    renombrar: (parametros: { readonly lecturaId: string; readonly titulo: string }) =>
      llamar('renombrar_lectura', { p_lectura: parametros.lecturaId, p_titulo: parametros.titulo }),
    /** Queda para quien participaba, y ya no se une nadie. */
    terminar: (lecturaId: string) => llamar('terminar_lectura', { p_lectura: lecturaId }),
    /** Desaparece para todos. */
    retirar: (lecturaId: string) => llamar('retirar_lectura', { p_lectura: lecturaId }),

    pensamientos,
    destinatarios,
    enviarPensamiento,
    /** El mío, para todos. */
    retirarPensamiento: (parametros: { readonly lecturaId: string; readonly numero: number }) =>
      llamar('retirar_pensamiento', {
        p_lectura: parametros.lecturaId,
        p_numero: parametros.numero,
      }),
    /** El de otra persona, solo para mí. No lo sabe. */
    quitarPensamientoDeMiLista: (pensamientoId: string) =>
      llamar('quitar_pensamiento_de_mi_lista', { p_pensamiento: pensamientoId }),
    /** Ni sus pensamientos, ni sus marcas, ni sus oraciones. Tampoco lo sabe. */
    dejarDeRecibirDe: (parametros: { readonly lecturaId: string; readonly personaId: string }) =>
      llamar('dejar_de_recibir_de_lectura', {
        p_lectura: parametros.lecturaId,
        p_persona: parametros.personaId,
      }),
    /** Sin el texto. De quién es lo pone el servidor. */
    avisar: (aviso: {
      readonly lecturaId: string;
      /** `null` para avisar del título de la lectura. */
      readonly pensamientoId: string | null;
      readonly motivo: Motivo;
      readonly dejarDeRecibir: boolean;
    }) =>
      llamar('avisar_de_lectura', {
        p_lectura: aviso.lecturaId,
        p_motivo: aviso.motivo,
        p_dejar_de_recibir: aviso.dejarDeRecibir,
        p_pensamiento: aviso.pensamientoId,
      }),
  };
}

export type RepositorioLecturaEnGrupo = ReturnType<typeof crearRepositorioLecturaEnGrupo>;
