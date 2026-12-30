// En qué parte del día cae una hora, para saludar como lo haría cualquiera.
export const MOMENTOS = ['manana', 'tarde', 'noche'] as const;
export type Momento = (typeof MOMENTOS)[number];

/** De madrugada se dice buenas noches: quien está despierto aún no ha empezado. */
const deLaHora = (hora: number): Momento => {
  if (hora >= 5 && hora < 12) return 'manana';
  if (hora >= 12 && hora < 19) return 'tarde';
  return 'noche';
};

/** Según la hora del teléfono. */
export const momentoDelDia = (ahora: Date): Momento => deLaHora(ahora.getHours());

/** De algo que será a esa hora, contada en minutos desde medianoche. */
export const momentoDelMinuto = (minutoDelDia: number): Momento =>
  deLaHora(Math.floor(minutoDelDia / 60));
