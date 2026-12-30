import { AppState } from 'react-native';

/**
 * Deja que se pinte lo último antes de ocupar el hilo: cifrar y descifrar una nota larga
 * dura lo bastante para que, sin esto, no se viera ni que ha empezado.
 *
 * **Con la aplicación detrás no se espera.** Android para allí los temporizadores hasta que
 * se vuelve. Una nota que cortara una llamada se quedaría solo en memoria todo ese rato, y se
 * perdería si el sistema cierra la aplicación. Vale también si se va detrás a media espera.
 */
export function dejarPintar(): Promise<void> {
  if (AppState.currentState !== 'active') return Promise.resolve();
  return new Promise((resolver) => {
    const seguir = (): void => {
      clearTimeout(reloj);
      oyente.remove();
      resolver();
    };
    const reloj = setTimeout(seguir, 50);
    const oyente = AppState.addEventListener('change', (estado) => {
      if (estado !== 'active') seguir();
    });
  });
}
