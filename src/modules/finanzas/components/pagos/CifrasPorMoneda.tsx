// Un total. Si hay más de una moneda, una debajo de otra: no se suman.
import { View } from 'react-native';

import type { NivelTexto } from '@shared/components/Texto';

import type { SumaDeMoneda } from '../../use-cases/porMoneda';
import { Cifra } from '../Cifra';

export function CifrasPorMoneda({
  sumas,
  nivel = 'tituloPrincipal',
}: {
  readonly sumas: readonly SumaDeMoneda[];
  readonly nivel?: NivelTexto;
}) {
  return (
    <View>
      {sumas.map(({ moneda, suma }, i) => (
        <Cifra
          key={moneda}
          valor={suma}
          moneda={moneda}
          serif
          nivel={i === 0 ? nivel : 'subtitulo'}
        />
      ))}
    </View>
  );
}
