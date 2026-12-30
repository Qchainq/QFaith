// Una tarjeta de una lista que se abre al tocarla.
import type { ReactNode } from 'react';

import { Pulsable } from '@shared/components/Pulsable';
import { Superficie, type PropsSuperficie } from '@shared/components/Superficie';

export interface PropsTarjetaPulsable extends Pick<PropsSuperficie, 'separacion' | 'relleno'> {
  /** Lo que lee el lector de pantalla: el título, no la tarjeta entera. */
  readonly etiqueta: string;
  /** Lo que se lee después, si el título no basta para elegir. */
  readonly pista?: string;
  readonly alPulsar: () => void;
  readonly children: ReactNode;
}

export function TarjetaPulsable({
  etiqueta,
  pista,
  alPulsar,
  children,
  ...superficie
}: PropsTarjetaPulsable) {
  return (
    <Pulsable
      onPress={alPulsar}
      accessibilityLabel={etiqueta}
      {...(pista === undefined ? {} : { accessibilityHint: pista })}
    >
      <Superficie {...superficie}>{children}</Superficie>
    </Pulsable>
  );
}
