// La pila de pantallas del módulo: lo que se abre va encima, y al cerrarlo se vuelve a lo de antes.
import { useMemo, useRef, useState } from 'react';

import { SIN_ABRIR, type Sitio } from '@shared/components/sitio';

import type { Vista } from '../models/vistas';
import type { Navegacion } from '../services/contextoFinanzas';

const PORTADA: Vista = { nombre: 'resumen' };

export interface Pila {
  readonly vista: Vista;
  /** Cuántas hay. Con una, solo queda la portada. */
  readonly cuantas: number;
  /** Distinta en cada sitio de la pila: de una deuda a otra, lo desplegado se vuelve a cerrar. */
  readonly clave: string;
  readonly nav: Omit<Navegacion, 'afuera' | 'alTocar'>;
  /** Lo pedido desde fuera, solo sobre la portada. */
  readonly abrirSolo: (vista: Vista) => void;
}

/** `alCambiar`: se deja una pantalla, y con ella lo que tuviera a medias. */
export function usePila(alCambiar: () => void): Pila {
  const [pila, setPila] = useState<readonly Vista[]>([PORTADA]);
  const sitios = useRef(new Map<string, Sitio>());
  const avisar = useRef(alCambiar);
  avisar.current = alCambiar;

  const { nav, abrirSolo } = useMemo(() => {
    const cambiar = (como: (pila: readonly Vista[]) => readonly Vista[]): void => {
      avisar.current();
      setPila(como);
    };
    const olvidarSitio = (vista: Vista): void => {
      sitios.current.delete(vista.nombre);
    };
    const navegacion: Pila['nav'] = {
      ir: (vista) => {
        // Se abre de nuevas: por arriba, y no por donde se dejó la última vez.
        olvidarSitio(vista);
        cambiar((hay) => [...hay, vista]);
      },
      cambiarPor: (vista) => {
        olvidarSitio(vista);
        cambiar((hay) => (hay.length === 1 ? [...hay, vista] : [...hay.slice(0, -1), vista]));
      },
      volver: () => cambiar((hay) => (hay.length === 1 ? hay : hay.slice(0, -1))),
      alPrincipio: () => cambiar(() => [PORTADA]),
      sitioDe: (cual) => {
        const ya = sitios.current.get(cual);
        if (ya !== undefined) return ya;
        const nuevo: Sitio = { current: SIN_ABRIR };
        sitios.current.set(cual, nuevo);
        return nuevo;
      },
    };
    return {
      nav: navegacion,
      abrirSolo: (vista: Vista) => {
        olvidarSitio(vista);
        cambiar(() => [PORTADA, vista]);
      },
    };
  }, []);

  const vista = pila.at(-1) ?? PORTADA;
  return {
    vista,
    cuantas: pila.length,
    clave: `${pila.length} ${JSON.stringify(vista)}`,
    nav,
    abrirSolo,
  };
}
