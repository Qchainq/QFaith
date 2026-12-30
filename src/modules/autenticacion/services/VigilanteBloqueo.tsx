// Vigila cuándo hay que bloquear, y tapa el contenido mientras tanto.
//
// Envuelve todo lo privado y hace tres cosas:
//
//   1. **Cuenta la inactividad.** Cada toque la reinicia; las teclas también,
//      desde `CampoTexto`. Al cumplirse el plazo, bloquea.
//
//   2. **Comprueba el plazo al volver a primer plano.** Con la aplicación en
//      segundo plano el sistema detiene los temporizadores, así que el rato
//      fuera hay que contarlo a la vuelta.
//
//   3. **Tapa el contenido en cuanto deja de estar en primer plano.** El
//      sistema hace una foto de la pantalla para el selector de aplicaciones,
//      y al volver hay un instante antes de saber si toca bloquear. En ninguno
//      de los dos momentos se puede ver un diario.
//
// ── Por qué el contenido se oculta y no se desmonta ───────────────────────
//
// Lo que alguien está escribiendo solo existe en su pantalla hasta que lo
// guarda. Desmontar al bloquear borraría media entrada del diario por haber
// atendido una llamada de un minuto. Las claves sí se borran de memoria.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, BackHandler, StyleSheet, View } from 'react-native';

import { useAjustes } from '@modules/perfil/hooks/usePerfil';
import { PantallaBase } from '@shared/components/PantallaBase';
import { ProveedorALaVista } from '@shared/navigation/atras';
import { sePuedePedirIdentificarse } from '@shared/services/keys/almacenSeguro';
import { registrarActividad, ultimaActividadMs } from '@shared/services/seguridad/actividad';
import {
  AJUSTES_BLOQUEO_POR_DEFECTO,
  guardarAjustesBloqueo,
  leerAjustesBloqueo,
} from '@shared/services/seguridad/ajustesBloqueo';
import { debeBloquear, tiempoRestanteMs } from '@shared/services/seguridad/bloqueoAutomatico';
import {
  alCambiarLaLectura,
  cargarLectura,
  plazoVigente,
} from '@shared/services/seguridad/lectura';

export interface PropsVigilanteBloqueo {
  readonly usuarioId: string;
  readonly bloqueada: boolean;
  /** Tiene que ser estable: de ella depende el temporizador. */
  readonly alBloquear: () => void;
  readonly children: ReactNode;
}

/**
 * El plazo que se aplica ahora mismo.
 *
 * Manda el de los ajustes en cuanto se conocen, y se apunta aparte porque el
 * próximo arranque lo necesita antes de saber si puede abrir la sesión. Hasta
 * entonces vale lo último que se apuntó.
 */
function usePlazoDeBloqueo(usuarioId: string): number {
  const { data } = useAjustes();
  const pedirAlAbrir = data?.bloqueoBiometrico;
  const segundosElegidos = data?.segundosBloqueo;
  const [segundosLocales, setSegundosLocales] = useState(
    AJUSTES_BLOQUEO_POR_DEFECTO.segundosDeEspera,
  );

  useEffect(() => {
    let vigente = true;
    void leerAjustesBloqueo(usuarioId).then((locales) => {
      if (vigente) setSegundosLocales(locales.segundosDeEspera);
    });
    return () => {
      vigente = false;
    };
  }, [usuarioId]);

  useEffect(() => {
    if (pedirAlAbrir === undefined || segundosElegidos === undefined) return;
    void guardarAjustesBloqueo(usuarioId, {
      pedirAlAbrir,
      segundosDeEspera: segundosElegidos,
      // Si no se puede guardar, sigue valiendo la copia anterior y se vuelve a
      // intentar la próxima vez que se carguen los ajustes.
    }).catch(() => undefined);
  }, [usuarioId, pedirAlAbrir, segundosElegidos]);

  return segundosElegidos ?? segundosLocales;
}

/**
 * Si el teléfono tiene con qué identificarse. Se vuelve a mirar cada vez que se regresa a la
 * aplicación: en medio ha podido ponerse un PIN, y entonces el plazo que ya hubiera pasado
 * cuenta y se bloquea en el acto.
 */
function useSePuedePedir(): boolean {
  const [sePuede, setSePuede] = useState(true);
  useEffect(() => {
    let vigente = true;
    const mirar = (): void => {
      void sePuedePedirIdentificarse().then((respuesta) => {
        if (vigente) setSePuede(respuesta);
      });
    };
    mirar();
    const suscripcion = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') mirar();
    });
    return () => {
      vigente = false;
      suscripcion.remove();
    };
  }, []);
  return sePuede;
}

export function VigilanteBloqueo({
  usuarioId,
  bloqueada,
  alBloquear,
  children,
}: PropsVigilanteBloqueo) {
  const { t } = useTranslation();
  const plazo = usePlazoDeBloqueo(usuarioId);
  // Sin nada que pedir, `0`: no se bloquea por inactividad.
  const segundosDeEspera = useSePuedePedir() ? plazo : 0;
  const [tapado, setTapado] = useState(false);

  // Abrir la sesión es usarla. Va antes que el temporizador: si no, tras
  // desbloquear se encontraría la actividad de antes y volvería a bloquear.
  useEffect(() => {
    if (!bloqueada) registrarActividad();
  }, [bloqueada]);

  const comprobar = useRef<() => void>(() => undefined);

  useEffect(() => {
    if (bloqueada) {
      comprobar.current = () => undefined;
      return;
    }

    let temporizador: ReturnType<typeof setTimeout> | undefined;
    comprobar.current = () => {
      clearTimeout(temporizador);
      const estado = {
        ultimaActividadMs: ultimaActividadMs(),
        segundosDeEspera: plazoVigente(segundosDeEspera),
      };
      const ahora = Date.now();
      if (debeBloquear(estado, ahora)) {
        alBloquear();
        return;
      }
      const restante = tiempoRestanteMs(estado, ahora);
      if (restante !== null) {
        temporizador = setTimeout(() => comprobar.current(), restante);
      }
    };
    comprobar.current();

    return () => clearTimeout(temporizador);
  }, [bloqueada, segundosDeEspera, alBloquear]);

  // Mientras se lee sin tocar la pantalla el plazo es otro: ver `lectura`.
  useEffect(() => void cargarLectura(usuarioId), [usuarioId]);
  useEffect(() => alCambiarLaLectura(() => comprobar.current()), []);

  // Bloqueada, «atrás» deja la aplicación. Sin esto llegaría a la navegación de
  // debajo, que cerraría lo que se estaba escribiendo sin que nadie lo viera.
  useEffect(() => {
    if (!bloqueada) return;
    const oyente = BackHandler.addEventListener('hardwareBackPress', () => {
      BackHandler.exitApp();
      return true;
    });
    return () => oyente.remove();
  }, [bloqueada]);

  useEffect(() => {
    const suscripcion = AppState.addEventListener('change', (estado) => {
      // Primero se decide si bloquear y después se destapa: al revés se vería
      // el contenido un instante.
      if (estado === 'active') comprobar.current();
      setTapado(estado !== 'active');
    });
    return () => suscripcion.remove();
  }, []);

  return (
    <View
      style={[styles.lleno, bloqueada ? styles.oculto : null]}
      accessibilityElementsHidden={bloqueada}
      importantForAccessibility={bloqueada ? 'no-hide-descendants' : 'auto'}
      testID="contenido-privado"
      // Se mira pasar el toque sin quedárselo: devolver `false` lo deja seguir
      // hasta el botón que se ha pulsado.
      onStartShouldSetResponderCapture={() => {
        registrarActividad();
        return false;
      }}
    >
      <ProveedorALaVista value={!bloqueada}>{children}</ProveedorALaVista>
      {tapado ? (
        <View style={StyleSheet.absoluteFill} testID="cortina-privacidad">
          <PantallaBase titulo={t('comun.marca')} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  lleno: { flex: 1 },
  oculto: { display: 'none' },
});
