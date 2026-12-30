// Por dónde iba quien abre algo de una lista. La lista se cierra mientras tanto, y
// al volver tiene que estar donde se dejó: buscar otra vez el sitio en una larga
// quita las ganas de abrir lo siguiente.
import { useRef, useState, type RefObject } from 'react';

/**
 * Lo guarda quien se queda montado: `useRef(0)` en el contenedor. A cero, la próxima
 * vez se empieza por arriba.
 */
export type Sitio = RefObject<number>;

/**
 * Todavía no se ha abierto. Es distinto de estar arriba del todo: quien dejó la lista ahí la
 * encuentra ahí, y quien la abre de nuevas la encuentra por lo que tenga que ver.
 */
export const SIN_ABRIR = -1;

/** Dónde está algo dentro de lo que se desplaza, y cuánto ocupa. */
export interface Marco {
  readonly y: number;
  readonly height: number;
}

export interface VolverAlSitio {
  /** El hueco en el que se desplaza ha tomado su tamaño. */
  readonly alMedir: (alto: number) => void;
  /** Lo que se desplaza ha crecido. */
  readonly alCrecer: (total: number) => void;
  readonly alMover: (y: number) => void;
  /** La persona ha cogido la lista: a partir de ahí, manda ella. */
  readonly alArrastrar: () => void;
  /**
   * Al abrirla de nuevas, lo que tiene que verse. Si ya se ve desde arriba, no se mueve; si
   * no, queda en medio. Una sola vez.
   */
  readonly abrirPor: (marco: Marco) => void;
}

/**
 * Una lista se pinta por tandas, y hasta que no han salido bastantes no se puede bajar
 * a donde se estaba: se baja lo que se pueda, que además hace salir la tanda siguiente.
 */
export function useVolverAlSitio(
  sitio: Sitio | undefined,
  bajarA: (y: number) => void,
  /** Lo que tapa la barra de abajo. */
  reservado = 0,
): VolverAlSitio {
  const [alAbrir] = useState(() => sitio?.current ?? SIN_ABRIR);
  const desde = useRef(Math.max(0, alAbrir));
  const medidas = useRef({ alto: 0, total: 0 });
  const colocada = useRef(alAbrir <= 0);
  const porVer = useRef<Marco | 'visto' | null>(alAbrir < 0 ? null : 'visto');

  const colocar = (medida: Partial<{ readonly alto: number; readonly total: number }>): void => {
    Object.assign(medidas.current, medida);
    const { alto, total } = medidas.current;
    if (colocada.current || alto === 0 || total === 0) return;
    const fondo = Math.max(0, total - alto);
    if (porVer.current !== null && porVer.current !== 'visto') {
      const { y, height } = porVer.current;
      // Aún no ha salido.
      if (total < y + height) return;
      const seVe = alto - reservado;
      const enMedio = y + (height - seVe) / 2;
      // Lo último no llega a quedar en medio: no hay más debajo.
      desde.current = y + height <= seVe ? 0 : Math.max(0, Math.min(enMedio, fondo));
      porVer.current = 'visto';
      if (sitio !== undefined) sitio.current = desde.current;
      if (desde.current === 0) {
        colocada.current = true;
        return;
      }
    }
    bajarA(Math.min(desde.current, fondo));
    colocada.current = fondo >= desde.current;
  };

  return {
    alMedir: (alto) => colocar({ alto }),
    alCrecer: (total) => colocar({ total }),
    alMover: (y) => {
      if (sitio !== undefined && colocada.current) sitio.current = y;
    },
    alArrastrar: () => {
      colocada.current = true;
      porVer.current = 'visto';
    },
    abrirPor: (marco) => {
      if (porVer.current !== null) return;
      porVer.current = marco;
      colocada.current = false;
      colocar({});
    },
  };
}
