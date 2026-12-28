// Por dónde iba quien abre algo de una lista. La lista se cierra mientras tanto, y
// al volver tiene que estar donde se dejó: buscar otra vez el sitio en una larga
// quita las ganas de abrir lo siguiente.
import { useRef, useState, type RefObject } from 'react';

/**
 * Lo guarda quien se queda montado: `useRef(0)` en el contenedor. A cero, la próxima
 * vez se empieza por arriba.
 */
export type Sitio = RefObject<number>;

export interface VolverAlSitio {
  /** El hueco en el que se desplaza ha tomado su tamaño. */
  readonly alMedir: (alto: number) => void;
  /** Lo que se desplaza ha crecido. */
  readonly alCrecer: (total: number) => void;
  readonly alMover: (y: number) => void;
  /** La persona ha cogido la lista: a partir de ahí, manda ella. */
  readonly alArrastrar: () => void;
}

/**
 * Una lista se pinta por tandas, y hasta que no han salido bastantes no se puede bajar
 * a donde se estaba: se baja lo que se pueda, que además hace salir la tanda siguiente.
 */
export function useVolverAlSitio(
  sitio: Sitio | undefined,
  bajarA: (y: number) => void,
): VolverAlSitio {
  const [desde] = useState(() => sitio?.current ?? 0);
  const medidas = useRef({ alto: 0, total: 0 });
  const colocada = useRef(desde === 0);

  const colocar = (medida: { readonly alto: number } | { readonly total: number }): void => {
    Object.assign(medidas.current, medida);
    const { alto, total } = medidas.current;
    if (colocada.current || alto === 0 || total === 0) return;
    const fondo = Math.max(0, total - alto);
    bajarA(Math.min(desde, fondo));
    colocada.current = fondo >= desde;
  };

  return {
    alMedir: (alto) => colocar({ alto }),
    alCrecer: (total) => colocar({ total }),
    alMover: (y) => {
      if (sitio !== undefined && colocada.current) sitio.current = y;
    },
    alArrastrar: () => {
      colocada.current = true;
    },
  };
}
