// Cómo se dicen los totales. Cada moneda va aparte: pesos y dólares no se suman nunca.
import type { Moneda } from '@shared/i18n/dinero';

export interface SumaDeMoneda {
  readonly moneda: Moneda;
  readonly suma: number;
  /** Cuántas de ellas no se sabe cuánto son: la suma se queda corta, y hay que decirlo. */
  readonly sinValor: number;
}

/** La primera es la de la persona; las demás, según van saliendo. */
export function porMoneda(
  unos: readonly { readonly moneda: Moneda; readonly valor: number | null }[],
  laSuya: Moneda,
): readonly SumaDeMoneda[] {
  const sumas = new Map<Moneda, { suma: number; sinValor: number }>();
  for (const { moneda, valor } of unos) {
    const lleva = sumas.get(moneda) ?? { suma: 0, sinValor: 0 };
    sumas.set(moneda, {
      suma: lleva.suma + (valor ?? 0),
      sinValor: lleva.sinValor + (valor === null ? 1 : 0),
    });
  }
  return [...sumas]
    .map(([moneda, suya]) => ({ moneda, ...suya }))
    .sort((una, otra) => Number(otra.moneda === laSuya) - Number(una.moneda === laSuya));
}

/** Sin llegar al cien mientras falte algo: «100 %» con dinero por pagar no se entendería. */
export const aPorCiento = (parte: number): number =>
  parte >= 1 ? 100 : Math.min(99, Math.max(0, Math.round(parte * 100)));

/**
 * A ojo: tres cifras y lo demás a cero. «Unos 3.703.701» parece una cuenta exacta de algo que nadie
 * sabe con esa exactitud.
 */
export function aOjo(valor: number): number {
  const deMas = 10 ** Math.max(0, String(Math.trunc(valor)).length - 3);
  return Math.round(valor / deMas) * deMas;
}
