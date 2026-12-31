// Cómo se escribe una cifra en las pantallas de las finanzas.
//
// Si se han tapado, no sale ninguna: ni en grande ni dentro de una frase. Y si se usa más de una
// moneda, cada una dice la suya: con «$» a secas no se sabría si son pesos o dólares.
import { useTranslation } from 'react-i18next';

import { escribirDinero, type ComoSeEscribe, type Moneda } from '@shared/i18n/dinero';

import { useEnFinanzas } from '../services/contextoFinanzas';

/** Lo que se lee en lugar de una cifra tapada. */
export const TAPADA = '•••••';

export function useDinero() {
  const { finanzas, monedas } = useEnFinanzas();
  const { language } = useTranslation().i18n;
  const { tapadas } = finanzas.ajustes;
  const conCodigo = monedas.length > 1;
  /** Aunque estén tapadas: lo que se está escribiendo tiene que verse. */
  const aLaVista = (valor: number, moneda: Moneda, como: ComoSeEscribe = {}): string =>
    escribirDinero(valor, moneda, language, { conCodigo, ...como });
  return {
    tapadas,
    aLaVista,
    dinero: (valor: number, moneda: Moneda, como: ComoSeEscribe = {}): string =>
      tapadas ? TAPADA : aLaVista(valor, moneda, como),
  };
}
