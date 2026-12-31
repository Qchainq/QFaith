// Lo que dice el teléfono de su conexión, y cuándo cambia.
//
// Solo se mira el tipo y si la hay. Ni la dirección ni el nombre de la red: no hacen falta y
// dirían dónde está la persona.
import { addNetworkStateListener, getNetworkStateAsync, type NetworkState } from 'expo-network';
import { useEffect, useState } from 'react';

/**
 * Si la red cumple algo. Mientras no se sepa, no.
 *
 * `cumple` tiene que ser siempre la misma función. `mirar` apagado no pregunta nada al
 * sistema y devuelve `false`.
 */
export function useSegunLaRed(cumple: (estado: NetworkState) => boolean, mirar = true): boolean {
  const [vale, setVale] = useState(false);

  useEffect(() => {
    if (!mirar) return;
    // Lo primero que se pregunta puede contestar después de un cambio.
    let atrasada = false;
    const escucha = addNetworkStateListener((estado) => {
      atrasada = true;
      setVale(cumple(estado));
    });
    getNetworkStateAsync().then(
      (estado) => {
        if (!atrasada) setVale(cumple(estado));
      },
      () => undefined,
    );
    return () => {
      atrasada = true;
      escucha.remove();
      setVale(false);
    };
  }, [cumple, mirar]);

  return vale;
}

const constaQueNoHay = ({ isConnected }: NetworkState): boolean => isConnected === false;

/** Avisa cuando vuelve la red después de haberse ido. Devuelve cómo dejar de hacerlo. */
export function alVolverLaRed(avisar: () => void): () => void {
  let seFue = false;
  const escucha = addNetworkStateListener((estado) => {
    if (constaQueNoHay(estado)) seFue = true;
    else if (seFue && estado.isConnected === true) {
      seFue = false;
      avisar();
    }
  });
  return () => escucha.remove();
}

/**
 * El teléfono sabe que no hay conexión: no merece la pena pedir nada fuera. Que diga que la
 * hay no asegura que se llegue a ninguna parte.
 */
export const useSinConexion = (): boolean => useSegunLaRed(constaQueNoHay);
