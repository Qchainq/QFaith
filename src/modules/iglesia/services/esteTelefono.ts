// De dónde es este teléfono: con ello se empieza una iglesia nueva sin preguntarlo.
import { getCalendars, getLocales } from 'expo-localization';

/** `America/Guayaquil`. Si no lo dice, el servidor pone la suya. */
export const zonaDeEsteTelefono = (): string => getCalendars()[0]?.timeZone ?? '';

/** Dos letras, como `EC`. */
export function paisDeEsteTelefono(): string | null {
  const pais = getLocales()[0]?.regionCode ?? null;
  return pais !== null && /^[A-Z]{2}$/.test(pais) ? pais : null;
}
