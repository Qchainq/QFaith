// Interruptor con su etiqueta. La etiqueta también la lee el lector de
// pantalla: un interruptor sin nombre no dice qué enciende.
import { Switch, View } from 'react-native';

import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsInterruptor {
  /** Ya traducida por quien llama. */
  readonly etiqueta: string;
  readonly valor: boolean;
  readonly alCambiar: (valor: boolean) => void;
}

export function Interruptor({ etiqueta, valor, alCambiar }: PropsInterruptor) {
  const tema = useTema();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: tema.espaciado.sm,
      }}
    >
      <View style={{ flex: 1 }}>
        <Texto nivel="texto">{etiqueta}</Texto>
      </View>
      <Switch accessibilityLabel={etiqueta} value={valor} onValueChange={alCambiar} />
    </View>
  );
}
