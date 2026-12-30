// Ir a los ajustes de avisos desde un formulario, sin cerrarlo.
//
// Lo pide lo que dice «ese aviso no sonará», que está dentro de los formularios de seis
// módulos. Como con volver: la pantalla no conoce la navegación, y quien la conoce lo deja
// dicho aquí.
import { createContext, useContext } from 'react';

const ContextoIrAAvisos = createContext<(() => void) | undefined>(undefined);

export const ProveedorIrAAvisos = ContextoIrAAvisos.Provider;

/** Sin navegación alrededor no hay a dónde ir, y no se ofrece. */
export const useIrAAvisos = (): (() => void) | undefined => useContext(ContextoIrAAvisos);
