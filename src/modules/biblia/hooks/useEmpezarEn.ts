// Abrir un capítulo por un sitio que no es el principio: un versículo, o las notas.
import { useRef, type RefObject } from 'react';
import type { LayoutChangeEvent, ScrollView } from 'react-native';

import { useTema } from '@shared/theme/ProveedorTema';

type AlColocar = (evento: LayoutChangeEvent) => void;

export interface EmpezarEn {
  /** Lo que se desplaza. */
  readonly cuerpo: RefObject<ScrollView | null>;
  /** Para el bloque de los versículos, hijo directo de `cuerpo`. */
  readonly alColocarTexto: AlColocar;
  /** Para el versículo, hijo directo de ese bloque. */
  readonly alColocarVersiculo: AlColocar;
  /** Para las notas, hijas directas de `cuerpo`. Cuando ya esté el texto encima. */
  readonly alColocarNotas: AlColocar;
}

/**
 * Baja hasta donde se pida en cuanto se sabe dónde ha quedado. Una sola vez: después se
 * está leyendo, y mover la página por debajo haría perder el sitio.
 */
export function useEmpezarEn(): EmpezarEn {
  const tema = useTema();
  const cuerpo = useRef<ScrollView>(null);
  const alturas = useRef<{ texto?: number; versiculo?: number }>({});
  const hecho = useRef(false);

  const bajarHasta = (altura: number): void => {
    if (hecho.current) return;
    hecho.current = true;
    // Un poco antes: se ve que hay más arriba, y no queda bajo el desvanecido.
    const y = Math.max(0, altura - tema.espaciado.xl);
    cuerpo.current?.scrollTo({ y, animated: false });
  };

  const colocar =
    (cual: 'texto' | 'versiculo'): AlColocar =>
    ({ nativeEvent }) => {
      alturas.current[cual] = nativeEvent.layout.y;
      const { texto, versiculo } = alturas.current;
      if (texto !== undefined && versiculo !== undefined) bajarHasta(texto + versiculo);
    };

  return {
    cuerpo,
    alColocarTexto: colocar('texto'),
    alColocarVersiculo: colocar('versiculo'),
    alColocarNotas: ({ nativeEvent }) => bajarHasta(nativeEvent.layout.y),
  };
}
