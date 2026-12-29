// De quién se trata, en una cabecera: solo se leen.
import { View } from 'react-native';

import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

export function Nombres({
  nombres,
  centrados = false,
}: {
  readonly nombres: readonly string[];
  readonly centrados?: boolean;
}) {
  const { colores, espaciado, radios } = useTema();
  if (nombres.length === 0) return null;
  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: espaciado.sm,
        ...(centrados ? { justifyContent: 'center' } : {}),
      }}
    >
      {nombres.map((nombre) => (
        <View
          key={nombre}
          style={{
            paddingHorizontal: espaciado.md - 2,
            paddingVertical: espaciado.sm - 2,
            borderRadius: radios.completo,
            backgroundColor: colores.ficha,
          }}
        >
          <Texto nivel="etiqueta">{nombre}</Texto>
        </View>
      ))}
    </View>
  );
}
