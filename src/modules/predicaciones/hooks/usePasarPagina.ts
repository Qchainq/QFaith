// Pasar de una parte a otra sin mirar dónde se toca.
//
// Vale tocar en cualquier sitio de la mitad derecha, o deslizar. Lo que no cabe entero en la
// pantalla pasa primero por dentro: no se salta nada que no se haya visto.
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  PanResponder,
  type GestureResponderEvent,
  type GestureResponderHandlers,
  type ScrollView,
} from 'react-native';

import { espaciado } from '@shared/theme/tokens';
import { useMovimientoReducido } from '@shared/theme/useMovimientoReducido';

/** Con nervios se toca dos veces: el segundo toque no puede llevarse otra parte. */
const SIN_REPETIR_MS = 350;
/** Menos es haber apoyado el dedo, o ir bajando por el texto. */
const TIRON = 28;
/** Lo que se deja libre debajo de lo escrito. No verlo no es que quede algo por leer. */
export const DEBAJO_DE_LO_ESCRITO = espaciado.lg;

export interface PropsDelCuerpo {
  readonly ref: (cuerpo: ScrollView | null) => void;
  readonly onLayout: (evento: { nativeEvent: { layout: { height: number } } }) => void;
  readonly onContentSizeChange: (ancho: number, alto: number) => void;
  readonly onScroll: (evento: { nativeEvent: { contentOffset: { y: number } } }) => void;
}

export interface PasarPagina {
  /** Hay más debajo, en esta misma parte. */
  readonly quedaDebajo: boolean;
  /** Se ha bajado dentro de esta parte: «atrás» sube antes de cambiar. */
  readonly quedaEncima: boolean;
  readonly alante: () => void;
  readonly atras: () => void;
  /** Directo a una, desde su principio. */
  readonly irA: (id: string) => void;
  /** Para lo que se toca y se desliza. */
  readonly gestos: GestureResponderHandlers;
  readonly alTocar: (evento: GestureResponderEvent) => void;
  /** Para lo que se desplaza, que se monta de nuevo en cada parte: `key` es su id. */
  readonly cuerpo: PropsDelCuerpo;
}

export interface LoQueSePasa {
  readonly ids: readonly string[];
  /** La que se tiene delante. */
  readonly id: string;
  readonly alPasar: (id: string) => void;
  readonly ancho: number;
  /** Lo que se repite al bajar, para no perder el renglón. */
  readonly solape: number;
}

export function usePasarPagina({ ids, id, alPasar, ancho, solape }: LoQueSePasa): PasarPagina {
  const quieto = useMovimientoReducido();
  const [quedaDebajo, setQuedaDebajo] = useState(false);
  const [quedaEncima, setQuedaEncima] = useState(false);
  const conLector = useRef(false);
  useEffect(() => {
    const poner = (puesto: boolean): void => void (conLector.current = puesto);
    void AccessibilityInfo.isScreenReaderEnabled().then(poner);
    const suscripcion = AccessibilityInfo.addEventListener('screenReaderChanged', poner);
    return () => suscripcion.remove();
  }, []);

  const lista = useRef<ScrollView | null>(null);
  const medida = useRef({ y: 0, seVe: 0, mide: 0 });
  /** Por dónde se iba en cada una: pasar sin querer y volver no hace perder el sitio. */
  const sitios = useRef(new Map<string, number>());
  const porColocar = useRef(0);
  const ultimoToque = useRef(0);

  const mirar = useCallback((): void => {
    const { y, seVe, mide } = medida.current;
    setQuedaDebajo(seVe > 0 && mide - (y + seVe) > DEBAJO_DE_LO_ESCRITO);
    setQuedaEncima(seVe > 0 && y > DEBAJO_DE_LO_ESCRITO);
  }, []);

  const pasarA = (otra: string | undefined, y: number): void => {
    if (otra === undefined) return;
    sitios.current.set(id, medida.current.y);
    porColocar.current = y;
    medida.current = { y: 0, seVe: medida.current.seVe, mide: 0 };
    setQuedaDebajo(false);
    setQuedaEncima(false);
    alPasar(otra);
  };

  const mover = (hacia: 1 | -1): void => {
    const { y, seVe, mide } = medida.current;
    const paso = Math.max(seVe - solape, seVe / 2);
    const otra = ids[ids.indexOf(id) + hacia];
    // Quien escucha la pantalla ya la ha oído entera: para él, pasar es pasar, si hay a dónde.
    if (seVe > 0 && (!conLector.current || otra === undefined)) {
      const hasta = Math.max(0, Math.min(y + paso * hacia, mide - seVe));
      if (Math.abs(hasta - y) > DEBAJO_DE_LO_ESCRITO) {
        medida.current = { ...medida.current, y: hasta };
        lista.current?.scrollTo({ y: hasta, animated: !quieto });
        mirar();
        return;
      }
    }
    pasarA(otra, otra === undefined ? 0 : (sitios.current.get(otra) ?? 0));
  };

  const deUnToque = (hacia: 1 | -1): void => {
    const ahora = Date.now();
    if (Math.abs(ahora - ultimoToque.current) < SIN_REPETIR_MS) return;
    ultimoToque.current = ahora;
    mover(hacia);
  };

  // El gesto se crea una vez, y lo que hace cambia en cada parte.
  const actual = useRef(deUnToque);
  useEffect(() => {
    actual.current = deUnToque;
  });
  const [gesto] = useState(() =>
    PanResponder.create({
      // Se lo quita a lo que se desplaza solo si va claramente de lado.
      onMoveShouldSetPanResponderCapture: (_evento, { dx, dy, numberActiveTouches }) =>
        numberActiveTouches === 1 && Math.abs(dx) > TIRON && Math.abs(dx) > Math.abs(dy) * 2,
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (_evento, { dx }) => {
        if (Math.abs(dx) > TIRON) actual.current(dx < 0 ? 1 : -1);
      },
    }),
  );

  const ref = useCallback((cuerpo: ScrollView | null): void => void (lista.current = cuerpo), []);
  return {
    quedaDebajo,
    quedaEncima,
    alante: () => deUnToque(1),
    atras: () => deUnToque(-1),
    irA: (otra) => {
      if (otra !== id) pasarA(otra, 0);
      else lista.current?.scrollTo({ y: 0, animated: false });
    },
    gestos: gesto.panHandlers,
    alTocar: ({ nativeEvent: { pageX } }) => deUnToque(pageX < ancho / 2 ? -1 : 1),
    cuerpo: {
      ref,
      onLayout: ({ nativeEvent }) => {
        medida.current = { ...medida.current, seVe: nativeEvent.layout.height };
        mirar();
      },
      onContentSizeChange: (_ancho, mide) => {
        medida.current = { ...medida.current, mide };
        const { current: y } = porColocar;
        if (y > 0) {
          porColocar.current = 0;
          medida.current = { ...medida.current, y };
          lista.current?.scrollTo({ y, animated: false });
        }
        mirar();
      },
      onScroll: ({ nativeEvent }) => {
        medida.current = { ...medida.current, y: nativeEvent.contentOffset.y };
        mirar();
      },
    },
  };
}
