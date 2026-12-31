// Lo que se comparte con otras personas: copias selladas, y con qué clave sellarlas.
//
// Todo llega ya cifrado para quien lo va a leer: aquí nunca se ve un texto. Y nada
// de esto pasa por el motor de sincronización, porque no son registros de la
// persona sino copias para otras, que dejan de existir al retirarlas.
import type { ClienteRest, RespuestaRest } from './rest';

/** Por dónde llega una copia. Coincide con `prayer_shares.shared_via`. */
export const VIAS = ['mentor', 'pastor', 'group', 'church'] as const;
export type Via = (typeof VIAS)[number];

export interface Camino {
  readonly via: Via;
  /** La iglesia, el grupo o el acompañamiento. Con `pastor`, su iglesia. */
  readonly id: string;
}

/** A cuántas personas se puede enviar de una vez. El servidor devuelve una más. */
export const MAXIMO_DE_DESTINATARIOS = 500;

/** Cuántas de las recibidas se traen. */
export const MAXIMO_DE_RECIBIDAS = 200;

/** Por qué se avisa. Coincide con `abuse_reports.reason`. */
export const MOTIVOS = ['harassment', 'hate', 'sexual', 'privacy', 'fraud', 'other'] as const;
/** De quien acompaña, además, que presiona o controla (migración 0047). */
export const MOTIVOS_DE_ACOMPANAMIENTO = ['control', ...MOTIVOS] as const;
export type Motivo = (typeof MOTIVOS)[number];
export type MotivoDeAcompanamiento = (typeof MOTIVOS_DE_ACOMPANAMIENTO)[number];

export interface FilaDestinatario {
  readonly user_id: string;
  /** Falta si esa persona no ha abierto la aplicación desde que existe esto. */
  readonly public_key: string | null;
}

export interface CopiaSellada {
  readonly destinatarioId: string;
  readonly cargaCifrada: string;
  /** La pública de un solo uso con la que se selló. Sin ella no se abre. */
  readonly efimeraPublica: string;
  readonly nonce: string;
}

export interface FilaCopiaPropia {
  readonly shared_via: string;
  readonly shared_via_id: string;
  readonly expires_at: string | null;
}

export interface FilaRecibida {
  readonly id: string;
  readonly prayer_id: string;
  readonly owner_user_id: string;
  readonly shared_via: string;
  readonly shared_via_id: string;
  readonly encrypted_shared_payload: string;
  readonly encrypted_content_key: string;
  readonly nonce: string;
  readonly created_at: string;
}

const COL_RECIBIDA =
  'id,prayer_id,owner_user_id,shared_via,shared_via_id,encrypted_shared_payload,' +
  'encrypted_content_key,nonce,created_at';

export function crearRepositorioComparticion(rest: ClienteRest) {
  const exigir = <T>(respuesta: RespuestaRest<T>, contexto: string): readonly T[] => {
    if (respuesta.estado >= 400) throw rest.comoError(respuesta, contexto);
    return respuesta.filas;
  };

  /**
   * Publica la clave con la que las demás personas le sellan cosas a esta.
   *
   * Es pública: sin la privada, que no sale del teléfono, no abre nada. Repetirlo
   * no cambia nada, porque la clave sale siempre de la misma maestra.
   */
  async function publicarClave(parametros: {
    readonly usuarioId: string;
    readonly publicaBase64: string;
  }): Promise<void> {
    exigir(
      await rest.peticion({
        metodo: 'POST',
        ruta: '/user_sharing_keys?on_conflict=user_id',
        cuerpo: {
          user_id: parametros.usuarioId,
          public_key: parametros.publicaBase64,
          algorithm: 'x25519',
        },
        prefer: 'resolution=merge-duplicates,return=minimal',
      }),
      'publicar:user_sharing_keys',
    );
  }

  /** A quién llegaría algo compartido por ese camino. */
  async function destinatarios({ via, id }: Camino): Promise<readonly FilaDestinatario[]> {
    return exigir(
      await rest.peticion<FilaDestinatario>({
        metodo: 'POST',
        ruta: '/rpc/destinatarios_de_comparticion',
        cuerpo: { p_via: via, p_via_id: id },
      }),
      'leer:destinatarios',
    );
  }

  /** ¿Está la petición en el servidor? Las copias cuelgan de ella. */
  async function estaEnLaNube(peticionId: string): Promise<boolean> {
    const filas = exigir(
      await rest.peticion<{ readonly id: string }>({
        metodo: 'GET',
        ruta: `/prayers?id=eq.${peticionId}&deleted_at=is.null&select=id`,
      }),
      'leer:prayers',
    );
    return filas.length > 0;
  }

  /** Todas en una petición: o llegan a todo el mundo o a nadie. */
  async function compartir(parametros: {
    readonly peticionId: string;
    readonly usuarioId: string;
    readonly camino: Camino;
    readonly copias: readonly CopiaSellada[];
    readonly caducaEn: string | null;
  }): Promise<void> {
    exigir(
      await rest.peticion({
        metodo: 'POST',
        ruta: '/prayer_shares',
        cuerpo: parametros.copias.map((copia) => ({
          prayer_id: parametros.peticionId,
          owner_user_id: parametros.usuarioId,
          recipient_user_id: copia.destinatarioId,
          shared_via: parametros.camino.via,
          shared_via_id: parametros.camino.id,
          encrypted_shared_payload: copia.cargaCifrada,
          encrypted_content_key: copia.efimeraPublica,
          nonce: copia.nonce,
          expires_at: parametros.caducaEn,
        })),
        prefer: 'return=minimal',
      }),
      'crear:prayer_shares',
    );
  }

  /** Las copias de una petición que no se han retirado. */
  async function copiasDe(parametros: {
    readonly peticionId: string;
    readonly usuarioId: string;
  }): Promise<readonly FilaCopiaPropia[]> {
    return exigir(
      await rest.peticion<FilaCopiaPropia>({
        metodo: 'GET',
        ruta:
          `/prayer_shares?prayer_id=eq.${parametros.peticionId}` +
          `&owner_user_id=eq.${parametros.usuarioId}&revoked_at=is.null` +
          '&select=shared_via,shared_via_id,expires_at&order=created_at.asc',
      }),
      'leer:prayer_shares',
    );
  }

  /** Retira de una vez las de todas las personas de un camino. El servidor las borra. */
  async function retirar(parametros: {
    readonly peticionId: string;
    readonly usuarioId: string;
    readonly camino: Camino;
  }): Promise<void> {
    exigir(
      await rest.peticion({
        metodo: 'PATCH',
        ruta:
          `/prayer_shares?prayer_id=eq.${parametros.peticionId}` +
          `&owner_user_id=eq.${parametros.usuarioId}` +
          `&shared_via=eq.${parametros.camino.via}&shared_via_id=eq.${parametros.camino.id}` +
          '&revoked_at=is.null',
        cuerpo: { revoked_at: new Date().toISOString() },
        prefer: 'return=minimal',
      }),
      'retirar:prayer_shares',
    );
  }

  /**
   * Lo que otras personas han compartido con esta.
   *
   * Las propias también se pueden leer, así que hay que decir que se quieren las
   * recibidas. Que sigan vigentes lo comprueba la política.
   */
  async function recibidas(usuarioId: string): Promise<readonly FilaRecibida[]> {
    return exigir(
      await rest.peticion<FilaRecibida>({
        metodo: 'GET',
        ruta:
          `/prayer_shares?recipient_user_id=eq.${usuarioId}&select=${COL_RECIBIDA}` +
          `&order=created_at.desc&limit=${MAXIMO_DE_RECIBIDAS}`,
      }),
      'leer:prayer_shares',
    );
  }

  const llamar = async (funcion: string, cuerpo: unknown): Promise<void> => {
    exigir(
      await rest.peticion({ metodo: 'POST', ruta: `/rpc/${funcion}`, cuerpo }),
      `llamar:${funcion}`,
    );
  };

  /** De quién no se quiere recibir nada. Lo último, primero. */
  async function sinRecibirDe(): Promise<readonly string[]> {
    const filas = exigir(
      await rest.peticion<{ readonly blocked_user_id: string }>({
        metodo: 'GET',
        ruta: '/user_blocks?select=blocked_user_id&order=created_at.desc',
      }),
      'leer:user_blocks',
    );
    return filas.map((fila) => fila.blocked_user_id);
  }

  return {
    publicarClave,
    destinatarios,
    estaEnLaNube,
    compartir,
    copiasDe,
    retirar,
    recibidas,
    sinRecibirDe,
    /** Deja de verse aquí. Quien la compartió no lo sabe. */
    quitarDeMiLista: (copias: readonly string[]) =>
      llamar('quitar_de_mi_lista', { p_copias: copias }),
    /** De quién, lo saca el servidor de la copia. Tampoco se le dice. */
    dejarDeRecibir: (copiaId: string) => llamar('dejar_de_recibir', { p_copia: copiaId }),
    volverARecibir: (personaId: string) => llamar('volver_a_recibir', { p_persona: personaId }),
    /** Sin el texto: solo cuál y por qué. */
    avisarDeAbuso: (aviso: {
      readonly copiaId: string;
      readonly motivo: Motivo;
      readonly dejarDeRecibir: boolean;
    }) =>
      llamar('avisar_de_abuso', {
        p_copia: aviso.copiaId,
        p_motivo: aviso.motivo,
        p_dejar_de_recibir: aviso.dejarDeRecibir,
      }),
  };
}

export type RepositorioComparticion = ReturnType<typeof crearRepositorioComparticion>;
