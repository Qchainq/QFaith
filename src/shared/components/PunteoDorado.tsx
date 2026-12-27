// Una línea dorada al lado de lo que merece releerse: un avance, una frase
// guardada. Detalle pequeño, que es donde el dorado tiene permiso.
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTema } from '@shared/theme/ProveedorTema';

export function PunteoDorado({ children }: { readonly children: ReactNode }) {
  const tema = useTema();
  return (
    <View
      style={{
        paddingLeft: tema.espaciado.md,
        borderLeftWidth: 2,
        borderLeftColor: tema.colores.espiritual,
      }}
    >
      {children}
    </View>
  );
}
