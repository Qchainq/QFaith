// Contenedor del módulo de Perfil.
//
// Las pantallas viven en una máquina de estados local en vez de en una
// pila de navegación: son vistas de la misma cosa, y meterlas en la pila
// llenaría el botón «atrás» de pasos que nadie quiere deshacer uno a uno.
import { useState } from 'react';
import { CambiarCorreoContenedor } from '@modules/autenticacion/screens/CambiarCorreoContenedor';
import {
  PantallaCambiarContrasena,
  type PropsPantallaCambiarContrasena,
} from '@modules/autenticacion/screens/PantallaCambiarContrasena';
import type { AccionesDelCambioDeCorreo } from '@modules/autenticacion/screens/PantallaCambiarCorreo';
import { AyudaContenedor } from '@modules/ayuda/screens/AyudaContenedor';
import { ExportarContenedor } from '@modules/exportacion/screens/ExportarContenedor';
import { PapeleraContenedor } from '@modules/papelera/screens/PapeleraContenedor';
import { ProgresoContenedor } from '@modules/progreso/screens/ProgresoContenedor';
import { useCuantoPorDecidir } from '@modules/sincronizacion/hooks/useCuantoPorDecidir';
import { useSituacionDeSincronizacion } from '@modules/sincronizacion/hooks/useSituacionDeSincronizacion';
import { PorDecidirContenedor } from '@modules/sincronizacion/screens/PorDecidirContenedor';
import { SuscripcionContenedor } from '@modules/suscripcion/screens/SuscripcionContenedor';

import { useEstadoSesion } from '@shared/state/estadoSesion';
import { esErrorApp } from '@shared/errores/erroresApp';
import type { RepositorioPerfil } from '@shared/services/supabase/repositorioPerfil';

import {
  useAjustes,
  useCancelarEliminacion,
  useDispositivos,
  useEliminacionPendiente,
  useGuardarAjustes,
  useGuardarPerfil,
  usePerfil,
  useRevocarDispositivo,
  useSolicitarEliminacion,
} from '../hooks/usePerfil';
import { PantallaConfiguracion } from './PantallaConfiguracion';
import { PantallaDispositivos } from './PantallaDispositivos';
import { PantallaEditarPerfil } from './PantallaEditarPerfil';
import { PantallaEliminarCuenta } from './PantallaEliminarCuenta';
import { PantallaPerfil } from './PantallaPerfil';

type Vista =
  | 'portada'
  | 'editar'
  | 'progreso'
  | 'configuracion'
  | 'dispositivos'
  | 'correo'
  | 'contrasena'
  | 'eliminar'
  | 'exportar'
  | 'suscripcion'
  | 'porDecidir'
  | 'papelera'
  | 'ayuda';

export interface PropsPerfilContenedor {
  /** Inyectable para las pruebas: evita depender de la red. */
  readonly repositorio?: RepositorioPerfil;
  readonly alCerrarSesion?: () => void;
  /** Cambiarla toca la sesión y las claves, que son del arranque. */
  readonly alCambiarContrasena: PropsPantallaCambiarContrasena['alCambiar'];
  readonly cambioDeCorreo: AccionesDelCambioDeCorreo;
  readonly ahora?: Date;
}

export function PerfilContenedor({
  repositorio,
  alCerrarSesion,
  alCambiarContrasena,
  cambioDeCorreo,
  ahora,
}: PropsPerfilContenedor) {
  const [vista, setVista] = useState<Vista>('portada');
  const [confirmandoBorrado, setConfirmandoBorrado] = useState(false);
  const [errorAjustes, setErrorAjustes] = useState<string | null>(null);

  const correo = useEstadoSesion((estado) => estado.usuario?.correo ?? '');
  const usuarioId = useEstadoSesion((estado) => estado.usuario?.id ?? '');

  const porDecidir = useCuantoPorDecidir(repositorio);
  const situacion = useSituacionDeSincronizacion(usuarioId);

  const perfil = usePerfil(repositorio);
  const ajustes = useAjustes(repositorio);
  const dispositivos = useDispositivos(repositorio);
  const pendiente = useEliminacionPendiente(repositorio);

  const guardarPerfil = useGuardarPerfil(repositorio);
  const guardarAjustes = useGuardarAjustes(repositorio);
  const revocar = useRevocarDispositivo(repositorio);
  const solicitar = useSolicitarEliminacion(repositorio);
  const cancelar = useCancelarEliminacion(repositorio);

  const volver = (): void => setVista('portada');
  const conAhora = ahora === undefined ? {} : { ahora };

  if (vista === 'editar' && perfil.data !== undefined) {
    return (
      <PantallaEditarPerfil
        perfil={perfil.data}
        guardando={guardarPerfil.isPending}
        alGuardar={async (borrador, visto) => {
          await guardarPerfil.mutateAsync({ borrador, visto });
          volver();
        }}
        alCancelar={volver}
      />
    );
  }

  if (vista === 'configuracion') {
    return (
      <PantallaConfiguracion
        ajustes={ajustes.data ?? null}
        cargando={ajustes.isPending}
        sinEnviar={ajustes.sinEnviar}
        guardando={guardarAjustes.isPending}
        error={errorAjustes}
        alCambiar={(cambio) => {
          setErrorAjustes(null);
          guardarAjustes.mutate(cambio, {
            // Un fallo al encender la biometría no puede quedar en silencio:
            // el interruptor volvería a su sitio y parecería un error de la
            // aplicación en vez de un dispositivo sin huella configurada.
            onError: (causa) =>
              setErrorAjustes(esErrorApp(causa) ? causa.claveMensaje : 'errores.generico'),
          });
        }}
        alVolver={volver}
      />
    );
  }

  if (vista === 'suscripcion') {
    return <SuscripcionContenedor alVolver={volver} />;
  }

  if (vista === 'exportar') {
    return <ExportarContenedor alVolver={volver} />;
  }

  if (vista === 'porDecidir') {
    return (
      <PorDecidirContenedor
        alVolver={volver}
        {...(repositorio === undefined ? {} : { repositorioPerfil: repositorio })}
      />
    );
  }

  if (vista === 'papelera') {
    return <PapeleraContenedor alVolver={volver} {...conAhora} />;
  }

  if (vista === 'progreso') return <ProgresoContenedor alVolver={volver} {...conAhora} />;

  if (vista === 'ayuda') return <AyudaContenedor alVolver={volver} />;

  if (vista === 'dispositivos') {
    return (
      <PantallaDispositivos
        dispositivos={dispositivos.data ?? []}
        cargando={dispositivos.isPending}
        revocando={revocar.isPending}
        fallo={revocar.isError ? 'errorRevocar' : dispositivos.isError ? 'errorConsultar' : null}
        alRevocar={(id) => revocar.mutate(id)}
        alVolver={volver}
      />
    );
  }

  if (vista === 'contrasena') {
    return (
      <PantallaCambiarContrasena
        correo={correo}
        alCambiar={alCambiarContrasena}
        alVolver={volver}
      />
    );
  }

  if (vista === 'correo') {
    return <CambiarCorreoContenedor acciones={cambioDeCorreo} alVolver={volver} />;
  }

  if (vista === 'eliminar') {
    return (
      <PantallaEliminarCuenta
        pendiente={pendiente.data ?? null}
        confirmando={confirmandoBorrado}
        trabajando={solicitar.isPending || cancelar.isPending}
        fallo={
          solicitar.isError
            ? 'errorSolicitar'
            : cancelar.isError
              ? 'errorCancelar'
              : pendiente.isError
                ? 'errorConsultar'
                : null
        }
        alPedirConfirmacion={() => setConfirmandoBorrado(true)}
        alConfirmar={() =>
          solicitar.mutate(undefined, { onSuccess: () => setConfirmandoBorrado(false) })
        }
        alCancelarConfirmacion={() => setConfirmandoBorrado(false)}
        alCancelarEliminacion={(solicitudId) => cancelar.mutate(solicitudId)}
        alVolver={volver}
        {...conAhora}
      />
    );
  }

  return (
    <PantallaPerfil
      perfil={perfil.data ?? null}
      correo={correo}
      eliminacionPendiente={pendiente.data ?? null}
      porDecidir={porDecidir}
      cargando={perfil.isPending}
      // El nombre va por su lado, pero para quien lo mira es lo mismo: algo suyo
      // que todavía no ha salido de aquí.
      sincronizacion={perfil.sinEnviar ? { en: 'pendiente' } : situacion}
      alEditar={() => setVista('editar')}
      alAbrirProgreso={() => setVista('progreso')}
      alAbrirConfiguracion={() => setVista('configuracion')}
      alAbrirDispositivos={() => setVista('dispositivos')}
      alAbrirCorreo={() => setVista('correo')}
      alAbrirContrasena={() => setVista('contrasena')}
      alAbrirEliminacion={() => setVista('eliminar')}
      alAbrirExportacion={() => setVista('exportar')}
      alAbrirSuscripcion={() => setVista('suscripcion')}
      alAbrirPorDecidir={() => setVista('porDecidir')}
      alAbrirPapelera={() => setVista('papelera')}
      alAbrirAyuda={() => setVista('ayuda')}
      alCerrarSesion={() => alCerrarSesion?.()}
      {...conAhora}
    />
  );
}
