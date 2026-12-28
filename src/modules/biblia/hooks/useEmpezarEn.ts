// Abrir un capítulo por un versículo que no es el primero.
import { useRef, type RefObject } from 'react';
import type { LayoutChangeEvent, ScrollView } from 'react-native';

import { useTema } from '@shared/theme/ProveedorTema';

export interface EmpezarEn {
  /** Lo que se desplaza. */
  readonly cuerpo: RefObject<ScrollView | null>;
  /** Para el bloque de los versículos, hijo directo de `cuerpo`. */
  readonly alColocarTexto: (evento: LayoutChangeEvent) => void;
  /** Para el versículo, hijo directo de ese bloque. */
  readonly alColocarVersiculo: (evento: LayoutChangeEvent) => void;
}

/**
 * Baja hasta un versículo en cuanto se sabe dónde ha quedado. Una sola vez: después
 * se está leyendo, y mover la página por debajo haría perder el sitio.
 */
export function useEmpezarEn(): EmpezarEn {
  const tema = useTema();
  const cuerpo = useRef<ScrollView>(null);
  const alturas = useRef<{ texto?: number; versiculo?: number }>({});
  const hecho = useRef(false);

  const colocar =
    (cual: 'texto' | 'versiculo') =>
    ({ nativeEvent }: LayoutChangeEvent): void => {
      alturas.current[cual] = nativeEvent.layout.y;
      const { texto, versiculo } = alturas.current;
      if (hecho.current || texto === undefined || versiculo === undefined) return;
      hecho.current = true;
      // Un poco antes: se ve que hay más arriba, y no queda bajo el desvanecido.
      const y = Math.max(0, texto + versiculo - tema.espaciado.xl);
      cuerpo.current?.scrollTo({ y, animated: false });
    };

  return {
    cuerpo,
    alColocarTexto: colocar('texto'),
    alColocarVersiculo: colocar('versiculo'),
  };
}
