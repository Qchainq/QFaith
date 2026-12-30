// El perfil y los ajustes, primero en el teléfono.
//
// Se leen y se cambian siempre aquí, haya red o no, y aparte se ponen al día
// con el servidor. No pasan por el motor de sincronización: no son contenido
// cifrado, son una fila por persona, y lo que importa es qué columna cambió y
// no qué versión de la fila es. El motor no sabe de columnas.
import {
  guardarCopia,
  leerCopia,
  type Copia,
  type ParteDeCuenta,
} from '@shared/database/copiaDeCuenta';
import { configuracion } from '@shared/constants/configuracion';
import { ErrorApp } from '@shared/errores/erroresApp';
import { idiomaDelDispositivo } from '@shared/i18n';
import { LIMITES_MAXIMOS } from '@shared/services/notificaciones/politica';
import { SEGUNDOS_POR_DEFECTO } from '@shared/services/seguridad/bloqueoAutomatico';
import type {
  FilaAjustes,
  FilaPerfil,
  RepositorioPerfil,
} from '@shared/services/supabase/repositorioPerfil';

import {
  anotar,
  conCambios,
  marcarEnvio,
  porEnviar,
  recibir,
  resolver,
  type Columnas,
  type Duda,
} from '../models/cambiosSinEnviar';

/** El perfil de quien no ha rellenado nada. Los mismos valores que pone la base. */
export const PERFIL_DE_PARTIDA: Omit<FilaPerfil, 'id'> = {
  display_name: null,
  language_code: 'es',
  timezone: 'UTC',
  country_code: null,
  birth_year: null,
  onboarding_completed: false,
};

/** Los ajustes de quien no ha elegido nada. Los mismos valores que pone la base. */
export const AJUSTES_DE_PARTIDA: Omit<FilaAjustes, 'user_id'> = {
  theme: 'system',
  font_scale: 1,
  notifications_enabled: true,
  // Privacidad por defecto (Documento 5).
  analytics_enabled: false,
  biometric_lock_enabled: false,
  auto_lock_seconds: SEGUNDOS_POR_DEFECTO,
  cloud_backup_enabled: true,
  wifi_only_downloads: false,
  notification_detail: 'generico',
  quiet_from_minute: 22 * 60,
  quiet_to_minute: 7 * 60,
  max_spiritual_per_day: LIMITES_MAXIMOS.espiritualesAlDia,
  max_summaries_per_day: LIMITES_MAXIMOS.resumenesAlDia,
  max_promotional_per_week: LIMITES_MAXIMOS.promocionalesALaSemana,
  promotional_consent: false,
  // Ninguno apagado. Es también como se leen las copias de antes de que se pudiera elegir.
  muted_notification_categories: '',
};

/** Cuánto se espera al servidor antes de dejarlo para la próxima vez. */
export const LIMITE_DE_ESPERA_MS = configuracion.red.limiteMs;

/**
 * Cuántas veces se intenta enviar algo que otro teléfono está cambiando a la vez. Con una
 * de más basta casi siempre: tienen que coincidir en lo que dura una petición.
 */
const INTENTOS_DE_ENVIO = 3;

/**
 * Cada cosa detrás de la anterior de su misma clave.
 *
 * Es del módulo y no de cada repositorio porque el almacén es uno para todo el
 * teléfono y repositorios hay varios.
 */
const turnos = new Map<string, Promise<unknown>>();
function enFila<T>(clave: string, tarea: () => Promise<T>): Promise<T> {
  const turno = (turnos.get(clave) ?? Promise.resolve()).then(tarea, tarea);
  turnos.set(clave, turno);
  return turno;
}

/** Las puestas al día que esperan turno: con una basta. */
const esperando = new Map<string, Promise<void>>();

/**
 * Una petición colgada no puede dejar en la cola a todas las siguientes. Lo
 * que no contestó a tiempo se mira de nuevo en la próxima vuelta.
 */
async function aTiempo<T>(peticion: Promise<T>): Promise<T> {
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  const limite = new Promise<never>((_, rechazar) => {
    temporizador = setTimeout(
      () =>
        rechazar(
          new ErrorApp({
            codigo: 'CUENTA_SIN_RESPUESTA',
            categoria: 'conectividad',
            claveMensaje: 'errores.sinConexion',
            puedeReintentarse: true,
          }),
        ),
      LIMITE_DE_ESPERA_MS,
    );
  });
  try {
    return await Promise.race([peticion, limite]);
  } finally {
    clearTimeout(temporizador);
  }
}

function crearParte<Fila extends object>(opciones: {
  readonly parte: ParteDeCuenta;
  readonly partida: (usuarioId: string) => Fila;
  readonly leerRemoto: (usuarioId: string) => Promise<Fila | null>;
  /** `null` si allí ya no está lo que se leyó, y por eso no se ha guardado nada. */
  readonly guardarRemoto: (
    usuarioId: string,
    cambios: Columnas,
    leida: Fila | null,
  ) => Promise<Fila | null>;
  /** Lo que se da por elegido en una cuenta que todavía no tiene nada. */
  readonly alEstrenar?: () => Columnas;
}) {
  const { parte, partida, leerRemoto, guardarRemoto, alEstrenar } = opciones;

  const leer = (usuarioId: string): Promise<Copia<Fila> | null> =>
    leerCopia(parte, usuarioId, partida(usuarioId));

  /** Lee, cambia y guarda sin que nadie escriba en medio. */
  const cambiar = (
    usuarioId: string,
    hacer: (copia: Copia<Fila> | null) => Copia<Fila>,
  ): Promise<Copia<Fila>> =>
    enFila(`copia.${parte}.${usuarioId}`, async () => {
      const copia = hacer(await leer(usuarioId));
      await guardarCopia(parte, usuarioId, copia);
      return copia;
    });

  /**
   * Sin copia no se sabe qué había, y sin eso no se sabe qué cambia. Solo pasa
   * si este teléfono nunca llegó a recibir los datos de la cuenta.
   */
  const conocida = (copia: Copia<Fila> | null): Copia<Fila> => {
    if (copia !== null) return copia;
    throw new ErrorApp({
      codigo: 'CUENTA_SIN_COPIA',
      categoria: 'conectividad',
      claveMensaje: 'perfil.sinDatos',
      puedeReintentarse: true,
    });
  };

  async function ponerAlDia(usuarioId: string, intentos = INTENTOS_DE_ENVIO): Promise<void> {
    const remota = await aTiempo(leerRemoto(usuarioId));
    const copia = await cambiar(usuarioId, (previa) => {
      const recibida = recibir(previa, remota ?? partida(usuarioId));
      // Solo la primera vez que este teléfono sabe de la cuenta: después, lo que
      // haya es lo que eligió la persona.
      const estrena = remota === null && previa === null;
      return marcarEnvio(estrena ? anotar(recibida, alEstrenar?.() ?? {}) : recibida);
    });

    const envio = porEnviar(copia);
    if (Object.keys(envio).length === 0) return;
    const guardada = await aTiempo(guardarRemoto(usuarioId, envio, remota));
    if (guardada === null) {
      // Al leer otra vez, `recibir` junta lo de aquí con lo que ha llegado allí.
      if (intentos > 1) return ponerAlDia(usuarioId, intentos - 1);
      throw new ErrorApp({
        codigo: 'CUENTA_CAMBIANDO',
        categoria: 'sincronizacion',
        claveMensaje: 'errores.generico',
        puedeReintentarse: true,
      });
    }
    // Sobre la copia de ahora y no la de antes: mientras viajaba se ha podido
    // cambiar algo más.
    await cambiar(usuarioId, (previa) => recibir(previa, guardada));
  }

  return {
    leer,
    /** `valores` puede salir de lo que haya en ese momento, cuando solo se cambia una parte. */
    anotar: async (
      usuarioId: string,
      valores: Columnas | ((fila: Fila) => Columnas),
      vista?: Columnas,
    ): Promise<void> => {
      await cambiar(usuarioId, (previa) => {
        const copia = conocida(previa);
        const cuales = typeof valores === 'function' ? valores(conCambios(copia)) : valores;
        return anotar(copia, cuales, vista);
      });
    },
    resolver: async (usuarioId: string, duda: Duda, eleccion: 'aqui' | 'alli'): Promise<void> => {
      await cambiar(usuarioId, (copia) => resolver(conocida(copia), duda, eleccion));
    },
    ponerAlDia,
  };
}

export function crearRepositorioCuenta(remoto: RepositorioPerfil) {
  const perfil = crearParte<FilaPerfil>({
    parte: 'perfil',
    partida: (id) => ({ id, ...PERFIL_DE_PARTIDA }),
    leerRemoto: remoto.leerPerfil,
    guardarRemoto: remoto.guardarPerfil,
    // Sin esto, quien se registra con el teléfono en inglés pasaría a verlo todo
    // en español, que es lo que pone la base a quien no ha elegido.
    alEstrenar: () => ({ language_code: idiomaDelDispositivo() }),
  });
  const ajustes = crearParte<FilaAjustes>({
    parte: 'ajustes',
    partida: (usuarioId) => ({ user_id: usuarioId, ...AJUSTES_DE_PARTIDA }),
    leerRemoto: remoto.leerAjustes,
    guardarRemoto: remoto.guardarAjustes,
  });

  /**
   * Trae lo del servidor y envía lo pendiente. Falla si alguna de las dos
   * partes falla, pero después de intentar ambas.
   *
   * De una en una: dos a la vez podrían cruzarse y dejar en el servidor el
   * penúltimo cambio en vez del último.
   */
  function ponerAlDia(usuarioId: string): Promise<void> {
    const enEspera = esperando.get(usuarioId);
    if (enEspera !== undefined) return enEspera;

    const vuelta = enFila(`puesta-al-dia.${usuarioId}`, async () => {
      esperando.delete(usuarioId);
      const resultados = await Promise.allSettled([
        perfil.ponerAlDia(usuarioId),
        ajustes.ponerAlDia(usuarioId),
      ]);
      for (const resultado of resultados) {
        if (resultado.status === 'rejected') throw resultado.reason;
      }
    });
    esperando.set(usuarioId, vuelta);
    return vuelta;
  }

  return { perfil, ajustes, ponerAlDia };
}

export type RepositorioCuenta = ReturnType<typeof crearRepositorioCuenta>;
