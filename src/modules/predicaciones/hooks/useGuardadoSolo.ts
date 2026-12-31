// Lo que se escribe en una parada del taller, que se guarda solo.
//
// Se guarda al parar de escribir, al dejar un campo, al salir y cuando la aplicación deja de
// estar delante. De una en una: la siguiente sale cuando se sabe cómo quedó la anterior.
//
// Si no se puede guardar, lo escrito se queda en pantalla, se dice por qué y se deja un
// borrador cifrado: al volver a abrir la parada está ahí, y se intenta otra vez.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import type { LecturaBorrador } from '@modules/borradores/models/borrador';
import { configuracion } from '@shared/constants/configuracion';
import { mensajeDeFallo } from '@shared/errores/fallos';
import { esLoMismo } from '@shared/services/contenido/juntar';

import type { Taller } from '../models/predicacion';
import { juntarPartes, sinLoVacio } from '../use-cases/taller';

/** Quien escribe sin parar también guarda, cada tanto. */
const ESPERAS_COMO_MUCHO = 8;

/** Para decirlo sin molestar: «Guardando…», «Guardado». */
export type EstadoDelGuardado =
  /** Está todo guardado, y no se ha tocado nada. */
  | 'quieto'
  | 'escribiendo'
  | 'guardando'
  /** Se ha guardado algo desde que se abrió. */
  | 'guardado'
  /** No se ha podido. Lo escrito sigue en pantalla. */
  | 'fallo';

export interface GuardadoSolo<V> {
  /** Lo que se ve, también a mitad de palabra. */
  readonly valores: V;
  readonly cambiar: (cambio: Partial<V> | ((ahora: V) => Partial<V>)) => void;
  readonly estado: EstadoDelGuardado;
  /** Clave de i18n de por qué no se guardó, mientras no se consiga. */
  readonly error: string | null;
  /** Hay algo escrito que no se ha podido guardar. */
  readonly sinGuardar: boolean;
  /** Lo que se ve viene de la vez anterior, que no se pudo guardar. */
  readonly recuperado: boolean;
  /** Guarda ya lo que falte. Devuelve si está todo a salvo; nunca lanza. */
  readonly asentar: () => Promise<boolean>;
  /** Deja lo que hay guardado y olvida lo demás. */
  readonly descartar: () => void;
}

/** El borrador de lo que no se pudo guardar. Ninguna de las tres falla. */
export interface PorSiAcaso<V> {
  readonly leer: () => Promise<LecturaBorrador<Partial<V>>>;
  readonly anotar: (escrito: { readonly partida: V; readonly valores: V }) => Promise<void>;
  readonly quitar: () => Promise<void>;
}

/** Campo a campo: lo de `cambiado` donde `escritas` no es lo que había, y si no, lo que hay. */
const partidaDe = <V extends object>(
  escritas: V,
  { habia, cambiado, hay }: { readonly habia: V; readonly cambiado: V; readonly hay: V },
): V =>
  Object.fromEntries(
    (Object.keys(hay) as (keyof V)[]).map((campo) => [
      campo,
      (esLoMismo(escritas[campo], habia[campo]) ? hay : cambiado)[campo],
    ]),
  ) as V;

interface Situacion<V> {
  readonly escritas: V;
  /** Lo último que se sabe que hay guardado. */
  readonly guardadas: V;
  /**
   * De dónde partía lo que se ha escrito. Es lo guardado, menos en lo que se estaba
   * cambiando cuando llegó otra cosa: ahí hace falta lo de antes, para no pisar lo que llegó
   * creyendo que ya se había visto.
   */
  readonly partida: V;
  readonly estado: EstadoDelGuardado;
  readonly error: string | null;
  readonly recuperado: boolean;
}

export function useGuardadoSolo<V extends Partial<Taller>>(
  guardadas: V,
  /**
   * Devuelve cómo queda lo guardado. Lanza si no se puede; si aun así ha podido guardar una
   * parte, antes llama a `soloEsto` con lo que ha quedado.
   */
  alGuardar: (
    cambio: { readonly antes: V; readonly ahora: V },
    soloEsto: (hay: V) => void,
  ) => Promise<V>,
  porSiAcaso: PorSiAcaso<V>,
): GuardadoSolo<V> {
  const [situacion, setSituacion] = useState<Situacion<V>>({
    escritas: guardadas,
    guardadas,
    partida: guardadas,
    estado: 'quieto',
    error: null,
    recuperado: false,
  });
  // Dos cambios seguidos llegan antes de que se vuelva a pintar.
  const ultima = useRef(situacion);
  const acciones = useRef({ alGuardar, porSiAcaso });
  useEffect(() => {
    acciones.current = { alGuardar, porSiAcaso };
  }, [alGuardar, porSiAcaso]);
  const enCurso = useRef<Promise<boolean> | null>(null);
  const reloj = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Desde cuándo hay algo escrito que no se ha mandado guardar. */
  const espera = useRef<number | null>(null);
  const hayBorrador = useRef(false);

  const poner = useCallback((cambio: Partial<Situacion<V>>): void => {
    ultima.current = { ...ultima.current, ...cambio };
    setSituacion(ultima.current);
  }, []);

  const pararReloj = useCallback((): void => {
    if (reloj.current !== null) clearTimeout(reloj.current);
    reloj.current = null;
    espera.current = null;
  }, []);

  const olvidarBorrador = useCallback((): void => {
    if (!hayBorrador.current) return;
    hayBorrador.current = false;
    void acciones.current.porSiAcaso.quitar();
  }, []);

  const asentar = useCallback(async (): Promise<boolean> => {
    pararReloj();
    if (enCurso.current !== null) {
      const deAntes = ultima.current.escritas;
      const bien = await enCurso.current;
      // Lo mismo que acaba de fallar no se intenta otra vez.
      if (!bien && ultima.current.escritas === deAntes) return false;
      return asentar();
    }
    const { escritas, partida: antes } = ultima.current;
    const ahora = sinLoVacio(escritas);
    if (esLoMismo(ahora, ultima.current.guardadas)) {
      if (ultima.current.error !== null) poner({ error: null, estado: 'guardado' });
      olvidarBorrador();
      return true;
    }
    poner({ estado: 'guardando' });
    const soloEsto = (hay: V): void => poner({ guardadas: hay, partida: hay });
    const salida = acciones.current.alGuardar({ antes, ahora }, soloEsto).then(
      (hay) => {
        // Mientras se guardaba se ha podido seguir escribiendo.
        const quedan = juntarPartes({ antes: ahora, ahora: ultima.current.escritas }, hay);
        const quedaAlgo = !esLoMismo(sinLoVacio(quedan), hay);
        poner({
          escritas: quedan,
          guardadas: hay,
          partida: hay,
          estado: quedaAlgo ? 'escribiendo' : 'guardado',
          error: null,
        });
        olvidarBorrador();
        return true;
      },
      (causa: unknown) => {
        poner({ estado: 'fallo', error: mensajeDeFallo(causa, 'errores.guardar') });
        hayBorrador.current = true;
        void acciones.current.porSiAcaso.anotar({
          partida: ultima.current.partida,
          valores: sinLoVacio(ultima.current.escritas),
        });
        return false;
      },
    );
    enCurso.current = salida;
    const bien = await salida;
    enCurso.current = null;
    return bien;
  }, [olvidarBorrador, pararReloj, poner]);

  const esperarYGuardar = useCallback((): void => {
    const ahora = Date.now();
    espera.current ??= ahora;
    if (reloj.current !== null) clearTimeout(reloj.current);
    const { esperaMs } = configuracion.borradores;
    const loQueQueda = espera.current + esperaMs * ESPERAS_COMO_MUCHO - ahora;
    reloj.current = setTimeout(() => void asentar(), Math.max(0, Math.min(esperaMs, loQueQueda)));
  }, [asentar]);

  const cambiar = useCallback(
    (cambio: Partial<V> | ((ahora: V) => Partial<V>)): void => {
      const { escritas } = ultima.current;
      const partes = typeof cambio === 'function' ? cambio(escritas) : cambio;
      poner({ escritas: { ...escritas, ...partes }, estado: 'escribiendo' });
      esperarYGuardar();
    },
    [esperarYGuardar, poner],
  );

  // Lo guardado ha cambiado por debajo: ha llegado algo de otro teléfono, o lo ha cambiado
  // otra pantalla. Lo que aquí no se ha tocado se ve como esté.
  useEffect(() => {
    const { guardadas: habia, partida, escritas } = ultima.current;
    if (esLoMismo(habia, guardadas)) return;
    poner({
      guardadas,
      partida: partidaDe(sinLoVacio(escritas), { habia, cambiado: partida, hay: guardadas }),
      escritas: juntarPartes({ antes: habia, ahora: escritas }, guardadas),
    });
  }, [guardadas, poner]);

  // Lo que no se pudo guardar la vez anterior.
  useEffect(() => {
    let sigue = true;
    void acciones.current.porSiAcaso.leer().then(({ contenido }) => {
      if (!sigue || contenido === null) return;
      hayBorrador.current = true;
      const { escritas, guardadas: hay } = ultima.current;
      const habia = { ...hay, ...contenido.partida };
      const deEntonces = { ...hay, ...contenido.valores };
      poner({
        escritas: juntarPartes({ antes: habia, ahora: deEntonces }, escritas),
        partida: partidaDe(deEntonces, { habia, cambiado: habia, hay }),
        recuperado: true,
      });
      void asentar();
    });
    return () => {
      sigue = false;
    };
  }, [asentar, poner]);

  useEffect(() => {
    const suscripcion = AppState.addEventListener('change', (cual) => {
      if (cual !== 'active') void asentar();
    });
    return () => {
      suscripcion.remove();
      void asentar();
    };
  }, [asentar]);

  const descartar = useCallback((): void => {
    pararReloj();
    const { guardadas: hay } = ultima.current;
    poner({ escritas: hay, partida: hay, estado: 'quieto', error: null, recuperado: false });
    olvidarBorrador();
  }, [olvidarBorrador, pararReloj, poner]);

  const { escritas, estado, error, recuperado } = situacion;
  return {
    valores: escritas,
    cambiar,
    estado,
    error,
    sinGuardar: error !== null,
    recuperado,
    asentar,
    descartar,
  };
}
