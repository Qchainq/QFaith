// Lo que se explica, por trozos con su título. Todo a la vista: es lo que se ha venido a leer.
import { View } from 'react-native';

import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

export interface Punto {
  readonly id: string;
  /** Ya traducidos por quien llama. */
  readonly titulo: string;
  readonly texto: string;
}

export function Puntos({ puntos }: { readonly puntos: readonly Punto[] }) {
  const { espaciado } = useTema();
  return (
    <Superficie separacion="ml">
      {puntos.map(({ id, titulo, texto }) => (
        <View key={id} style={{ gap: espaciado.xs }}>
          <Texto nivel="boton" accessibilityRole="header">
            {titulo}
          </Texto>
          <Texto selectable>{texto}</Texto>
        </View>
      ))}
    </Superficie>
  );
}
