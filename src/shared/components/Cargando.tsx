// Algo está llegando. Dice qué, y no solo que hay que esperar.
import { ActivityIndicator, View } from 'react-native';

import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsCargando {
  /** Ya traducido por quien llama. */
  readonly mensaje: string;
}

export function Cargando({ mensaje }: PropsCargando) {
  const tema = useTema();
  return (
    <View style={{ alignItems: 'center', gap: tema.espaciado.md }}>
      <ActivityIndicator color={tema.colores.acento} accessibilityElementsHidden />
      <Texto nivel="nota" tono="secundario">
        {mensaje}
      </Texto>
    </View>
  );
}
