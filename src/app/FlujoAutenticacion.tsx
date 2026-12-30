// Enrutado del arranque según la fase de la sesión.
//
// Cada fase tiene exactamente una pantalla. Concentrarlo aquí evita que cada
// pantalla decida por su cuenta a dónde ir, que es como aparecen los estados
// imposibles, como contenido visible antes de desbloquear.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PantallaAcceso, type ModoAcceso } from '@modules/autenticacion/screens/PantallaAcceso';
import { PantallaConfirmarCorreo } from '@modules/autenticacion/screens/PantallaConfirmarCorreo';
import { PantallaContrasenaOlvidada } from '@modules/autenticacion/screens/PantallaContrasenaOlvidada';
import { PantallaElegirContrasena } from '@modules/autenticacion/screens/PantallaElegirContrasena';
import { PantallaEscribirContrasena } from '@modules/autenticacion/screens/PantallaEscribirContrasena';
import { PantallaDesbloqueo } from '@modules/autenticacion/screens/PantallaDesbloqueo';
import {
  PantallaOnboarding,
  type PasoDeBienvenida,
} from '@modules/autenticacion/screens/PantallaOnboarding';
import { PantallaRestaurar } from '@modules/autenticacion/screens/PantallaRestaurar';
import type { ConfirmarCorreo } from '@modules/autenticacion/use-cases/accesoACuenta';
import type { Puerta } from '@modules/autenticacion/use-cases/entrarPorPuerta';
import type {
  PasoTrasContrasena,
  RecuperacionDeContrasena,
} from '@modules/autenticacion/use-cases/recuperarContrasena';
import type { Credenciales } from '@modules/autenticacion/use-cases/validacion';
import { useEstadoSesion } from '@shared/state/estadoSesion';

import { PantallaDeEspera } from './PantallaDeEspera';

export interface AccionesAutenticacion {
  readonly modo: ModoAcceso;
  readonly cargando: boolean;
  readonly errorGeneral?: string;
  readonly aviso?: string;
  readonly alEnviarCredenciales: (credenciales: Credenciales) => void;
  readonly alCambiarModo: () => void;
  /** Desde la bienvenida ya se elige si crear una cuenta o entrar. */
  readonly alElegirModo: (modo: ModoAcceso) => void;
  /** El último que se escribió o el de la sesión, para no volver a pedirlo. */
  readonly correoEscrito: string;
  readonly alOlvidarContrasena: (correo: string) => void;
  readonly crearRecuperacion: () => RecuperacionDeContrasena;
  readonly alRecuperarContrasena: (paso: PasoTrasContrasena) => void;
  /** Con qué más se puede entrar, además del correo. */
  readonly puertas: readonly Puerta[];
  readonly entrandoPor: Puerta | null;
  readonly alEntrarPorPuerta: (puerta: Puerta) => void;
  /** El correo de la cuenta que se acaba de crear, mientras falta su código. */
  readonly correoSinConfirmar: Pick<ConfirmarCorreo, 'correo' | 'enviado'> | null;
  readonly alConfirmarCorreo: (codigo: string) => Promise<void>;
  readonly alDecirQueYaEstaConfirmado: () => Promise<void>;
  readonly alPedirOtroCodigo: () => Promise<void>;
  /** A la pantalla de crear la cuenta, si el correo no era ese, o a la de entrar. */
  readonly alDejarDeConfirmar: (modo: ModoAcceso) => void;
  /** Quién es, según Google o Apple, mientras falta la contraseña. */
  readonly identificado: { readonly puerta: Puerta; readonly correo: string } | null;
  readonly alDarContrasena: (contrasena: string) => Promise<void>;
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
  const irAOnboarding = useEstadoSesion((estado) => estado.irAOnboarding);
  // Quien vuelve atrás desde la cuenta encuentra el paso que dejó.
  const [paso, setPaso] = useState<PasoDeBienvenida>(0);

  // Lo que necesita esa fase no está. No debería pasar, y si pasa se empieza por entrar: una
  // pantalla vacía, sin un botón, obligaría a cerrar la aplicación.
  const faltaSuPaso =
    fase === 'confirmandoCorreo'
      ? acciones.correoSinConfirmar === null
      : (fase === 'eligiendoContrasena' || fase === 'escribiendoContrasena') &&
        acciones.identificado === null;
  useEffect(() => {
    // Si mientras se pintaba ha cambiado la fase, ya no hay nada que arreglar.
    if (faltaSuPaso && useEstadoSesion.getState().fase === fase) irASinSesion();
  }, [faltaSuPaso, fase, irASinSesion]);

  switch (fase) {
    case 'comprobando':
      return <PantallaDeEspera mensaje={t('comun.cargando')} />;

    case 'onboarding':
      return (
        <PantallaOnboarding
          paso={paso}
          alCambiarPaso={setPaso}
          alTerminar={(modo) => {
            acciones.alElegirModo(modo);
            irASinSesion();
          }}
        />
      );

    case 'sinSesion':
      return (
        <PantallaAcceso
          // Otra pantalla, y no la misma con otro título: lo escrito en una no es de la otra.
          key={acciones.modo}
          modo={acciones.modo}
          correoInicial={acciones.correoEscrito}
          cargando={acciones.cargando}
          {...(acciones.errorGeneral === undefined ? {} : { errorGeneral: acciones.errorGeneral })}
          {...(acciones.aviso === undefined ? {} : { aviso: acciones.aviso })}
          alEnviar={acciones.alEnviarCredenciales}
          alCambiarModo={acciones.alCambiarModo}
          alVolver={irAOnboarding}
          alOlvidarContrasena={acciones.alOlvidarContrasena}
          puertas={acciones.puertas}
          entrandoPor={acciones.entrandoPor}
          alEntrarPorPuerta={acciones.alEntrarPorPuerta}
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
      return <PantallaDeEspera mensaje={t('seguridad.generandoClaves')} />;

    case 'confirmandoCorreo': {
      const { correoSinConfirmar } = acciones;
      return correoSinConfirmar === null ? null : (
        <PantallaConfirmarCorreo
          correo={correoSinConfirmar.correo}
          enviado={correoSinConfirmar.enviado}
          alConfirmar={acciones.alConfirmarCorreo}
          alDecirQueYaEsta={acciones.alDecirQueYaEstaConfirmado}
          alPedirOtro={acciones.alPedirOtroCodigo}
          alCorregirCorreo={() => acciones.alDejarDeConfirmar('registro')}
          alOlvidarContrasena={() => acciones.alOlvidarContrasena(correoSinConfirmar.correo)}
          // Ya tiene cuenta: lo que le toca es entrar.
          alVolver={() => acciones.alDejarDeConfirmar('inicioSesion')}
        />
      );
    }

    case 'eligiendoContrasena':
      return acciones.identificado === null ? null : (
        <PantallaElegirContrasena
          {...acciones.identificado}
          alElegir={acciones.alDarContrasena}
          alDejarlo={() => void acciones.alCerrarSesion()}
        />
      );

    case 'escribiendoContrasena': {
      const { identificado } = acciones;
      return identificado === null ? null : (
        <PantallaEscribirContrasena
          {...identificado}
          alAbrir={acciones.alDarContrasena}
          alNoRecordarla={() => acciones.alOlvidarContrasena(identificado.correo)}
          alDejarlo={() => void acciones.alCerrarSesion()}
        />
      );
    }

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
