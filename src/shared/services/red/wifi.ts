// Si se puede usar la red sin gastar los datos de nadie.
import { NetworkStateType, type NetworkState } from 'expo-network';

import { useSegunLaRed } from './conexion';

/**
 * Solo si consta. Con una VPN, iOS no dice qué hay debajo, y ante la duda es
 * mejor esperar que gastar lo que se pidió no gastar.
 */
const esWifi = ({ type }: NetworkState): boolean =>
  type === NetworkStateType.WIFI || type === NetworkStateType.ETHERNET;

/** `mirar` apagado no pregunta nada al sistema y devuelve `false`. */
export const useHayWifi = (mirar: boolean): boolean => useSegunLaRed(esWifi, mirar);
