// Esperar a que algo se vaya de la pantalla.
//
// `waitFor(() => expect(consulta()).toBeNull())` tarda: mientras sigue ahí, cada
// intento lanza un error y Jest escribe en él el árbol entero de React, cosa de
// medio segundo. Con la máquina ocupada se agota el plazo sin que nada falle.
import { waitFor } from '@testing-library/react-native';

export async function esperarQueSeVaya(consulta: () => object | null): Promise<void> {
  await waitFor(() => {
    if (consulta() !== null) throw new Error('Sigue en pantalla');
  });
}
