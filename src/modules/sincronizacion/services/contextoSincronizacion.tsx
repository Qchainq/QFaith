// Raíz de composición de la sincronización.
//
// Es el único sitio donde se juntan las tres piezas que hasta ahora vivían
// separadas: la base local cifrada, el puerto contra Supabase y el motor. Los
// módulos no las construyen; piden el motor a este contexto.
//
// Se monta **solo cuando hay sesión abierta**. Antes de eso no hay usuario al
// que atribuir los registros ni claves con las que descifrarlos, y una base
// local a medio abrir sería peor que ninguna.
import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useContext,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react';
import { AppState } from 'react-native';

import { crearAlmacenSqlite } from '@shared/database/almacenSqlite';
import { esBaseSinClave } from '@shared/database/baseCifrada';
import { crearEjecutorExpo, empezarOtraBase } from '@shared/database/ejecutorExpo';
import type { AlmacenLocal } from '@shared/database/tipos';
import { tokenAcceso } from '@shared/services/auth/servicioAutenticacion';
import {
  crearPuertoRemotoSupabase,
  TIPOS_SINCRONIZADOS,
} from '@shared/services/supabase/puertoRemotoSupabase';
import { crearAlmacenamientoSupabase } from '@shared/services/storage/almacenamientoSupabase';
import { crearAlmacenamientoDeArchivos } from '@shared/services/storage/almacenamientoExpo';
import { crearSistemaDeArchivosExpo } from '@shared/services/storage/sistemaDeArchivosExpo';
import type {
  AlmacenamientoLocal,
  AlmacenamientoRemoto,
} from '@shared/services/storage/puertoAlmacenamiento';
import {
  crearMotorSincronizacion,
  type MotorSincronizacion,
} from '@shared/services/sync/motorSincronizacion';
import { configuracion } from '@shared/constants/configuracion';
import { alVolverLaRed } from '@shared/services/red/conexion';
import { useEstadoSincronizacion } from '@shared/state/estadoSincronizacion';

import { juntarAcompanamientosDeOtroTelefono } from '@modules/acompanamiento/use-cases/juntar';
import { olvidarBytes } from '@modules/archivos/use-cases/adjuntosDe';
import { crearRepositorioArchivos } from '@modules/archivos/repositories/repositorioArchivos';
import { juntarTemasDeOtroTelefono } from '@modules/biblioteca-vida/use-cases/juntarCorrecciones';
import { juntarOrganizacionDeOtroTelefono } from '@modules/agenda/use-cases/organizar/juntarOrganizacion';
import { juntarFinanzasDeOtroTelefono } from '@modules/finanzas/use-cases/juntarFinanzas';
import { juntarMetasDeOtroTelefono } from '@modules/metas/use-cases/juntarMetas';
import { crearRepositorioSeguimiento } from '@modules/planes/repositories/repositorioSeguimiento';
import { acomodarPlanes } from '@modules/planes/use-cases/acomodarPlanes';
import { juntadoresDePlanes } from '@modules/planes/use-cases/juntarLoApuntado';
import { juntarLoDeOtroTelefono } from '@modules/predicaciones/use-cases/juntarVersiones';
import {
  claveDeDominio,
  clavesDerivadas,
  envoltoriosAnteriores,
} from '@shared/services/keys/servicioClaves';

import { useContarLoPorTraer } from '../hooks/useContarLoPorTraer';
import { usePuedeSincronizar } from '../hooks/usePuedeSincronizar';
import { PantallaSinBase } from '../screens/PantallaSinBase';
import { contarLoQueQueda, sincronizarConEstado } from '../use-cases/sincronizarConEstado';
import { hacerUltimaRonda } from '../use-cases/ultimaRonda';
import { empezarRitmo } from './ritmoDeRondas';

export interface Sincronizacion {
  readonly motor: MotorSincronizacion;
  readonly almacen: AlmacenLocal;
  readonly usuarioId: string;
  /**
   * El cubo y la copia en disco de los archivos privados.
   *
   * Viven aquí y no en el módulo de archivos porque son de sesión, como el
   * motor: cambian con el usuario y se abren una sola vez. Un módulo que los
   * construyera por su cuenta acabaría con dos cachés del mismo archivo.
   */
  readonly almacenamientoRemoto: AlmacenamientoRemoto;
  readonly almacenamientoLocal: AlmacenamientoLocal;
}

const Contexto = createContext<Sincronizacion | null>(null);

/** Lo que le puede pedir quien la monta. */
export interface ControlDeSincronizacion {
  /**
   * La sesión se va a cerrar: intenta subir lo que falte, con un límite de tiempo.
   *
   * Se pide antes de desmontar y se espera antes de cerrar la sesión en el servidor, que
   * hasta entonces la necesita. Nunca falla.
   */
  readonly ultimaRonda: () => Promise<void>;
}

export interface PropsProveedorSincronizacion {
  readonly ref?: Ref<ControlDeSincronizacion>;
  readonly usuarioId: string;
  readonly dispositivoId: string;
  readonly children: ReactNode;
  /** Inyectable para las pruebas: evita depender de SQLite y de la red. */
  readonly construir?: (parametros: {
    readonly usuarioId: string;
    readonly dispositivoId: string;
  }) => Promise<Sincronizacion>;
  /** Qué mostrar mientras la base local se abre. */
  readonly mientrasCarga?: ReactNode;
  /** Para salir también cuando la base local no se abre. */
  readonly alCerrarSesion?: () => void;
  /**
   * Sincronizar sola, al montar y cada intervalo.
   *
   * Se puede apagar en las pruebas de módulo: allí lo que se comprueba es la
   * pantalla, y un temporizador de fondo dejaría trabajo pendiente al
   * terminar cada caso.
   */
  readonly sincronizarEnSegundoPlano?: boolean;
}

async function construirPorDefecto(parametros: {
  readonly usuarioId: string;
  readonly dispositivoId: string;
}): Promise<Sincronizacion> {
  const almacen = await crearAlmacenSqlite(
    await crearEjecutorExpo(),
    parametros.usuarioId,
    TIPOS_SINCRONIZADOS,
  );
  const proveerToken = async () => tokenAcceso(parametros.usuarioId);
  const remoto = crearPuertoRemotoSupabase({
    proveerToken,
    usuarioId: parametros.usuarioId,
  });
  const almacenamientoLocal = crearAlmacenamientoDeArchivos(crearSistemaDeArchivosExpo());
  return {
    almacen,
    usuarioId: parametros.usuarioId,
    almacenamientoRemoto: crearAlmacenamientoSupabase({ proveerToken }),
    almacenamientoLocal,
    motor: crearMotorSincronizacion({
      almacen,
      remoto,
      usuarioId: parametros.usuarioId,
      dispositivoId: parametros.dispositivoId,
      tamanoLote: configuracion.sincronizacion.tamanoLote,
      alQuedarPorSubir: () => useEstadoSincronizacion.getState().anotarPorSubir(true),
      alQuitar: (registro) => olvidarBytes(almacenamientoLocal, registro),
      juntarSobre: juntadoresDePlanes({
        usuarioId: parametros.usuarioId,
        clave: () => claveDeDominio('planes'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    }),
  };
}

/**
 * Los archivos no viajan con el motor. El repositorio se construye cada vez porque necesita
 * las claves de la sesión, y estas solo existen con la cuenta desbloqueada.
 */
async function subirArchivos(
  { motor, almacen, usuarioId, almacenamientoRemoto, almacenamientoLocal }: Sincronizacion,
  seguir: () => boolean,
): Promise<boolean> {
  const archivos = crearRepositorioArchivos({
    motor,
    almacen,
    usuarioId,
    remoto: almacenamientoRemoto,
    local: almacenamientoLocal,
    claveMedios: () => claveDeDominio('medios'),
    claveEnvoltorio: () => clavesDerivadas().claveEnvoltorio,
    envoltoriosAnteriores,
    claveHash: () => clavesDerivadas().claveHash,
  });
  const { porSubir } = await archivos.subirPendientes(seguir);
  return porSubir > 0;
}

/**
 * Lo que dos teléfonos cambiaron en partes distintas de la misma predicación, junto. Va
 * aquí porque es al traer lo del otro cuando se sabe. Devuelve si ha juntado algo.
 */
const juntarPredicaciones = async ({
  motor,
  almacen,
  usuarioId,
}: Sincronizacion): Promise<boolean> =>
  (await juntarLoDeOtroTelefono({
    motor,
    almacen,
    usuarioId,
    clave: () => claveDeDominio('agenda'),
    claveHash: () => clavesDerivadas().claveHash,
  })) > 0;

/** Lo mismo con lo que cada teléfono apuntó en una meta. */
const juntarMetas = async ({ motor, almacen, usuarioId }: Sincronizacion): Promise<boolean> =>
  (await juntarMetasDeOtroTelefono({
    motor,
    almacen,
    usuarioId,
    clave: () => claveDeDominio('habito'),
    claveHash: () => clavesDerivadas().claveHash,
  })) > 0;

/** Y con el horario, la semana o el día que cada uno organizó. */
const juntarOrganizacion = async ({
  motor,
  almacen,
  usuarioId,
}: Sincronizacion): Promise<boolean> =>
  (await juntarOrganizacionDeOtroTelefono({
    motor,
    almacen,
    usuarioId,
    clave: () => claveDeDominio('agenda'),
    claveHash: () => clavesDerivadas().claveHash,
  })) > 0;

/** Y con lo que se apuntó del mismo acompañamiento. */
const juntarAcompanamientos = async ({
  motor,
  almacen,
  usuarioId,
}: Sincronizacion): Promise<boolean> =>
  (await juntarAcompanamientosDeOtroTelefono({
    motor,
    almacen,
    usuarioId,
    clave: () => claveDeDominio('agenda'),
    claveHash: () => clavesDerivadas().claveHash,
  })) > 0;

/** Y con el mismo movimiento, cuenta o presupuesto. */
const juntarFinanzas = async ({ motor, almacen, usuarioId }: Sincronizacion): Promise<boolean> =>
  (await juntarFinanzasDeOtroTelefono({
    motor,
    almacen,
    usuarioId,
    clave: () => claveDeDominio('finanzas'),
    claveHash: () => clavesDerivadas().claveHash,
  })) > 0;

/** Y con los temas que cada uno le puso a algo de la Biblioteca de Vida. */
const juntarTemas = async ({ motor, almacen, usuarioId }: Sincronizacion): Promise<boolean> =>
  (await juntarTemasDeOtroTelefono({
    motor,
    almacen,
    usuarioId,
    clave: () => claveDeDominio('bibliotecaVida'),
    claveHash: () => clavesDerivadas().claveHash,
  })) > 0;

/** Y si se volvió a repartir un plan de lectura en uno mientras se leía en otro. */
const acomodarLecturas = ({ motor, almacen, usuarioId }: Sincronizacion): Promise<boolean> =>
  acomodarPlanes(
    crearRepositorioSeguimiento({
      motor,
      almacen,
      usuarioId,
      clavePlanes: () => claveDeDominio('planes'),
      claveHash: () => clavesDerivadas().claveHash,
    }),
  );

export function ProveedorSincronizacion({
  ref,
  usuarioId,
  dispositivoId,
  children,
  construir = construirPorDefecto,
  mientrasCarga = null,
  alCerrarSesion,
  sincronizarEnSegundoPlano = true,
}: PropsProveedorSincronizacion) {
  const consultas = useQueryClient();
  const puedeSincronizar = usePuedeSincronizar(usuarioId);
  const [sincronizacion, setSincronizacion] = useState<Sincronizacion | null>(null);
  const [noSeAbre, setNoSeAbre] = useState<'sinClave' | 'otraCosa' | null>(null);
  const [intento, setIntento] = useState(0);
  /** El que hace su última ronda. Se para él solo al acabarla. */
  const seDespide = useRef<MotorSincronizacion | undefined>(undefined);

  useEffect(() => {
    let vigente = true;
    let motor: MotorSincronizacion | undefined;
    setSincronizacion(null);
    setNoSeAbre(null);

    void (async () => {
      try {
        const construida = await construir({ usuarioId, dispositivoId });
        // Si la sesión cambió mientras se abría la base, esta instancia ya no
        // vale: publicarla mezclaría el contenido de dos cuentas.
        if (vigente) {
          motor = construida.motor;
          setSincronizacion(construida);
        }
      } catch (causa) {
        // Sin espacio, por ejemplo. Nunca se empieza otra sin preguntar: ahí puede estar lo
        // único que hay de lo que esta persona escribió.
        if (vigente) setNoSeAbre(esBaseSinClave(causa) ? 'sinClave' : 'otraCosa');
      }
    })();

    return () => {
      vigente = false;
      // Una ronda dura lo que tarde la red. Sin esto seguiría pidiendo con la sesión de
      // quien haya entrado después, y guardándolo como si fuera de quien salió.
      if (motor !== seDespide.current) motor?.parar();
    };
  }, [usuarioId, dispositivoId, construir, intento]);

  useContarLoPorTraer(sincronizarEnSegundoPlano ? sincronizacion : null);

  // Guardar encima de algo que había cambiado deja una decisión pendiente, y pasa también
  // con la copia apagada. Sin contarla aquí no se sabría hasta la ronda siguiente.
  useEffect(
    () =>
      sincronizacion?.motor.alEscribir(({ porDecidir }) => {
        if (!porDecidir) return;
        void contarLoQueQueda(sincronizacion.motor).catch(() => undefined);
        void consultas.invalidateQueries({ queryKey: ['porDecidir', usuarioId] });
      }),
    [sincronizacion, consultas, usuarioId],
  );

  // Lo que llega de otro dispositivo cambia la base por debajo de las consultas: sin esto
  // no se vería, ni se programarían sus avisos, hasta volver a abrir la aplicación. Tampoco
  // la lista de lo que hay por decidir, que cambia aunque no llegue nada.
  useEffect(
    () => sincronizacion?.motor.alLlegar(() => void consultas.invalidateQueries()),
    [sincronizacion, consultas],
  );

  // Nada dispara la sincronización si no se hace aquí: el motor sabía
  // sincronizar y nadie se lo pedía, así que los cambios se quedaban en el
  // dispositivo para siempre. Offline-first significa primero local, no solo
  // local.
  //
  // Cuándo toca lo decide `empezarRitmo`. Nunca bloquea la interfaz:
  // `sincronizarConEstado` no lanza y el resultado se cuenta en el estado
  // global, que es de donde lee el indicador.
  //
  // Con la copia en la nube apagada no va nada en ninguna de las dos
  // direcciones: traer sin llevar haría creer que los dispositivos siguen al
  // día. Lo que se escriba queda en la cola y sale al volver a encenderla. Lo
  // mismo mientras se espera a una wifi.
  useEffect(() => {
    if (sincronizacion === null || !sincronizarEnSegundoPlano) return;
    const { motor } = sincronizacion;
    if (!puedeSincronizar) {
      void contarLoQueQueda(motor).catch(() => undefined);
      return;
    }

    let vigente = true;
    // Al empezar también: la vez anterior se pudo cortar entre lo que llegó y el repaso.
    let haLlegadoAlgo = true;
    /** La ronda todavía está trayendo: lo que llegue lo repasa ella. */
    let trayendo = false;
    const dejarDeMirar = motor.alLlegar(() => {
      haLlegadoAlgo = true;
      // Lo ha traído quien necesitaba lo último: falta lo que se hace después de traer.
      if (!trayendo) ritmo.alEscribir();
    });
    const ritmo = empezarRitmo({
      ronda: async () => {
        trayendo = true;
        const { correcta } = await sincronizarConEstado(motor, undefined, [
          async () => {
            trayendo = false;
            return false;
          },
          async () => {
            if (await juntarPredicaciones(sincronizacion)) void consultas.invalidateQueries();
            // Lo que se junta queda en la cola, y ya cuenta como pendiente de subir.
            return false;
          },
          async () => {
            if (await juntarMetas(sincronizacion)) void consultas.invalidateQueries();
            return false;
          },
          async () => {
            if (await juntarTemas(sincronizacion)) void consultas.invalidateQueries();
            return false;
          },
          async () => {
            if (await juntarOrganizacion(sincronizacion)) void consultas.invalidateQueries();
            return false;
          },
          async () => {
            if (await juntarAcompanamientos(sincronizacion)) void consultas.invalidateQueries();
            return false;
          },
          async () => {
            if (await juntarFinanzas(sincronizacion)) void consultas.invalidateQueries();
            return false;
          },
          async () => {
            // Hay que abrir cada día leído: solo cuando ha podido cambiar algo.
            if (!haLlegadoAlgo) return false;
            // Antes de empezar y no al acabar: lo que llegue mientras tanto pide otro repaso.
            haLlegadoAlgo = false;
            try {
              if (await acomodarLecturas(sincronizacion)) void consultas.invalidateQueries();
            } catch (causa) {
              haLlegadoAlgo = true;
              throw causa;
            }
            return false;
          },
          // La copia se ha podido apagar, o irse la wifi, mientras viajaba lo demás.
          () => subirArchivos(sincronizacion, () => vigente),
        ]).finally(() => {
          trayendo = false;
        });
        return !correcta || useEstadoSincronizacion.getState().porSubir;
      },
      estaDelante: () => AppState.currentState !== 'background',
    });
    const dejarDeOir = motor.alEscribir(ritmo.alEscribir);
    const suscripcion = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') ritmo.alVolver();
    });
    const dejarDeMirarLaRed = alVolverLaRed(ritmo.alVolver);

    return () => {
      vigente = false;
      ritmo.parar();
      dejarDeOir();
      dejarDeMirar();
      suscripcion.remove();
      dejarDeMirarLaRed();
    };
  }, [sincronizacion, sincronizarEnSegundoPlano, puedeSincronizar, consultas]);

  useImperativeHandle(
    ref,
    () => ({
      ultimaRonda: async () => {
        if (sincronizacion === null || !puedeSincronizar) return;
        const { motor } = sincronizacion;
        seDespide.current = motor;
        await hacerUltimaRonda(motor, () =>
          subirArchivos(sincronizacion, () => !motor.estaParado()),
        );
      },
    }),
    [sincronizacion, puedeSincronizar],
  );

  if (noSeAbre !== null) {
    const reintentar = () => setIntento((anterior) => anterior + 1);
    return (
      <PantallaSinBase
        alReintentar={reintentar}
        {...(noSeAbre === 'sinClave'
          ? {
              // Si no se ha podido tirar, al volver a abrirla se ve otra vez esto.
              alEmpezarDeNuevo: () =>
                void empezarOtraBase()
                  .catch(() => undefined)
                  .then(reintentar),
            }
          : {})}
        {...(alCerrarSesion === undefined ? {} : { alCerrarSesion })}
      />
    );
  }

  if (sincronizacion === null) {
    return <>{mientrasCarga}</>;
  }

  return <Contexto.Provider value={sincronizacion}>{children}</Contexto.Provider>;
}

/**
 * Acceso al motor desde un módulo.
 *
 * Falla si no hay proveedor: un repositorio que se cree sin sincronización
 * escribiría en una base que nadie sube, y el usuario perdería sus datos al
 * cambiar de dispositivo sin enterarse.
 */
export function useSincronizacion(): Sincronizacion {
  const sincronizacion = useContext(Contexto);
  if (sincronizacion === null) {
    throw new Error('useSincronizacion fuera de ProveedorSincronizacion');
  }
  return sincronizacion;
}
