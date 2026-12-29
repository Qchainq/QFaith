// Enrutado del arranque según la fase de la sesión.
//
// Cada fase tiene exactamente una pantalla. Concentrarlo aquí evita que cada
// pantalla decida por su cuenta a dónde ir, que es como aparecen los estados
// imposibles, como contenido visible antes de desbloquear.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PantallaAcceso, type ModoAcceso } from '@modules/autenticacion/screens/PantallaAcceso';
import { PantallaContrasenaOlvidada } from '@modules/autenticacion/screens/PantallaContrasenaOlvidada';
import { PantallaDesbloqueo } from '@modules/autenticacion/screens/PantallaDesbloqueo';
import {
  PantallaOnboarding,
  type PasoDeBienvenida,
} from '@modules/autenticacion/screens/PantallaOnboarding';
import { PantallaRestaurar } from '@modules/autenticacion/screens/PantallaRestaurar';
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
