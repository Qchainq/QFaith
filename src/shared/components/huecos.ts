// Lo que una lista tiene que dejar libre a los lados y debajo.
//
// Lo sabe `PantallaBase` y lo necesitan `Lista` y `Desplazable`: lo que se
// desplaza llega hasta los bordes y pasa por detrás de la barra, pero lo último
// tiene que poder subir por encima de ella.
import { createContext, useContext } from 'react';

export interface Huecos {
  /** El margen lateral de la pantalla. */
  readonly lateral: number;
  /** Lo que la pantalla ya reserva abajo, y una lista puede aprovechar. */
  readonly reservado: number;
  /** Lo que tapa el botón flotante, si lo hay. */
  readonly accion: number;
}

export const ContextoHuecos = createContext<Huecos>({ lateral: 0, reservado: 0, accion: 0 });

export const useHuecos = (): Huecos => useContext(ContextoHuecos);
