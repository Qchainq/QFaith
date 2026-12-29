import type { HoraDelCielo } from '@shared/components/dibujos/Horizonte';

/** Hasta qué hora dura cada cielo. Aproximado: el de verdad depende de dónde se esté. */
const HASTA: readonly (readonly [hasta: number, cielo: HoraDelCielo])[] = [
  [5, 'noche'],
  [10, 'amanecer'],
  [12, 'manana'],
  [17, 'mediodia'],
  [19, 'atardecer'],
  [21, 'anochecer'],
];

/** El cielo que se pinta en Inicio según la hora del teléfono. */
export function horaDelCielo(ahora: Date): HoraDelCielo {
  const hora = ahora.getHours();
  return HASTA.find(([hasta]) => hora < hasta)?.[1] ?? 'noche';
}
