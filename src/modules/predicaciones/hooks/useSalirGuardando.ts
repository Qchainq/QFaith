// Irse de una pantalla que se guarda sola: primero se guarda lo que falte.
//
// Si no se puede, no se va a ninguna parte: lo escrito sigue delante, y la pantalla dice por
// qué. Volver a pedirlo pregunta si se quiere salir sin guardar.
import { useCallback, useRef } from 'react';

export function useSalirGuardando(asentar: () => Promise<boolean>): (seguir: () => void) => void {
  // Tocar dos veces mientras se guarda no puede abrir lo mismo dos veces.
  const yendose = useRef(false);
  return useCallback(
    (seguir) => {
      if (yendose.current) return;
      yendose.current = true;
      void asentar().then((aSalvo) => {
        yendose.current = false;
        if (aSalvo) seguir();
      });
    },
    [asentar],
  );
}
