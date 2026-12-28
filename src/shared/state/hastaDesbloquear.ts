// Esperar a que se pueda volver a cifrar.
//
// Elegir una foto lleva a otra aplicación, y se puede tardar más que el plazo de
// bloqueo. Lo elegido llega entonces con las claves ya retiradas.
import { useEstadoSesion } from './estadoSesion';

export function hastaDesbloquear(): Promise<void> {
  if (useEstadoSesion.getState().fase !== 'bloqueada') return Promise.resolve();
  return new Promise((seguir) => {
    const dejarDeMirar = useEstadoSesion.subscribe(({ fase }) => {
      if (fase === 'bloqueada') return;
      dejarDeMirar();
      seguir();
    });
  });
}
