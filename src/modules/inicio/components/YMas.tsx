// «Y 3 cosas más»: la última línea de una tarjeta que no enseña todo lo que hay.
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface PropsYMas {
  readonly texto: string;
  readonly alPulsar: () => void;
}

export function YMas({ texto, alPulsar }: PropsYMas) {
  return (
    <Pulsable
      onPress={alPulsar}
      accessibilityLabel={texto}
      estiloInterior={{ minHeight: AREA_TACTIL_MINIMA, justifyContent: 'center' }}
    >
      <Texto nivel="etiqueta" tono="acento">
        {texto}
      </Texto>
    </Pulsable>
  );
}
