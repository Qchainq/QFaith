// A dónde se vuelve desde una pantalla abierta dentro de otra.
//
// Las pantallas no conocen la navegación, así que quien las monta en una pila
// deja dicho aquí cómo salir. Sin esto, cada módulo recibiría un `alVolver` que
// solo sirve para pasarlo tres niveles más abajo.
import { createContext, useContext, type ReactNode } from 'react';

const ContextoVolver = createContext<(() => void) | null>(null);

export interface PropsProveedorVolver {
  readonly alVolver: () => void;
  readonly children: ReactNode;
}

export function ProveedorVolver({ alVolver, children }: PropsProveedorVolver) {
  return <ContextoVolver.Provider value={alVolver}>{children}</ContextoVolver.Provider>;
}

/** `null` en la primera pantalla de una pestaña: ahí no hay a dónde volver. */
export const useVolver = (): (() => void) | null => useContext(ContextoVolver);
