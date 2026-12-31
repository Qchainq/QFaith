// Contenedor del módulo de Perfil.
//
// Las pantallas viven en una máquina de estados local en vez de en una pila de navegación:
// son vistas de la misma cosa. Volver lleva a la que abrió cada una, no siempre a la portada.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useAhora } from '@modules/agenda/hooks/useAhora';
import { CambiarCorreoContenedor } from '@modules/autenticacion/screens/CambiarCorreoContenedor';
import {
  PantallaCambiarContrasena,
  type PropsPantallaCambiarContrasena,
} from '@modules/autenticacion/screens/PantallaCambiarContrasena';
import type { AccionesDelCambioDeCorreo } from '@modules/autenticacion/screens/PantallaCambiarCorreo';
import { AyudaContenedor } from '@modules/ayuda/screens/AyudaContenedor';
import { ExportarContenedor } from '@modules/exportacion/screens/ExportarContenedor';
import { useCuantoEnPapelera } from '@modules/papelera/hooks/usePapelera';
import { PapeleraContenedor } from '@modules/papelera/screens/PapeleraContenedor';
import { progresoEnBreve } from '@modules/progreso/components/enBreve';
import { useLoHecho } from '@modules/progreso/hooks/useLoHecho';
import type { CosaHecha } from '@modules/progreso/models/progreso';
import { ProgresoContenedor } from '@modules/progreso/screens/ProgresoContenedor';
import { useCuantoPorDecidir } from '@modules/sincronizacion/hooks/useCuantoPorDecidir';
import { useSituacionDeSincronizacion } from '@modules/sincronizacion/hooks/useSituacionDeSincronizacion';
import { PorDecidirContenedor } from '@modules/sincronizacion/screens/PorDecidirContenedor';
import { useSuscripcionActual } from '@modules/suscripcion/hooks/useSuscripcion';
import { SuscripcionContenedor } from '@modules/suscripcion/screens/SuscripcionContenedor';
import { cargaFallida } from '@shared/errores/fallos';
import { analiticaEnUso, type PuertoAnalitica } from '@shared/services/analitica/puertoAnalitica';
import { usePuedeIdentificarse } from '@shared/services/seguridad/usePuedeIdentificarse';
import type { RepositorioPerfil } from '@shared/services/supabase/repositorioPerfil';
import { situacionDeAcceso } from '@shared/services/suscripcion/estadoDeAcceso';
import { pagosEnUso, type PuertoPagos } from '@shared/services/suscripcion/puertoPagos';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { useEstadoSincronizacion } from '@shared/state/estadoSincronizacion';

import type { PropsDeAjustes } from '../components/PantallaDeAjustes';
import {
  useCancelarEliminacion,
  useDispositivos,
  useEliminacionPendiente,
  useGuardarPerfil,
  usePerfil,
  useRevocarDispositivo,
  useSolicitarEliminacion,
} from '../hooks/usePerfil';
import { usePropsDeAjustes } from '../hooks/usePropsDeAjustes';
import { AvisosContenedor } from './AvisosContenedor';
import { BloqueoContenedor } from './BloqueoContenedor';
import { ConversacionesDeAntes } from './ConversacionesDeAntes';
import { CopiaYDatosContenedor } from './CopiaYDatosContenedor';
import { PantallaConfiguracion, type DestinoDeConfiguracion } from './PantallaConfiguracion';
import { PantallaDispositivos } from './PantallaDispositivos';
import { PantallaEditarPerfil } from './PantallaEditarPerfil';
import { PantallaEliminarCuenta } from './PantallaEliminarCuenta';
import { PantallaPerfil, type DestinoDelPerfil } from './PantallaPerfil';
import {
  PantallaTuCuenta,
  type DestinoDeLaCuenta,
  type PropsPantallaTuCuenta,
} from './PantallaTuCuenta';

type Vista = DestinoDelPerfil | DestinoDeLaCuenta | DestinoDeConfiguracion | 'conversaciones';

export interface PropsPerfilContenedor {
  /** Inyectable para las pruebas: evita depender de la red. */
  readonly repositorio?: RepositorioPerfil;
  /** Inyectables para las pruebas: con uno conectado se ofrece lo que sin él no se nombra. */
  readonly pagos?: PuertoPagos;
  readonly analitica?: PuertoAnalitica;
  readonly alCerrarSesion?: PropsPantallaTuCuenta['alCerrarSesion'];
  /** Cambiarla toca la sesión y las claves, que son del arranque. */
  readonly alCambiarContrasena: PropsPantallaCambiarContrasena['alCambiar'];
  readonly cambioDeCorreo: AccionesDelCambioDeCorreo;
  /** Al módulo donde vive lo que cuenta el progreso. */
  readonly alAbrirModulo?: (que: CosaHecha) => void;
  /** Desde el progreso, a lo que se propone. */
  readonly alVerMetas?: () => void;
  /** A lo que se tiene con quien acompaña a esta persona. */
  readonly alAbrirMiProceso?: () => void;
  readonly ahora?: Date;
}

export function PerfilContenedor({
  repositorio,
  pagos = pagosEnUso,
  analitica = analiticaEnUso,
  alCerrarSesion,
  alCambiarContrasena,
  cambioDeCorreo,
  alAbrirModulo,
  alVerMetas,
  alAbrirMiProceso,
  ahora,
}: PropsPerfilContenedor) {
  const { t, i18n } = useTranslation();
  /** Por dónde se ha llegado a la que se ve. Vacío es la portada. */
  const [camino, setCamino] = useState<readonly Vista[]>([]);
  const [confirmandoBorrado, setConfirmandoBorrado] = useState(false);

  const correo = useEstadoSesion((estado) => estado.usuario?.correo ?? '');
  const usuarioId = useEstadoSesion((estado) => estado.usuario?.id ?? '');

  const porDecidir = useCuantoPorDecidir(repositorio);
  const situacion = useSituacionDeSincronizacion(usuarioId);
  const porSubir = useEstadoSincronizacion((estado) => estado.porSubir);
  const reloj = useAhora();
  const semana = useLoHecho('semana', ahora ?? reloj);
  const suscripcion = useSuscripcionActual(pagos);
  const enPapelera = useCuantoEnPapelera();

  const perfil = usePerfil(repositorio);
  const ajustes = usePropsDeAjustes(repositorio);
  const dispositivos = useDispositivos(repositorio);
  const pendiente = useEliminacionPendiente(repositorio);

  const guardarPerfil = useGuardarPerfil(repositorio);
  const puedeIdentificarse = usePuedeIdentificarse();
  const revocar = useRevocarDispositivo(repositorio);
  const solicitar = useSolicitarEliminacion(repositorio);
  const cancelar = useCancelarEliminacion(repositorio);

  const abrir = (vista: Vista): void => {
    ajustes.olvidarFallo();
    setConfirmandoBorrado(false);
    revocar.reset();
    solicitar.reset();
    cancelar.reset();
    setCamino([...camino, vista]);
  };
  const volver = (): void => {
    ajustes.olvidarFallo();
    setCamino(camino.slice(0, -1));
  };
  const conAhora = ahora === undefined ? {} : { ahora };
  // El nombre va por su lado, pero para quien lo mira es lo mismo: algo suyo
  // que todavía no ha salido de aquí.
  const sincronizacion = perfil.sinEnviar ? ({ en: 'pendiente' } as const) : situacion;

  const deAjustes: PropsDeAjustes = { ...ajustes.props, alVolver: volver };

  switch (camino.at(-1)) {
    case 'editar':
      // Sin sus datos no hay nada que editar: se queda en la portada, que lo dice.
      if (perfil.data === undefined) break;
      return (
        <PantallaEditarPerfil
          perfil={perfil.data}
          alGuardar={async (borrador, visto) => {
            await guardarPerfil.mutateAsync({ borrador, visto });
            volver();
          }}
          alCancelar={volver}
        />
      );
    case 'progreso':
      return (
        <ProgresoContenedor
          alAbrir={(que) => alAbrirModulo?.(que)}
          alVerMetas={alVerMetas}
          alVolver={volver}
          {...conAhora}
        />
      );
    case 'configuracion':
      return (
        <PantallaConfiguracion
          {...deAjustes}
          puedeIdentificarse={puedeIdentificarse}
          alAbrir={abrir}
        />
      );
    case 'avisos':
      return <AvisosContenedor {...deAjustes} />;
    case 'bloqueo':
      return <BloqueoContenedor {...deAjustes} />;
    case 'copia':
      return (
        <CopiaYDatosContenedor
          {...deAjustes}
          sincronizacion={sincronizacion}
          conEstadisticas={analitica.disponible}
          alAbrirConversaciones={() => abrir('conversaciones')}
          alExportar={() => abrir('exportar')}
        />
      );
    case 'conversaciones':
      return <ConversacionesDeAntes alVolver={volver} />;
    case 'cuenta':
      return (
        <PantallaTuCuenta
          correo={correo}
          dispositivos={dispositivos.data?.filter(({ estado }) => estado === 'active').length}
          quedaPorSubir={porSubir || perfil.sinEnviar}
          alAbrir={abrir}
          alCerrarSesion={async (quitarLaClave) => alCerrarSesion?.(quitarLaClave)}
          alVolver={volver}
        />
      );
    case 'correo':
      return <CambiarCorreoContenedor acciones={cambioDeCorreo} alVolver={volver} />;
    case 'contrasena':
      return (
        <PantallaCambiarContrasena
          correo={correo}
          alCambiar={alCambiarContrasena}
          alVolver={volver}
        />
      );
    case 'dispositivos':
      return (
        <PantallaDispositivos
          dispositivos={dispositivos.data ?? []}
          cargando={dispositivos.isPending}
          revocando={revocar.isPending}
          fallo={revocar.isError ? 'errorRevocar' : null}
          sinCargar={cargaFallida(dispositivos)}
          alRevocar={(id) => revocar.mutate(id)}
          alVolver={volver}
          {...conAhora}
        />
      );
    case 'eliminar':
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
          cancelada={cancelar.isSuccess}
          alCancelarEliminacion={(solicitudId) => cancelar.mutate(solicitudId)}
          alExportar={() => abrir('exportar')}
          alVolver={volver}
          {...conAhora}
        />
      );
    case 'suscripcion':
      return <SuscripcionContenedor pagos={pagos} alVolver={volver} />;
    case 'exportar':
      return <ExportarContenedor alVolver={volver} />;
    case 'porDecidir':
      return (
        <PorDecidirContenedor
          alVolver={volver}
          {...(repositorio === undefined ? {} : { repositorioPerfil: repositorio })}
        />
      );
    case 'papelera':
      return <PapeleraContenedor alVolver={volver} {...conAhora} />;
    case 'ayuda':
      return <AyudaContenedor alVolver={volver} />;
    case undefined:
      break;
  }

  return (
    <PantallaPerfil
      perfil={perfil.data ?? null}
      correo={correo}
      eliminacionPendiente={pendiente.data ?? null}
      porDecidir={porDecidir}
      cargando={perfil.isPending}
      sincronizacion={sincronizacion}
      progreso={progresoEnBreve(semana.cuentas, t, i18n.language)}
      suscripcion={
        !pagos.disponible
          ? null
          : suscripcion.data === undefined
            ? 'sinSaber'
            : situacionDeAcceso(suscripcion.data)
      }
      enPapelera={enPapelera}
      alAbrir={abrir}
      alAbrirMiProceso={alAbrirMiProceso}
      {...conAhora}
    />
  );
}
