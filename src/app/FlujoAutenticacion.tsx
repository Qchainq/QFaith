// Enrutado del arranque según la fase de la sesión.
//
// Cada fase tiene exactamente una pantalla. Concentrarlo aquí evita que cada
// pantalla decida por su cuenta a dónde ir, que es como aparecen los estados
// imposibles, como contenido visible antes de desbloquear.
import { useTranslation } from 'react-i18next';

import { PantallaAcceso, type ModoAcceso } from '@modules/autenticacion/screens/PantallaAcceso';
import { PantallaContrasenaOlvidada } from '@modules/autenticacion/screens/PantallaContrasenaOlvidada';
import { PantallaDesbloqueo } from '@modules/autenticacion/screens/PantallaDesbloqueo';
import { PantallaOnboarding } from '@modules/autenticacion/screens/PantallaOnboarding';
import { PantallaRestaurar } from '@modules/autenticacion/screens/PantallaRestaurar';
import type {
  PasoTrasContrasena,
  RecuperacionDeContrasena,
} from '@modules/autenticacion/use-cases/recuperarContrasena';
import type { Credenciales } from '@modules/autenticacion/use-cases/validacion';
import { PantallaBase } from '@shared/components/PantallaBase';
import { useEstadoSesion } from '@shared/state/estadoSesion';

export interface AccionesAutenticacion {
  readonly modo: ModoAcceso;
  readonly cargando: boolean;
  readonly errorGeneral?: string;
  readonly aviso?: string;
  readonly alEnviarCredenciales: (credenciales: Credenciales) => void;
  readonly alCambiarModo: () => void;
  /** El último que se escribió o el de la sesión, para no volver a pedirlo. */
  readonly correoEscrito: string;
  readonly alOlvidarContrasena: (correo: string) => void;
  readonly crearRecuperacion: () => RecuperacionDeContrasena;
  readonly alRecuperarContrasena: (paso: PasoTrasContrasena) => void;
  readonly alAbrirConAnterior: (contrasena: string) => Promise<void>;
  readonly alEmpezarDeNuevo: () => Promise<void>;
  readonly alDejarDeRestaurar: () => void;
  readonly alDesbloquear: () => Promise<boolean>;
  /** Cierra la sesión de verdad: servidor y claves, no solo la pantalla. */
  readonly alCerrarSesion: () => Promise<void>;
}

export function FlujoAutenticacion({ acciones }: { readonly acciones: AccionesAutenticacion }) {
  const { t } = useTranslation();
  const fase = useEstadoSesion((estado) => estado.fase);
  const irASinSesion = useEstadoSesion((estado) => estado.irASinSesion);

  switch (fase) {
    case 'comprobando':
      return <PantallaBase titulo={t('comun.marca')} mensajeCargando={t('comun.cargando')} />;

    case 'onboarding':
      return <PantallaOnboarding alTerminar={irASinSesion} />;

    case 'sinSesion':
      return (
        <PantallaAcceso
          modo={acciones.modo}
          correoInicial={acciones.correoEscrito}
          cargando={acciones.cargando}
          {...(acciones.errorGeneral === undefined ? {} : { errorGeneral: acciones.errorGeneral })}
          {...(acciones.aviso === undefined ? {} : { aviso: acciones.aviso })}
          alEnviar={acciones.alEnviarCredenciales}
          alCambiarModo={acciones.alCambiarModo}
          alOlvidarContrasena={acciones.alOlvidarContrasena}
        />
      );

    case 'contrasenaOlvidada':
      return (
        <PantallaContrasenaOlvidada
          correoInicial={acciones.correoEscrito}
          crearRecuperacion={acciones.crearRecuperacion}
          alTerminar={acciones.alRecuperarContrasena}
          alVolver={irASinSesion}
        />
      );

    case 'preparandoCuenta':
      return (
        <PantallaBase titulo={t('comun.marca')} mensajeCargando={t('seguridad.generandoClaves')} />
      );

    case 'restaurando':
      return (
        <PantallaRestaurar
          alAbrir={acciones.alAbrirConAnterior}
          alEmpezarDeNuevo={acciones.alEmpezarDeNuevo}
          alCancelar={acciones.alDejarDeRestaurar}
        />
      );

    case 'bloqueada':
      return (
        <PantallaDesbloqueo
          alDesbloquear={acciones.alDesbloquear}
          alCerrarSesion={acciones.alCerrarSesion}
        />
      );

    case 'lista':
      return null;
  }
}
