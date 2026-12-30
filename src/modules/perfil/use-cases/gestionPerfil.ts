// Casos de uso de Perfil y Configuración.
//
// Aquí viven tres reglas de seguridad que no pueden quedarse en la pantalla,
// porque una pantalla se reescribe y una regla no:
//
//   1. **No se puede encender el bloqueo en un teléfono sin nada con lo que
//      identificarse.** Ahí el desbloqueo se da por bueno para no dejar a nadie
//      fuera de sus propios datos para siempre. Eso está bien como último
//      recurso, pero convierte el ajuste en un adorno: quedaría encendido sin
//      proteger nada. Se comprueba antes de guardarlo. Con el código del
//      teléfono basta: es lo que se pide si no hay rostro ni huella.
//
//   2. **Revocar el dispositivo actual no es revocar: es cerrar sesión.** Si
//      se permitiera desde la lista, la persona se quedaría mirando una
//      aplicación que ya no puede sincronizar sin entender por qué.
//
//   3. **Eliminar la cuenta pasa siempre por el periodo de gracia.** No hay
//      camino que borre en el acto.
//
// El perfil y los ajustes se guardan primero en el teléfono; los dispositivos
// y la eliminación solo existen en el servidor y sin red no se pueden tocar.
import { ErrorApp } from '@shared/errores/erroresApp';
import { claveDeValidacion } from '@shared/errores/validacion';
import { recordarEliminacion } from '@shared/services/auth/eliminacionesPedidas';
import { conAvisos, deUnaLinea } from '@shared/services/notificaciones/apagadas';
// La política de notificaciones es la dueña de estos topes: repetirlos aquí
// como números sueltos crearía dos verdades que se separarían.
import { limitesValidos, type CategoriaApagable } from '@shared/services/notificaciones/politica';
import { MINUTOS_POR_DIA } from '@shared/services/notificaciones/programacion';
import { sePuedePedirIdentificarse } from '@shared/services/keys/almacenSeguro';
import type {
  FilaAjustes,
  FilaDispositivo,
  FilaEliminacion,
  FilaPerfil,
  RepositorioPerfil,
} from '@shared/services/supabase/repositorioPerfil';
import { segundosValidos } from '@shared/services/seguridad/bloqueoAutomatico';

import type { Columnas } from '../models/cambiosSinEnviar';
import {
  DIAS_DE_GRACIA,
  esquemaPerfil,
  IDIOMAS,
  LETRAS_AL_LEER,
  TEMAS,
  type Ajustes,
  type BorradorPerfil,
  type Dispositivo,
  type EstadoDispositivo,
  type Idioma,
  type Perfil,
  esCategoriaApagable,
  esDetalleNotificacion,
  type DetalleNotificacion,
  type SolicitudEliminacion,
  type Tema,
} from '../models/perfil';
import { AJUSTES_DE_PARTIDA, type RepositorioCuenta } from '../repositories/repositorioCuenta';

function errorValidacion(claveMensaje: string): ErrorApp {
  return new ErrorApp({
    codigo: 'PERFIL_INVALIDO',
    categoria: 'validacion',
    claveMensaje,
    puedeReintentarse: false,
  });
}

/** Un minuto del día, o el de partida si llega uno imposible. */
const minutoValido = (valor: number, porDefecto: number): number =>
  Number.isFinite(valor) && valor >= 0 && valor < MINUTOS_POR_DIA ? Math.trunc(valor) : porDefecto;

/** La más parecida de las que se ofrecen: una que no esté no se podría volver a elegir. */
const letraValida = (valor: number): number =>
  LETRAS_AL_LEER.reduce<number>(
    (mejor, una) => (Math.abs(una - valor) < Math.abs(mejor - valor) ? una : mejor),
    1,
  );

const esIdioma = (valor: string): valor is Idioma => (IDIOMAS as readonly string[]).includes(valor);
const esTema = (valor: string): valor is Tema => (TEMAS as readonly string[]).includes(valor);

const ESTADOS: readonly EstadoDispositivo[] = ['active', 'revoked', 'lost', 'inactive'];
const esEstado = (valor: string): valor is EstadoDispositivo =>
  (ESTADOS as readonly string[]).includes(valor);

export function aPerfil(fila: FilaPerfil): Perfil {
  return {
    id: fila.id,
    nombre: fila.display_name,
    idioma: esIdioma(fila.language_code) ? fila.language_code : 'es',
    pais: fila.country_code,
    anoNacimiento: fila.birth_year,
    onboardingCompletado: fila.onboarding_completed,
  };
}

export function aAjustes(fila: FilaAjustes): Ajustes {
  return {
    tema: esTema(fila.theme) ? fila.theme : 'system',
    letraAlLeer: letraValida(Number(fila.font_scale)),
    notificaciones: fila.notifications_enabled,
    analitica: fila.analytics_enabled,
    bloqueoBiometrico: fila.biometric_lock_enabled,
    segundosBloqueo: segundosValidos(fila.auto_lock_seconds),
    respaldoEnNube: fila.cloud_backup_enabled,
    // La columna habla de descargas, que es como nació; vale para las dos
    // direcciones (Documento 13: «sincronización solo por Wi-Fi»).
    soloConWifi: fila.wifi_only_downloads,
    detalleNotificacion: esDetalleNotificacion(fila.notification_detail)
      ? fila.notification_detail
      : 'generico',
    silencioDesde: minutoValido(fila.quiet_from_minute, AJUSTES_DE_PARTIDA.quiet_from_minute),
    silencioHasta: minutoValido(fila.quiet_to_minute, AJUSTES_DE_PARTIDA.quiet_to_minute),
    // Los techos se recortan al leerlos, no solo al escribirlos: una fila
    // manipulada en el servidor no puede conceder más avisos de los que el
    // Documento 13 permite.
    ...limitesLeidos(fila),
    aceptaPromocionales: fila.promotional_consent,
    avisosApagados: deUnaLinea(fila.muted_notification_categories).filter(esCategoriaApagable),
  };
}

/** Los tres techos, recortados a lo que el documento permite. Ver arriba. */
function limitesLeidos(fila: FilaAjustes) {
  const validos = limitesValidos({
    espiritualesAlDia: fila.max_spiritual_per_day,
    resumenesAlDia: fila.max_summaries_per_day,
    promocionalesALaSemana: fila.max_promotional_per_week,
  });
  return {
    maxEspiritualesAlDia: validos.espiritualesAlDia,
    maxResumenesAlDia: validos.resumenesAlDia,
    maxPromocionalesALaSemana: validos.promocionalesALaSemana,
  };
}

export function aDispositivo(
  fila: FilaDispositivo,
  dispositivoActualId: string | null,
): Dispositivo {
  return {
    id: fila.id,
    nombre: fila.device_name,
    plataforma: fila.platform,
    estado: esEstado(fila.status) ? fila.status : 'inactive',
    vistoEn: fila.last_seen_at,
    revocadoEn: fila.revoked_at,
    esEste: fila.id === dispositivoActualId,
  };
}

export function aSolicitud(fila: FilaEliminacion): SolicitudEliminacion {
  return {
    id: fila.id,
    solicitadaEn: fila.requested_at,
    programadaPara: fila.scheduled_for,
  };
}

/** Los ajustes de quien no ha elegido nada. */
export const AJUSTES_POR_DEFECTO: Ajustes = aAjustes({ user_id: '', ...AJUSTES_DE_PARTIDA });

const aColumnas = (perfil: BorradorPerfil) => ({
  display_name: perfil.nombre,
  language_code: perfil.idioma,
  country_code: perfil.pais,
  birth_year: perfil.anoNacimiento,
});

/**
 * Guarda lo que la persona cambió en el formulario, y nada más.
 *
 * `visto` es el perfil con el que se abrió. Sin él, un campo que no tocó
 * pero que mientras tanto cambió en otro dispositivo parecería cambiado aquí,
 * y volvería atrás sin que nadie lo pidiera.
 */
export async function guardarPerfil(
  repositorio: RepositorioCuenta,
  usuarioId: string,
  borrador: BorradorPerfil,
  visto: Perfil,
): Promise<void> {
  const validado = esquemaPerfil.safeParse({
    ...borrador,
    nombre: borrador.nombre === null ? null : borrador.nombre.trim(),
    pais: borrador.pais === null ? null : borrador.pais.trim().toUpperCase(),
  });

  if (!validado.success) {
    throw errorValidacion(claveDeValidacion(validado.error));
  }

  // Un nombre en blanco es «sin nombre», no una cadena vacía: guardarla
  // dejaría una fila que dice que la persona se llama «».
  const nombre =
    validado.data.nombre === null || validado.data.nombre.length === 0
      ? null
      : validado.data.nombre;

  const vista: Columnas = aColumnas(visto);
  const cambios = Object.entries(aColumnas({ ...validado.data, nombre })).filter(
    ([columna, valor]) => valor !== vista[columna],
  );
  await repositorio.perfil.anotar(usuarioId, Object.fromEntries(cambios), vista);
}

export interface CambioAjustes {
  readonly tema?: Tema;
  readonly letraAlLeer?: number;
  readonly notificaciones?: boolean;
  readonly analitica?: boolean;
  readonly bloqueoBiometrico?: boolean;
  readonly segundosBloqueo?: number;
  readonly respaldoEnNube?: boolean;
  readonly soloConWifi?: boolean;
  readonly detalleNotificacion?: DetalleNotificacion;
  readonly silencioDesde?: number;
  readonly silencioHasta?: number;
  readonly maxEspiritualesAlDia?: number;
  readonly maxResumenesAlDia?: number;
  readonly maxPromocionalesALaSemana?: number;
  readonly aceptaPromocionales?: boolean;
  /**
   * Solo los tipos que se encienden o se apagan. No la lista entera: dos interruptores
   * tocados seguidos saldrían de la misma pantalla, y el segundo desharía el primero.
   */
  readonly avisos?: Readonly<Partial<Record<CategoriaApagable, boolean>>>;
}

/**
 * Guarda un cambio de ajustes.
 *
 * `sePuedePedir` se inyecta para poder probarlo sin un dispositivo real.
 */
export async function guardarAjustes(
  repositorio: RepositorioCuenta,
  usuarioId: string,
  cambio: CambioAjustes,
  sePuedePedir: typeof sePuedePedirIdentificarse = sePuedePedirIdentificarse,
): Promise<void> {
  if (cambio.bloqueoBiometrico === true && !(await sePuedePedir())) {
    // Ver la regla 1 de la cabecera: encenderlo aquí dejaría un interruptor
    // que dice que protege y no protege.
    throw new ErrorApp({
      codigo: 'SIN_CON_QUE_IDENTIFICARSE',
      categoria: 'permisos',
      claveMensaje: 'perfil.errores.sinConQueIdentificarse',
      puedeReintentarse: false,
    });
  }

  const cuerpo: Record<string, string | number | boolean> = {};
  if (cambio.tema !== undefined) cuerpo.theme = cambio.tema;
  if (cambio.letraAlLeer !== undefined) cuerpo.font_scale = letraValida(cambio.letraAlLeer);
  if (cambio.notificaciones !== undefined) cuerpo.notifications_enabled = cambio.notificaciones;
  if (cambio.analitica !== undefined) cuerpo.analytics_enabled = cambio.analitica;
  if (cambio.bloqueoBiometrico !== undefined) {
    cuerpo.biometric_lock_enabled = cambio.bloqueoBiometrico;
  }
  if (cambio.segundosBloqueo !== undefined) {
    cuerpo.auto_lock_seconds = segundosValidos(cambio.segundosBloqueo);
  }
  if (cambio.respaldoEnNube !== undefined) cuerpo.cloud_backup_enabled = cambio.respaldoEnNube;
  if (cambio.soloConWifi !== undefined) cuerpo.wifi_only_downloads = cambio.soloConWifi;
  if (cambio.detalleNotificacion !== undefined) {
    cuerpo.notification_detail = cambio.detalleNotificacion;
  }
  if (cambio.silencioDesde !== undefined) {
    cuerpo.quiet_from_minute = minutoValido(
      cambio.silencioDesde,
      AJUSTES_DE_PARTIDA.quiet_from_minute,
    );
  }
  if (cambio.silencioHasta !== undefined) {
    cuerpo.quiet_to_minute = minutoValido(cambio.silencioHasta, AJUSTES_DE_PARTIDA.quiet_to_minute);
  }
  // Se recortan al escribirlos **y** al leerlos. Aquí porque es donde todavía
  // se puede evitar guardar una barbaridad; allí porque lo que llega del
  // servidor no tiene por qué haber pasado por aquí.
  if (cambio.maxEspiritualesAlDia !== undefined) {
    cuerpo.max_spiritual_per_day = limitesValidos({
      espiritualesAlDia: cambio.maxEspiritualesAlDia,
    }).espiritualesAlDia;
  }
  if (cambio.maxResumenesAlDia !== undefined) {
    cuerpo.max_summaries_per_day = limitesValidos({
      resumenesAlDia: cambio.maxResumenesAlDia,
    }).resumenesAlDia;
  }
  if (cambio.maxPromocionalesALaSemana !== undefined) {
    cuerpo.max_promotional_per_week = limitesValidos({
      promocionalesALaSemana: cambio.maxPromocionalesALaSemana,
    }).promocionalesALaSemana;
  }
  if (cambio.aceptaPromocionales !== undefined) {
    cuerpo.promotional_consent = cambio.aceptaPromocionales;
  }

  const { avisos } = cambio;
  await repositorio.ajustes.anotar(usuarioId, ({ muted_notification_categories: apagadas }) =>
    avisos === undefined
      ? cuerpo
      : { ...cuerpo, muted_notification_categories: conAvisos(apagadas, avisos) },
  );
}

export async function listarDispositivos(
  repositorio: RepositorioPerfil,
  usuarioId: string,
  dispositivoActualId: string | null,
): Promise<readonly Dispositivo[]> {
  const filas = await repositorio.listarDispositivos(usuarioId);
  return filas.map((fila) => aDispositivo(fila, dispositivoActualId));
}

/**
 * Revoca un dispositivo que no es este.
 *
 * Ver la regla 2 de la cabecera. Revocar el actual se rechaza en lugar de
 * hacerlo en silencio: el camino correcto es cerrar sesión, que además
 * descarta las claves de la memoria.
 */
export async function revocarDispositivo(
  repositorio: RepositorioPerfil,
  parametros: {
    readonly usuarioId: string;
    readonly dispositivoId: string;
    readonly dispositivoActualId: string | null;
  },
): Promise<Dispositivo | null> {
  if (parametros.dispositivoId === parametros.dispositivoActualId) {
    throw errorValidacion('perfil.errores.noRevocarEsteDispositivo');
  }

  const fila = await repositorio.revocarDispositivo({
    usuarioId: parametros.usuarioId,
    dispositivoId: parametros.dispositivoId,
  });
  return fila === null ? null : aDispositivo(fila, parametros.dispositivoActualId);
}

export async function eliminacionPendiente(
  repositorio: RepositorioPerfil,
  usuarioId: string,
): Promise<SolicitudEliminacion | null> {
  const fila = await repositorio.eliminacionPendiente(usuarioId);
  return fila === null ? null : aSolicitud(fila);
}

export async function solicitarEliminacion(
  repositorio: RepositorioPerfil,
  usuarioId: string,
): Promise<SolicitudEliminacion> {
  const solicitud = aSolicitud(
    await repositorio.solicitarEliminacion({ usuarioId, diasDeGracia: DIAS_DE_GRACIA }),
  );
  // Si no se pudiera apuntar, la solicitud vale igual: se apuntará al abrir.
  await recordarEliminacion(usuarioId, solicitud.id).catch(() => undefined);
  return solicitud;
}

export async function cancelarEliminacion(
  repositorio: RepositorioPerfil,
  parametros: { readonly usuarioId: string; readonly solicitudId: string },
): Promise<void> {
  const cancelada = await repositorio.cancelarEliminacion(parametros);
  if (cancelada === null) {
    // El servidor no ha cambiado ninguna fila. Callárselo dejaría a alguien
    // tranquilo con la eliminación todavía en marcha.
    throw new ErrorApp({
      codigo: 'ELIMINACION_NO_CANCELADA',
      categoria: 'servidor',
      claveMensaje: 'perfil.eliminar.errorCancelar',
      puedeReintentarse: true,
    });
  }
  await recordarEliminacion(parametros.usuarioId, null).catch(() => undefined);
}
