// Leer la Biblia en grupo: lo que tienen en común unas personas de la misma iglesia.
//
// Qué se lee, desde cuándo y qué días es vida de la iglesia y va en claro, como un evento. Lo
// que alguien se lleva de una lectura llega aquí **ya sellado** para quien lo va a leer
// (`crypto/comparticion.ts`, `contextoDePensamiento`): este archivo nunca ve un texto. El plan de
// cada persona y por dónde va no pasan por aquí; están cifrados en su inscripción.
//
// No va por el motor de sincronización: no son registros de la persona. Se escribe siempre con
// funciones del servidor (migración 0038), que se pueden repetir sin que cambie nada. Hasta que
// esa migración está puesta, todo falla con `noDisponible`.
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
/** En marcha a la vez, por persona. */
export const MAXIMO_DE_LECTURAS_ORGANIZADAS = 10;
export const MAXIMO_DE_PARTICIPANTES = 500;
export const MAXIMO_DE_DESCANSOS = 12;
/** Cuántas trae la lista. Primero, aquellas en las que se participa. */
export const MAXIMO_DE_FICHAS = 60;

// ── Lo que contesta ──────────────────────────────────────────────────────

/** Unos días en los que el grupo no lee, los dos incluidos. */
export interface DescansoDeLectura {
  readonly desde: string;
  readonly hasta: string;
}

export interface FichaDeLectura {
  readonly id: string;
  readonly iglesiaId: string;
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
  | { readonly clase: 'encontrada'; readonly iglesia: string; readonly ficha: FichaDeLectura };

export interface Participante {
  readonly usuarioId: string;
  readonly desde: string;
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
    | { readonly alcance: 'church' | 'invited'; readonly iglesiaId: string };
  readonly titulo: string;
  readonly lecturas: readonly string[];
  readonly empieza: string;
  readonly dias: readonly number[];
  readonly comparto: boolean;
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
 *   · `noCabe`: ya hay 500 personas al unirse, o doce descansos al poner uno.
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
  church_id: z.string(),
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
});

const esquemaFicha = z.object(columnasDeFicha).transform(comoFicha);

const deQueIglesia = { church_name: z.string(), church_slug: z.string() };
const esquemaPorCodigo = z.discriminatedUnion('belongs', [
  z.object({ belongs: z.literal(false), ...deQueIglesia }).transform((fila): LecturaPorCodigo => ({
    clase: 'otraIglesia',
    iglesia: fila.church_name,
    codigoDeIglesia: fila.church_slug,
  })),
  z
    .object({ belongs: z.literal(true), ...deQueIglesia, ...columnasDeFicha })
    .transform((fila): LecturaPorCodigo => ({
      clase: 'encontrada',
      iglesia: fila.church_name,
      ficha: comoFicha(fila),
    })),
]);

const esquemaParticipante = z
  .object({ user_id: z.string(), joined_at: z.string() })
  .transform((fila): Participante => ({ usuarioId: fila.user_id, desde: fila.joined_at }));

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
      },
      z.object({ join_code: z.string().nullable() }),
    );
    return { codigo: creada?.join_code ?? null };
  }

  /** Quién participa. Solo lo sabe quien participa: a los demás les sale vacío. */
  async function participantes(lecturaId: string): Promise<readonly Participante[]> {
    return exigir(
      await rest.peticion({
        metodo: 'GET',
        ruta:
          `/group_reading_members?reading_id=eq.${lecturaId}` +
          '&select=user_id,joined_at&order=joined_at.asc,user_id.asc',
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
    porCodigo,
    crear,
    /** Con el código solo si es de invitación. Estando dentro, cambia si se comparte el avance. */
    unirse: (parametros: {
      readonly lecturaId: string;
      readonly codigo: string | null;
      readonly comparto: boolean;
    }) =>
      llamar('unirse_a_lectura', {
        p_lectura: parametros.lecturaId,
        p_codigo: parametros.codigo,
        p_comparto: parametros.comparto,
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
