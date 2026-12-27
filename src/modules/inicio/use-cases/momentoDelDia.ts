// El saludo según la hora del teléfono.
export type Momento = 'manana' | 'tarde' | 'noche';

/** De madrugada se dice buenas noches: quien está despierto aún no ha empezado. */
export function momentoDelDia(ahora: Date): Momento {
  const hora = ahora.getHours();
  if (hora >= 5 && hora < 12) return 'manana';
  if (hora >= 12 && hora < 19) return 'tarde';
  return 'noche';
}
