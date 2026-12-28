// Mantiene publicada la clave con la que otras personas le sellan algo a esta.
//
// No pinta nada. Va al entrar en la aplicación y no al abrir Iglesia: quien
// comparte necesita la clave de quien todavía no ha entrado a mirar.
import { usePublicarClave } from '../hooks/useCompartir';

export function ClaveDeCompartirAlDia() {
  usePublicarClave();
  return null;
}
