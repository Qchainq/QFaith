// Sigue trayendo la Biblia que se ha pedido mientras la aplicación está abierta.
//
// No pinta nada. Existe para que la descarga no dependa de quedarse mirándola, y
// para que una que se cortó siga al volver a abrir.
import { useTraerBiblias } from '../hooks/useBibliaGuardada';

export function BibliaAlDia() {
  useTraerBiblias();
  return null;
}
