// Si se puede usar la red sin gastar los datos de nadie.
//
// Solo se mira el tipo de conexión. Ni la dirección ni el nombre de la red: no
// hacen falta y dirían dónde está la persona.
import {
  addNetworkStateListener,
  getNetworkStateAsync,
  NetworkStateType,
  type NetworkState,
} from 'expo-network';
import { useEffect, useState } from 'react';

/**
 * Solo si consta. Con una VPN, iOS no dice qué hay debajo, y ante la duda es
 * mejor esperar que gastar lo que se pidió no gastar.
 */
const esWifi = ({ type }: NetworkState): boolean =>
  type === NetworkStateType.WIFI || type === NetworkStateType.ETHERNET;

/** `mirar` apagado no pregunta nada al sistema y devuelve `false`. */
export function useHayWifi(mirar: boolean): boolean {
  const [hayWifi, setHayWifi] = useState(false);

  useEffect(() => {
    if (!mirar) return;
    // Lo primero que se pregunta puede contestar después de un cambio.
    let atrasada = false;
    const escucha = addNetworkStateListener((estado) => {
      atrasada = true;
      setHayWifi(esWifi(estado));
    });
    getNetworkStateAsync().then(
      (estado) => {
        if (!atrasada) setHayWifi(esWifi(estado));
      },
      () => undefined,
    );
    return () => {
      atrasada = true;
      escucha.remove();
      setHayWifi(false);
    };
  }, [mirar]);

  return hayWifi;
}
