// Perfil, preferencias y dispositivos.
//
// Es el único contenido del usuario que **no va cifrado**, y conviene decir
// por qué: el idioma, el tema, la zona horaria o si las notificaciones están
// activas no son vida espiritual. El servidor los necesita en claro para
// enviar un recordatorio a la hora correcta y en el idioma correcto, y
// cifrarlos obligaría a descifrar en el servidor, que es justo lo que el
// invariante 1 impide.
//
// La frontera es la del Documento 5: **si la persona lo escribió o lo grabó,
// se cifra.** Un interruptor de tema no lo escribió nadie.
//
// Lo que nunca entra aquí: PIN, claves, tokens ni nada derivado de ellos.
import {
  COLUMNA_DE_APAGADAS,
  deUnaLinea,
  enUnaLinea,
} from '@shared/services/notificaciones/apagadas';

import type { ClienteRest, RespuestaRest } from './rest';

export interface FilaPerfil {
  readonly id: string;
  readonly display_name: string | null;
  readonly language_code: string;
  readonly timezone: string;
  readonly country_code: string | null;
  readonly birth_year: number | null;
  readonly onboarding_completed: boolean;
}

export interface FilaAjustes {
  readonly user_id: string;
  readonly theme: string;
  readonly font_scale: number;
  readonly notifications_enabled: boolean;
  readonly analytics_enabled: boolean;
  readonly biometric_lock_enabled: boolean;
  readonly auto_lock_seconds: number;
  readonly cloud_backup_enabled: boolean;
  readonly wifi_only_downloads: boolean;
  readonly notification_detail: string;
  readonly quiet_from_minute: number;
  readonly quiet_to_minute: number;
  readonly max_spiritual_per_day: number;
  readonly max_summaries_per_day: number;
  readonly max_promotional_per_week: number;
  readonly promotional_consent: boolean;
  /** Los tipos de aviso apagados. En la base es una lista; aquí, una línea (`apagadas.ts`). */
  readonly muted_notification_categories: string;
}
/** Como viene de la base, que hasta la migración 0035 no conoce esa columna. */
type FilaDeLaBase = Omit<FilaAjustes, typeof COLUMNA_DE_APAGADAS> & {
  readonly [COLUMNA_DE_APAGADAS]?: readonly string[];
};

export interface FilaDispositivo {
  readonly id: string;
  readonly device_name: string | null;
  readonly platform: string;
  readonly status: string;
  readonly last_seen_at: string | null;
  readonly revoked_at: string | null;
}

export interface FilaEliminacion {
  readonly id: string;
  readonly requested_at: string;
  readonly scheduled_for: string;
  readonly status: string;
}

const COLUMNAS_PERFIL =
  'id,display_name,language_code,timezone,country_code,birth_year,onboarding_completed';
const COLUMNAS_AJUSTES =
  'user_id,theme,font_scale,notifications_enabled,analytics_enabled,' +
  'biometric_lock_enabled,auto_lock_seconds,cloud_backup_enabled,wifi_only_downloads,' +
  'notification_detail,quiet_from_minute,quiet_to_minute,' +
  'max_spiritual_per_day,max_summaries_per_day,max_promotional_per_week,promotional_consent';
const COLUMNAS_DISPOSITIVO = 'id,device_name,platform,status,last_seen_at,revoked_at';
const COLUMNAS_ELIMINACION = 'id,requested_at,scheduled_for,status';

/**
 * Lo que contesta PostgREST si no conoce una columna: el primero al pedirla, que lo dice
 * Postgres; el segundo al escribirla.
 */
const NO_CONOCE_LA_COLUMNA: readonly (string | null)[] = ['42703', 'PGRST204'];

/** Que allí sigan justo esos, en el orden que sea: ni falta ninguno ni hay otro. */
function siSiguen(apagadas: string): string {
  const lista = encodeURIComponent(`{${apagadas}}`);
  return `${COLUMNA_DE_APAGADAS}=cs.${lista}&${COLUMNA_DE_APAGADAS}=cd.${lista}`;
}

const comoAjustes = ({ [COLUMNA_DE_APAGADAS]: apagadas = [], ...fila }: FilaDeLaBase) => ({
  ...fila,
  [COLUMNA_DE_APAGADAS]: enUnaLinea(apagadas),
});

export function crearRepositorioPerfil(rest: ClienteRest) {
  async function exigir<T>(
    respuesta: { estado: number; filas: readonly T[]; codigo: string | null },
    contexto: string,
  ): Promise<readonly T[]> {
    if (respuesta.estado >= 400) throw rest.comoError(respuesta, contexto);
    return respuesta.filas;
  }

  async function leerPerfil(usuarioId: string): Promise<FilaPerfil | null> {
    const respuesta = await rest.peticion<FilaPerfil>({
      metodo: 'GET',
      ruta: `/profiles?id=eq.${usuarioId}&select=${COLUMNAS_PERFIL}`,
    });
    return (await exigir(respuesta, 'leer:profiles'))[0] ?? null;
  }

  /** Solo lo que cambia: enviar la fila entera pisaría lo de otro dispositivo. */
  async function guardarPerfil(
    usuarioId: string,
    cambios: Readonly<Record<string, string | number | boolean | null>>,
  ): Promise<FilaPerfil> {
    const respuesta = await rest.peticion<FilaPerfil>({
      metodo: 'POST',
      ruta: `/profiles?on_conflict=id&select=${COLUMNAS_PERFIL}`,
      cuerpo: { id: usuarioId, ...cambios },
      prefer: 'resolution=merge-duplicates,return=representation',
    });

    const fila = (await exigir(respuesta, 'guardar:profiles'))[0];
    if (fila === undefined) {
      throw rest.comoError(
        { estado: respuesta.estado, filas: [], codigo: 'SIN_FILA' },
        'guardar:profiles',
      );
    }
    return fila;
  }

  /**
   * Con los tipos apagados y, si la base todavía no tiene dónde guardarlos, sin ellos.
   *
   * PostgREST rechaza la petición entera, y con ella se quedarían sin sincronizar el tema o
   * el bloqueo. Lo apagado se lee entonces como nada, así que lo elegido aquí sigue
   * pendiente de enviar, y llega en la primera vuelta después de aplicar la migración.
   */
  async function conApagadasSiSePuede(
    pedir: (conApagadas: boolean) => Promise<RespuestaRest<FilaDeLaBase>>,
  ): Promise<RespuestaRest<FilaAjustes>> {
    const primera = await pedir(true);
    const respuesta = NO_CONOCE_LA_COLUMNA.includes(primera.codigo) ? await pedir(false) : primera;
    return { ...respuesta, filas: respuesta.filas.map(comoAjustes) };
  }

  const columnasDeAjustes = (conApagadas: boolean): string =>
    conApagadas ? `${COLUMNAS_AJUSTES},${COLUMNA_DE_APAGADAS}` : COLUMNAS_AJUSTES;

  async function leerAjustes(usuarioId: string): Promise<FilaAjustes | null> {
    const respuesta = await conApagadasSiSePuede((conApagadas) =>
      rest.peticion<FilaDeLaBase>({
        metodo: 'GET',
        ruta: `/user_settings?user_id=eq.${usuarioId}&select=${columnasDeAjustes(conApagadas)}`,
      }),
    );
    return (await exigir(respuesta, 'leer:user_settings'))[0] ?? null;
  }

  /**
   * Solo lo que cambia. Devuelve `null`, sin guardar nada, si cambian los tipos apagados y
   * allí ya no están los de `leida`, que es la fila tal como se leyó.
   *
   * Cada una de las demás columnas es un ajuste, y ahí vale el último. Esta lleva varios
   * interruptores y se manda entera: si otro teléfono apaga uno entre la lectura y el envío,
   * mandarla lo volvería a encender sin que nadie se enterara (invariante 5).
   */
  async function guardarAjustes(
    usuarioId: string,
    cambios: Readonly<Record<string, string | number | boolean | null>>,
    leida: FilaAjustes | null = null,
  ): Promise<FilaAjustes | null> {
    const { [COLUMNA_DE_APAGADAS]: apagadas, ...resto } = cambios;
    const respuesta = await conApagadasSiSePuede((conApagadas) => {
      const columnas = `select=${columnasDeAjustes(conApagadas)}`;
      const lista =
        conApagadas && typeof apagadas === 'string'
          ? { [COLUMNA_DE_APAGADAS]: deUnaLinea(apagadas) }
          : null;
      if (lista !== null && leida !== null) {
        return rest.peticion<FilaDeLaBase>({
          metodo: 'PATCH',
          ruta:
            `/user_settings?user_id=eq.${usuarioId}` +
            `&${siSiguen(leida[COLUMNA_DE_APAGADAS])}&${columnas}`,
          cuerpo: { ...resto, ...lista },
          prefer: 'return=representation',
        });
      }
      // Si no había fila, con la lista solo se crea: la que haya llegado antes no se pisa.
      const siYaHay = lista === null ? 'merge-duplicates' : 'ignore-duplicates';
      return rest.peticion<FilaDeLaBase>({
        metodo: 'POST',
        ruta: `/user_settings?on_conflict=user_id&${columnas}`,
        cuerpo: { user_id: usuarioId, ...resto, ...lista },
        prefer: `resolution=${siYaHay},return=representation`,
      });
    });

    const fila = (await exigir(respuesta, 'guardar:user_settings'))[0];
    if (fila === undefined && apagadas !== undefined) return null;
    if (fila === undefined) {
      throw rest.comoError(
        { estado: respuesta.estado, filas: [], codigo: 'SIN_FILA' },
        'guardar:user_settings',
      );
    }
    return fila;
  }

  async function listarDispositivos(usuarioId: string): Promise<readonly FilaDispositivo[]> {
    const respuesta = await rest.peticion<FilaDispositivo>({
      metodo: 'GET',
      ruta:
        `/devices?user_id=eq.${usuarioId}&select=${COLUMNAS_DISPOSITIVO}` +
        '&order=last_seen_at.desc.nullslast',
    });
    return exigir(respuesta, 'leer:devices');
  }

  /**
   * Revoca un dispositivo.
   *
   * No se borra la fila: se marca. El Documento 5 pide que un dispositivo
   * revocado **no pueda sincronizar**, y para eso el servidor tiene que
   * seguir sabiendo que existe y que está revocado. Borrarlo lo dejaría
   * indistinguible de uno nuevo, y volvería a darse de alta solo con abrir la
   * aplicación.
   */
  async function revocarDispositivo(parametros: {
    readonly usuarioId: string;
    readonly dispositivoId: string;
  }): Promise<FilaDispositivo | null> {
    const respuesta = await rest.peticion<FilaDispositivo>({
      metodo: 'PATCH',
      ruta:
        `/devices?id=eq.${parametros.dispositivoId}&user_id=eq.${parametros.usuarioId}` +
        `&select=${COLUMNAS_DISPOSITIVO}`,
      cuerpo: { status: 'revoked', revoked_at: new Date().toISOString() },
      prefer: 'return=representation',
    });
    return (await exigir(respuesta, 'revocar:devices'))[0] ?? null;
  }

  /**
   * Solicita la eliminación de la cuenta.
   *
   * Es una solicitud, no un borrado, y esa diferencia es deliberada. El
   * esquema exige `scheduled_for > requested_at`, así que el periodo de
   * gracia no depende de que nadie se acuerde de aplicarlo: borrar en el acto
   * lo que alguien construyó durante años, sin vuelta atrás y en un mal día,
   * no es respetar su decisión.
   *
   * Un índice único deja una sola solicitud pendiente por persona, así que
   * pulsar dos veces no adelanta nada ni crea dos calendarios distintos.
   */
  async function solicitarEliminacion(parametros: {
    readonly usuarioId: string;
    readonly diasDeGracia: number;
    readonly ahora?: () => Date;
  }): Promise<FilaEliminacion> {
    const ahora = (parametros.ahora ?? (() => new Date()))();
    const programada = new Date(ahora.getTime() + parametros.diasDeGracia * 86_400_000);

    const respuesta = await rest.peticion<FilaEliminacion>({
      metodo: 'POST',
      ruta: `/account_deletion_requests?select=${COLUMNAS_ELIMINACION}`,
      cuerpo: {
        user_id: parametros.usuarioId,
        requested_at: ahora.toISOString(),
        scheduled_for: programada.toISOString(),
      },
      prefer: 'return=representation',
    });

    const fila = (await exigir(respuesta, 'crear:account_deletion_requests'))[0];
    if (fila === undefined) {
      throw rest.comoError(
        { estado: respuesta.estado, filas: [], codigo: 'SIN_FILA' },
        'crear:account_deletion_requests',
      );
    }
    return fila;
  }

  /** Solicitud pendiente, si la hay. La pantalla necesita saberlo para avisar. */
  async function eliminacionPendiente(usuarioId: string): Promise<FilaEliminacion | null> {
    const respuesta = await rest.peticion<FilaEliminacion>({
      metodo: 'GET',
      ruta:
        `/account_deletion_requests?user_id=eq.${usuarioId}&status=eq.pendiente` +
        `&select=${COLUMNAS_ELIMINACION}`,
    });
    return (await exigir(respuesta, 'leer:account_deletion_requests'))[0] ?? null;
  }

  /**
   * Cancela la solicitud.
   *
   * Tiene que poder hacerse hasta el último momento y sin fricción: es el
   * único motivo por el que existe el periodo de gracia.
   */
  async function cancelarEliminacion(parametros: {
    readonly usuarioId: string;
    readonly solicitudId: string;
  }): Promise<FilaEliminacion | null> {
    const respuesta = await rest.peticion<FilaEliminacion>({
      metodo: 'PATCH',
      ruta:
        `/account_deletion_requests?id=eq.${parametros.solicitudId}` +
        `&user_id=eq.${parametros.usuarioId}&select=${COLUMNAS_ELIMINACION}`,
      cuerpo: { status: 'cancelada', cancelled_at: new Date().toISOString() },
      prefer: 'return=representation',
    });
    return (await exigir(respuesta, 'cancelar:account_deletion_requests'))[0] ?? null;
  }

  return {
    leerPerfil,
    guardarPerfil,
    leerAjustes,
    guardarAjustes,
    listarDispositivos,
    revocarDispositivo,
    solicitarEliminacion,
    eliminacionPendiente,
    cancelarEliminacion,
  };
}

export type RepositorioPerfil = ReturnType<typeof crearRepositorioPerfil>;
