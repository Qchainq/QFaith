// El botón «atrás» de Android en las pruebas.
//
// En ellas la plataforma es iOS, donde no existe. Se sustituye por uno que hace
// lo mismo que el de verdad: pregunta del último en apuntarse al primero, y si
// nadie se encarga sale de la aplicación.
import { act } from '@testing-library/react-native';
import { BackHandler } from 'react-native';

export function simularBotonAtras() {
  const oyentes: (() => boolean | null | undefined)[] = [];
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_evento, oyente) => {
    // Quien pregunta por él no mira qué se ha pulsado.
    const alPulsar = oyente as () => boolean | null | undefined;
    oyentes.push(alPulsar);
    return { remove: () => void oyentes.splice(oyentes.indexOf(alPulsar), 1) };
  });
  const salirDeLaAplicacion = jest
    .spyOn(BackHandler, 'exitApp')
    .mockImplementation(() => undefined);

  return {
    salirDeLaAplicacion,
    pulsar: async (): Promise<void> => {
      await act(async () => {
        if (![...oyentes].reverse().some((oyente) => oyente() === true)) BackHandler.exitApp();
      });
    },
  };
}
