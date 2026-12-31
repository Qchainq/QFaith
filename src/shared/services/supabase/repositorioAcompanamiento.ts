// Lo que hay en el servidor de un acompañamiento entre dos personas: las invitaciones y las dos
// hojas, que llegan aquí **ya selladas** (`crypto/comparticion.ts`, `contextoDeHoja`). Este
// archivo nunca ve un texto.
//
// No va por el motor de sincronización: no son registros de la persona, sino copias para otra,
// que dejan de existir al terminar. Todo se hace con funciones del servidor (migración 0047) que
// se pueden repetir sin que cambie nada. Hasta que está puesta, todo falla con `noDisponible`.
import { z } from 'zod';

import { ErrorApp, esErrorApp } from '@shared/errores/erroresApp';

import type { MotivoDeAcompanamiento } from './repositorioComparticion';
import type { ClienteRest, RespuestaRest } from './rest';

/** El servidor no puede contar lo que hay dentro del sobre: se mira antes de sellar. */
export const TOPE_DE_UNA_HOJA = 200_000;

/** Los que devuelve `mis_acompanamientos` como mucho (migración 0047). */
export const MAXIMO_DE_ACOMPANAMIENTOS = 500;

const POR_CODIGO = {
  PT403: 'suspendido',
  PT404: 'noEsta',
  PT409: 'codigoCogido',
  PT410: 'terminado',
  PT429: 'demasiadas',
  // La función, o la tabla: el servidor todavía no tiene la migración 0047.
  PGRST202: 'noDisponible',
  PGRST205: 'noDisponible',
} as const;

/**
 *   · `suspendido`: esa persona tiene suspendido compartir.
 *   · `noEsta`: no es suyo, o ya no está.
 *   · `codigoCogido`: ese código lo tiene otra invitación. Se hace otro.
 *   · `terminado`: el acompañamiento ya no está en marcha.
 *   · `demasiadas`: ya hay veinte invitaciones abiertas, o hoy se han probado muchos códigos.
 *   · `noDisponible`: el servidor aún no sabe de esto.
 */
export type FalloDeAcompanamiento = (typeof POR_CODIGO)[keyof typeof POR_CODIGO];

/** Por qué dijo que no el servidor. `null` si es otra cosa: sin red, sin sesión, un fallo. */
export function falloDeAcompanamiento(causa: unknown): FalloDeAcompanamiento | null {
  if (!esErrorApp(causa)) return null;
  const codigo = causa.contexto.codigoPostgrest;
  return typeof codigo === 'string' && codigo in POR_CODIGO
    ? POR_CODIGO[codigo as keyof typeof POR_CODIGO]
    : null;
}

export interface HojaSellada {
  readonly cargaCifrada: string;
  readonly efimeraPublica: string;
  readonly nonce: string;
}

export interface AcompanamientoEnElServidor {
  readonly id: string;
  readonly soyMentor: boolean;
  readonly otraPersonaId: string;
  readonly iglesiaId: string | null;
  /** Solo se le dice a quien la hizo. */
  readonly invitacionId: string | null;
  readonly desde: string | null;
  /** `null` si la otra persona no ha abierto la aplicación desde que existe esto. */
  readonly publicaBase64: string | null;
  readonly hoja: HojaSellada | null;
  /** El de la hoja propia que hay puesta. `null` si no hay ninguna. */
  readonly miResumen: string | null;
}

export interface QuienInvita {
  readonly nombre: string;
  readonly vence: string;
  /** Es la propia: nadie se acompaña a sí mismo. */
  readonly esMia: boolean;
}

const esquemaFila = z
  .object({
    id: z.string(),
    soy_mentor: z.boolean(),
    otra_persona: z.string(),
    church_id: z.string().nullable(),
    invite_id: z.string().nullable(),
    started_at: z.string().nullable(),
    clave_publica: z.string().nullable(),
    hoja: z.string().nullable(),
    hoja_efimera: z.string().nullable(),
    hoja_nonce: z.string().nullable(),
    mi_resumen: z.string().nullable(),
  })
  .transform((fila): AcompanamientoEnElServidor => ({
    id: fila.id,
    soyMentor: fila.soy_mentor,
    otraPersonaId: fila.otra_persona,
    iglesiaId: fila.church_id,
    invitacionId: fila.invite_id,
    desde: fila.started_at,
    publicaBase64: fila.clave_publica,
    hoja:
      fila.hoja === null || fila.hoja_efimera === null || fila.hoja_nonce === null
        ? null
        : { cargaCifrada: fila.hoja, efimeraPublica: fila.hoja_efimera, nonce: fila.hoja_nonce },
    miResumen: fila.mi_resumen,
  }));

const esquemaQuienInvita = z
  .object({ mentor_name: z.string().nullable(), expires_at: z.string(), es_mia: z.boolean() })
  .transform((fila): QuienInvita => ({
    nombre: fila.mentor_name ?? '',
    vence: fila.expires_at,
    esMia: fila.es_mia,
  }));

export function crearRepositorioAcompanamiento(rest: ClienteRest) {
  async function llamar(
    funcion: string,
    cuerpo: Readonly<Record<string, unknown>>,
  ): Promise<RespuestaRest<unknown>> {
    const respuesta = await rest.peticion<unknown>({
      metodo: 'POST',
      ruta: `/rpc/${funcion}`,
      cuerpo,
    });
    if (respuesta.estado >= 400) throw rest.comoError(respuesta, funcion);
    return respuesta;
  }

  /** Sin lo que contestó: podría llevar un nombre (invariante 2). */
  const noSeEntiende = (operacion: string): ErrorApp =>
    new ErrorApp({
      codigo: 'RESPUESTA_NO_ENTENDIDA',
      categoria: 'servidor',
      claveMensaje: 'errores.servidor',
      puedeReintentarse: true,
      contexto: { operacion },
    });

  /** Comprobado fila a fila. Lo que no se entiende es un fallo, y no una lista más corta. */
  async function preguntar<T>(
    funcion: string,
    cuerpo: Readonly<Record<string, unknown>>,
    esquema: z.ZodType<T>,
  ): Promise<readonly T[]> {
    const { filas, noEsLista } = await llamar(funcion, cuerpo);
    const leidas = z.array(esquema).safeParse(filas);
    // De una lista vacía se deduce que todo terminó: tiene que serlo de verdad.
    if (leidas.success && noEsLista !== true) return leidas.data;
    throw noSeEntiende(funcion);
  }

  return {
    /**
     * Los que están en marcha, por los dos lados. Los que ya no salen, terminaron, salvo que
     * lleguen `MAXIMO_DE_ACOMPANAMIENTOS`: entonces puede haber más.
     */
    mios: (): Promise<readonly AcompanamientoEnElServidor[]> =>
      preguntar('mis_acompanamientos', {}, esquemaFila),

    /** Deja puesta una invitación y dice hasta cuándo vale. */
    async invitar(invitacion: {
      /** Lo pone el teléfono: repetir la petición con el mismo no crea otra. */
      readonly id: string;
      readonly codigo: string;
      readonly nombre: string;
    }): Promise<string> {
      const [puesta] = await preguntar(
        'invitar_a_acompanar',
        { p_id: invitacion.id, p_codigo: invitacion.codigo, p_nombre: invitacion.nombre },
        z.object({ expires_at: z.string() }),
      );
      // Sin saber hasta cuándo vale, no se sabe si está puesta. Repetirlo no pone otra.
      if (puesta === undefined) throw noSeEntiende('invitar_a_acompanar');
      return puesta.expires_at;
    },
    retirarInvitacion: async (id: string): Promise<void> => {
      await llamar('retirar_invitacion', { p_id: id });
    },
    /** `null` si ese código no vale, sea por lo que sea. */
    async quienInvita(codigo: string): Promise<QuienInvita | null> {
      const [una] = await preguntar(
        'invitacion_por_codigo',
        { p_codigo: codigo },
        esquemaQuienInvita,
      );
      return una ?? null;
    },
    /** El acompañamiento que queda en marcha, o `null` si el código ya no vale. */
    async aceptar(codigo: string): Promise<string | null> {
      const [aceptado] = await preguntar(
        'aceptar_acompanamiento',
        { p_codigo: codigo },
        z.object({ id: z.string() }),
      );
      return aceptado?.id ?? null;
    },

    /** Sustituye a la que hubiera. */
    publicarHoja: async (
      acompanamientoId: string,
      hoja: HojaSellada & { readonly resumen: string },
    ): Promise<void> => {
      await llamar('publicar_hoja', {
        p_acompanamiento: acompanamientoId,
        p_sobre: hoja.cargaCifrada,
        p_efimera: hoja.efimeraPublica,
        p_nonce: hoja.nonce,
        p_resumen: hoja.resumen,
      });
    },
    retirarHoja: async (acompanamientoId: string): Promise<void> => {
      await llamar('retirar_hoja', { p_acompanamiento: acompanamientoId });
    },

    /** Sin ningún texto. De quién es lo pone el servidor. */
    avisar: async (aviso: {
      readonly acompanamientoId: string;
      readonly motivo: MotivoDeAcompanamiento;
      readonly dejarDeRecibir: boolean;
    }): Promise<void> => {
      await llamar('avisar_de_acompanamiento', {
        p_acompanamiento: aviso.acompanamientoId,
        p_motivo: aviso.motivo,
        p_dejar_de_recibir: aviso.dejarDeRecibir,
      });
    },
    /** Termina lo que haya entre los dos, y ninguno vuelve a llegar al otro. */
    dejarDeRecibir: async (acompanamientoId: string): Promise<void> => {
      await llamar('dejar_de_recibir_de_acompanamiento', { p_acompanamiento: acompanamientoId });
    },
  };
}

export type RepositorioAcompanamiento = ReturnType<typeof crearRepositorioAcompanamiento>;
