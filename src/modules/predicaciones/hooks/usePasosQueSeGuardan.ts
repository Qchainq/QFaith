// Los pasos de una que se está mirando, que se corrigen ahí mismo y se guardan solos.
//
// Se guardan al marcar, al dejar una línea, cada poco mientras se escribe, al salir y
// cuando la aplicación deja de estar delante. Lo que no se pueda guardar se queda escrito y
// se dice; lo marcado vuelve a como estaba.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { sinVacios } from '@shared/components/ListaPorMarcar';
import { configuracion } from '@shared/constants/configuracion';
import { mensajeDeFallo } from '@shared/errores/fallos';

import {
  juntarPasos,
  sonLosMismos,
  trasNoGuardar,
  type CambioDePasos,
  type Pasos,
} from '../use-cases/pasos';

interface Estado {
  /** Lo que se ve, también a mitad de palabra. */
  readonly escritos: Pasos;
  /** Lo último que se mandó guardar. */
  readonly enviados: Pasos;
  /** Lo último que se sabe que hay guardado. */
  readonly guardados: Pasos;
  readonly enCamino: number;
  /** Algo de lo que está en camino no ha salido. */
  readonly falla: boolean;
  /** Clave de i18n de por qué no se guardó, mientras no se consiga. */
  readonly error: string | null;
}

export interface PasosQueSeGuardan {
  readonly pasos: Pasos;
  readonly error: string | null;
  /** No se ha podido guardar algo escrito, y al salir se perdería. */
  readonly sinGuardar: boolean;
  readonly alCambiar: (pasos: Pasos) => void;
  /** Guarda lo que falte. Devuelve si está todo a salvo; nunca lanza. */
  readonly asentar: () => Promise<boolean>;
  readonly descartar: () => void;
}

export function usePasosQueSeGuardan(
  guardados: Pasos,
  /** Devuelve los que quedan guardados. */
  alGuardar: (cambio: CambioDePasos) => Promise<Pasos>,
): PasosQueSeGuardan {
  const [estado, setEstado] = useState<Estado>({
    escritos: guardados,
    enviados: guardados,
    guardados,
    enCamino: 0,
    falla: false,
    error: null,
  });
  // Marcar dos seguidos llega antes de que se vuelva a pintar.
  const ultimo = useRef(estado);
  const guardar = useRef(alGuardar);
  const ultimaSalida = useRef<Promise<boolean>>(Promise.resolve(true));
  const reloj = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    guardar.current = alGuardar;
  }, [alGuardar]);

  const poner = useCallback((cambio: Partial<Estado>): void => {
    ultimo.current = { ...ultimo.current, ...cambio };
    setEstado(ultimo.current);
  }, []);

  /** Ya no queda nada en camino: lo de aquí se junta con lo que hay. */
  const alLlegar = useCallback((): void => {
    const { escritos, enviados, guardados: hay, falla, enCamino } = ultimo.current;
    if (enCamino > 0) return;
    const quedan = falla
      ? trasNoGuardar(hay, escritos)
      : juntarPasos({ antes: enviados, ahora: escritos }, hay);
    poner({ escritos: quedan, enviados: hay, falla: false });
  }, [poner]);

  useEffect(() => {
    if (ultimo.current.guardados === guardados) return;
    poner({ guardados });
    alLlegar();
  }, [guardados, poner, alLlegar]);

  const asentar = useCallback((): Promise<boolean> => {
    if (reloj.current !== null) clearTimeout(reloj.current);
    reloj.current = null;
    const { escritos, enviados: antes, enCamino } = ultimo.current;
    const ahora = sinVacios(escritos);
    if (sonLosMismos(antes, ahora)) {
      return enCamino === 0 ? Promise.resolve(true) : ultimaSalida.current;
    }
    const soloMarcas = ahora.every(({ texto }) => antes.some((otro) => otro.texto === texto));
    poner({ enviados: ahora, enCamino: enCamino + 1 });
    const salida = guardar.current({ antes, ahora }).then(
      (hay) => {
        const { enCamino: habia, falla, error } = ultimo.current;
        poner({ guardados: hay, enCamino: habia - 1, error: falla ? error : null });
        alLlegar();
        return ultimo.current.error === null;
      },
      (causa: unknown) => {
        poner({
          enCamino: ultimo.current.enCamino - 1,
          falla: true,
          error: mensajeDeFallo(causa, soloMarcas ? 'errores.cambio' : 'errores.guardar'),
        });
        alLlegar();
        return false;
      },
    );
    ultimaSalida.current = salida;
    return salida;
  }, [alLlegar, poner]);

  const descartar = useCallback((): void => {
    if (reloj.current !== null) clearTimeout(reloj.current);
    reloj.current = null;
    const { guardados: hay } = ultimo.current;
    poner({ escritos: hay, enviados: hay, falla: false, error: null });
  }, [poner]);

  useEffect(() => {
    const suscripcion = AppState.addEventListener('change', (cual) => {
      if (cual !== 'active') void asentar();
    });
    return () => {
      suscripcion.remove();
      void asentar();
    };
  }, [asentar]);

  const { escritos, enviados, error } = estado;
  /** Se cambió lo que se veía, y puede que por debajo haya cambiado algo más. */
  const alCambiar = (cambiados: Pasos): void => {
    const cambio = { antes: escritos, ahora: cambiados };
    poner({ escritos: juntarPasos(cambio, ultimo.current.escritos) });
    reloj.current ??= setTimeout(() => void asentar(), configuracion.borradores.esperaMs);
  };
  return {
    pasos: escritos,
    error,
    sinGuardar: error !== null && !sonLosMismos(enviados, sinVacios(escritos)),
    alCambiar,
    asentar,
    descartar,
  };
}
