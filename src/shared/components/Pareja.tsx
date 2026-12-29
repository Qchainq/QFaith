// Dos botones que valen lo mismo, del mismo ancho y en una línea. Con la letra grande no
// caben: uno debajo del otro, que partir «Respondida» por la mitad es peor.
import type { ReactElement } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { esLetraGrande } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsPareja {
  readonly children: readonly [ReactElement, ReactElement];
}

export function Pareja({ children: [uno, otro] }: PropsPareja) {
  const { espaciado } = useTema();
  const apilados = esLetraGrande(useWindowDimensions().fontScale);
  const mitad = apilados ? null : { flex: 1 };
  return (
    <View style={{ flexDirection: apilados ? 'column' : 'row', gap: espaciado.sm + 2 }}>
      <View style={mitad}>{uno}</View>
      <View style={mitad}>{otro}</View>
    </View>
  );
}
