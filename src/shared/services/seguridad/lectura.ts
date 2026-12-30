// Que el teléfono no se apague ni se bloquee mientras se lee.
//
// Quien predica con el bosquejo delante, o lee un capítulo en voz alta, pasa minutos sin
// tocar la pantalla. Con el plazo de siempre se encuentra pidiendo la huella a mitad de una
// frase, y acaba quitando el bloqueo entero.
//
// **Lo elige cada uno, y de entrada está apagado.** Y no quita el bloqueo: mientras se lee
// se espera una hora desde el último toque, y solo entonces. Al salir de la lectura, al ir a
// otra pestaña o al dejar la aplicación, vuelve a contar el plazo que hubiera.
import * as AlmacenSeguro from 'expo-secure-store';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';

import { useALaVista } from '@shared/navigation/atras';
import { useEstaDelante } from '@shared/navigation/delante';

import { registrarActividad, ultimaActividadMs } from './actividad';
import { debeBloquear, MAXIMO_SEGUNDOS } from './bloqueoAutomatico';

const CLAVE = 'qfaith.lectura';
const OPCIONES = {
  keychainAccessible: AlmacenSeguro.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
} as const;
const ETIQUETA = 'lectura';
/** Cada cuánto se mira si ya pasó la hora sin tocarla. */
const SE_MIRA_CADA_MS = 60_000;

interface EstadoLectura {
  readonly usuarioId: string | null;
  /** Lo que ha elegido esta persona en este teléfono. */
  readonly sinApagarse: boolean;
  /** Ahora mismo hay algo delante que se está leyendo así. */
  readonly leyendo: boolean;
}

export const useEstadoLectura = create<EstadoLectura>(() => ({
  usuarioId: null,
  sinApagarse: false,
  leyendo: false,
}));

/** Lo que eligió esta cuenta en este teléfono. Ante cualquier duda, que se bloquee. */
export async function cargarLectura(usuarioId: string): Promise<void> {
  const { setState } = useEstadoLectura;
  setState({ usuarioId, sinApagarse: false });
  let sinApagarse = false;
  try {
    const guardado = JSON.parse(
      (await AlmacenSeguro.getItemAsync(CLAVE, OPCIONES)) ?? '{}',
    ) as Record<string, unknown>;
    sinApagarse = guardado.usuarioId === usuarioId && guardado.sinApagarse === true;
  } catch {
    // Como si no se hubiera elegido nada.
  }
  // Mientras se leía ha podido entrar otra cuenta.
  setState((estado) => (estado.usuarioId === usuarioId ? { sinApagarse } : estado));
}

function elegir(sinApagarse: boolean): void {
  const { usuarioId } = useEstadoLectura.getState();
  useEstadoLectura.setState({ sinApagarse });
  // Si no se puede guardar, vale hasta que se cierre la aplicación.
  void AlmacenSeguro.setItemAsync(
    CLAVE,
    JSON.stringify({ usuarioId, sinApagarse }),
    OPCIONES,
  ).catch(() => undefined);
}

/** Si se ha elegido, y cómo cambiarlo. */
export const useSinApagarse = (): readonly [boolean, (sinApagarse: boolean) => void] => [
  useEstadoLectura(({ sinApagarse }) => sinApagarse),
  elegir,
];

/**
 * El plazo que cuenta en este momento: el elegido, o una hora si se está leyendo.
 *
 * `0` es no bloquear, y así se queda.
 */
export function plazoVigente(segundosDeEspera: number): number {
  if (segundosDeEspera <= 0 || !useEstadoLectura.getState().leyendo) return segundosDeEspera;
  return Math.max(segundosDeEspera, MAXIMO_SEGUNDOS);
}

/** Avisa cuando se empieza o se deja de leer: el plazo es otro. */
export const alCambiarLaLectura = (avisar: () => void): (() => void) =>
  useEstadoLectura.subscribe((ahora, antes) => {
    if (ahora.leyendo !== antes.leyendo) avisar();
  });

/** Mientras `seLee` y la pantalla esté delante, no se apaga ni se bloquea, si así se eligió. */
export function useMientrasSeLee(seLee: boolean): void {
  const [sinApagarse] = useSinApagarse();
  const delante = useEstaDelante();
  // Bloqueada, las pantallas siguen montadas debajo.
  const aLaVista = useALaVista();
  const toca = seLee && sinApagarse && delante && aLaVista;

  useEffect(() => {
    if (!toca) return undefined;
    let encendida = false;
    const encender = (que: boolean): void => {
      if (que === encendida) return;
      encendida = que;
      // Donde no se pueda, la pantalla se apaga como siempre.
      void (que ? activateKeepAwakeAsync(ETIQUETA) : deactivateKeepAwake(ETIQUETA)).catch(
        () => undefined,
      );
    };
    // Con una hora sin que nadie la toque, que se apague: también en quien no usa bloqueo.
    const mirar = (): void =>
      encender(
        !debeBloquear(
          { ultimaActividadMs: ultimaActividadMs(), segundosDeEspera: MAXIMO_SEGUNDOS },
          Date.now(),
        ),
      );
    let reloj: ReturnType<typeof setInterval> | undefined;
    const empezar = (): void => {
      if (reloj !== undefined) return;
      reloj = setInterval(mirar, SE_MIRA_CADA_MS);
      mirar();
      useEstadoLectura.setState({ leyendo: true });
    };
    const dejar = (): void => {
      if (reloj === undefined) return;
      clearInterval(reloj);
      reloj = undefined;
      encender(false);
      // Hasta ahora se estaba usando: el plazo de siempre cuenta desde aquí.
      registrarActividad();
      useEstadoLectura.setState({ leyendo: false });
    };
    empezar();
    const suscripcion = AppState.addEventListener('change', (estado) => {
      // Al volver, quien vigila el bloqueo se apuntó antes que esto y ya ha mirado, con el
      // plazo de siempre, si el rato fuera fue demasiado.
      if (estado === 'active') empezar();
      else dejar();
    });
    return () => {
      suscripcion.remove();
      dejar();
    };
  }, [toca]);
}
