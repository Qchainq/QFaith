import { Platform } from 'react-native';

/**
 * Qué aparato es, para distinguirlo de los demás en la lista de dispositivos.
 *
 * El modelo y **nunca el nombre que le puso su dueño**: ese suele llevar el suyo («iPhone
 * de Ana»), va en claro al servidor y no hace falta para nada.
 */
export function modeloDelAparato(): string | undefined {
  if (Platform.OS === 'ios') return Platform.isPad ? 'iPad' : 'iPhone';
  if (Platform.OS !== 'android') return undefined;
  const { Manufacturer: marca, Model: modelo } = Platform.constants;
  // Algunos ya la llevan delante: «Redmi Note 12», «moto g(60)».
  return modelo.toLowerCase().startsWith(marca.toLowerCase())
    ? modelo
    : `${marca.charAt(0).toUpperCase()}${marca.slice(1)} ${modelo}`;
}
