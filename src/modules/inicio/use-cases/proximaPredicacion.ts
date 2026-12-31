// Lo que quien lidera tiene por predicar esta semana.
//
// Solo la primera, y no la de hoy: esa ya está en su día, con su hora. Más lejos de una semana
// no es algo que atender hoy: está en Predicaciones.
import type { Predicacion } from '@modules/predicaciones/models/predicacion';
import { moverDia } from '@shared/i18n/calendario';

const DIAS = 7;

export function proximaPredicacion(
  predicaciones: readonly Predicacion[],
  hoy: string,
): Predicacion | null {
  const hasta = moverDia(hoy, DIAS);
  const cuando = ({ fecha, hora }: Predicacion): string => `${fecha ?? ''} ${hora ?? ''}`;
  return predicaciones.reduce<Predicacion | null>(
    (primera, una) =>
      una.fecha === null || una.fecha <= hoy || una.fecha > hasta
        ? primera
        : primera === null || cuando(una) < cuando(primera)
          ? una
          : primera,
    null,
  );
}
