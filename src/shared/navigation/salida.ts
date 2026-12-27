// Salir de una pantalla en la que quizá haya algo a medio escribir.
//
// `PantallaBase` sabe si lo hay y pregunta antes. Todo botón que saque de ahí
// tiene que pasar por aquí, o esa salida perdería lo escrito sin avisar.
import { createContext, useContext, useState } from 'react';

/** Hace `accion` ahora o, si hay algo sin guardar, cuando la persona lo confirme. */
export type Salir = (accion: () => void) => void;

const ContextoSalida = createContext<Salir>((accion) => accion());

export const ProveedorSalida = ContextoSalida.Provider;

export const useSalida = (): Salir => useContext(ContextoSalida);

/** Si algo ha cambiado desde que se abrió el formulario. */
export function useHayCambios(valores: Readonly<Record<string, unknown>>): boolean {
  const ahora = JSON.stringify(valores);
  const [alAbrir] = useState(ahora);
  return ahora !== alAbrir;
}
