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
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { crearAlmacenSqlite } from '@shared/database/almacenSqlite';
import type { AlmacenLocal } from '@shared/database/tipos';
import { crearEjecutorExpo } from '@shared/database/ejecutorExpo';
import { tokenAcceso } from '@shared/services/auth/servicioAutenticacion';
import { TIPOS_DERIVADOS } from '@shared/services/contenido/catalogo';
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
import { useEstadoSincronizacion } from '@shared/state/estadoSincronizacion';

import { olvidarBytes } from '@modules/archivos/use-cases/adjuntosDe';
import { crearRepositorioArchivos } from '@modules/archivos/repositories/repositorioArchivos';
import {
  claveDeDominio,
  clavesDerivadas,
  envoltoriosAnteriores,
} from '@shared/services/keys/servicioClaves';

import { usePuedeSincronizar } from '../hooks/usePuedeSincronizar';
import { PantallaSinBase } from '../screens/PantallaSinBase';
import { contarLoQueQueda, sincronizarConEstado } from '../use-cases/sincronizarConEstado';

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

export interface PropsProveedorSincronizacion {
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
      tiposDerivados: TIPOS_DERIVADOS,
      alQuedarPorSubir: () => useEstadoSincronizacion.getState().anotarPorSubir(true),
      alQuitar: (registro) => olvidarBytes(almacenamientoLocal, registro),
    }),
  };
}

export function ProveedorSincronizacion({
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
  const [noSeAbre, setNoSeAbre] = useState(false);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    let motor: MotorSincronizacion | undefined;
    setSincronizacion(null);
    setNoSeAbre(false);

    void (async () => {
      try {
        const construida = await construir({ usuarioId, dispositivoId });
        // Si la sesión cambió mientras se abría la base, esta instancia ya no
        // vale: publicarla mezclaría el contenido de dos cuentas.
        if (vigente) {
          motor = construida.motor;
          setSincronizacion(construida);
        }
      } catch {
        // Sin espacio, por ejemplo. Nunca se empieza otra: ahí puede estar lo único que
        // hay de lo que esta persona escribió.
        if (vigente) setNoSeAbre(true);
      }
    })();

    return () => {
      vigente = false;
      // Una ronda dura lo que tarde la red. Sin esto seguiría pidiendo con la sesión de
      // quien haya entrado después, y guardándolo como si fuera de quien salió.
      motor?.parar();
    };
  }, [usuarioId, dispositivoId, construir, intento]);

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
  // Se lanza al montar y después cada intervalo. Nunca bloquea la interfaz:
  // `sincronizarConEstado` no lanza y el resultado se cuenta en el estado
  // global, que es de donde lee el indicador.
  //
  // Con la copia en la nube apagada no va nada en ninguna de las dos
  // direcciones: traer sin llevar haría creer que los dispositivos siguen al
  // día. Lo que se escriba queda en la cola y sale al volver a encenderla. Lo
  // mismo mientras se espera a una wifi.
  useEffect(() => {
    if (sincronizacion === null || !sincronizarEnSegundoPlano) return;
    if (!puedeSincronizar) {
      void contarLoQueQueda(sincronizacion.motor).catch(() => undefined);
      return;
    }

    let vigente = true;
    // Los archivos pendientes se suben en la misma vuelta. El repositorio se
    // construye aquí, dentro del efecto, porque necesita las claves de la
    // sesión y estas solo existen con la cuenta desbloqueada.
    const subirArchivosPendientes = async (): Promise<boolean> => {
      const archivos = crearRepositorioArchivos({
        motor: sincronizacion.motor,
        almacen: sincronizacion.almacen,
        usuarioId: sincronizacion.usuarioId,
        remoto: sincronizacion.almacenamientoRemoto,
        local: sincronizacion.almacenamientoLocal,
        claveMedios: () => claveDeDominio('medios'),
        claveEnvoltorio: () => clavesDerivadas().claveEnvoltorio,
        envoltoriosAnteriores,
        claveHash: () => clavesDerivadas().claveHash,
      });
      // La copia se ha podido apagar, o irse la wifi, mientras viajaba lo demás.
      const { porSubir } = await archivos.subirPendientes(() => vigente);
      return porSubir > 0;
    };

    const intentar = (): void => {
      if (!vigente) return;
      void sincronizarConEstado(sincronizacion.motor, undefined, [subirArchivosPendientes]);
    };

    intentar();
    const temporizador = setInterval(intentar, configuracion.sincronizacion.intervaloMs);

    return () => {
      vigente = false;
      clearInterval(temporizador);
    };
  }, [sincronizacion, sincronizarEnSegundoPlano, puedeSincronizar]);

  if (noSeAbre) {
    return (
      <PantallaSinBase
        alReintentar={() => setIntento((anterior) => anterior + 1)}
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
