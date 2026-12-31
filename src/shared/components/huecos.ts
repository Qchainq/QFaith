// Lo que una lista tiene que dejar libre a los lados y debajo, y lo que lleva encima.
//
// Lo sabe `PantallaBase` y lo necesitan `Lista` y `Desplazable`: lo que se
// desplaza llega hasta los bordes y pasa por detrás de la barra, pero lo último
// tiene que poder subir por encima de ella.
import { createContext, useContext, type ReactNode } from 'react';

export interface Huecos {
  /** El margen lateral de la pantalla. */
  readonly lateral: number;
  /** Lo que la pantalla ya reserva abajo, y una lista puede aprovechar. */
  readonly reservado: number;
  /**
   * La cabecera, cuando se va con lo demás al desplazarse: las que llevan un dibujo ocupan
   * media pantalla, y quietas no dejarían sitio para leer.
   */
  readonly cabecera?: ReactNode;
  /** El del borde de arriba de esa cabecera. */
  readonly colorDeArriba?: string;
  /** Hasta dónde tapan los botones, que no se van con ella. */
  readonly tapadoArriba?: number;
  /** Cuánto se mete lo primero por debajo de esa cabecera. */
  readonly montado?: number;
}

export const ContextoHuecos = createContext<Huecos>({ lateral: 0, reservado: 0 });

export const useHuecos = (): Huecos => useContext(ContextoHuecos);
