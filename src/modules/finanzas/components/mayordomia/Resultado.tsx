// Una línea de una cuenta: qué es, y cuánto da.
import { View } from 'react-native';

import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

export interface PropsResultado {
  /** Ya traducidos por quien llama. */
  readonly nombre: string;
  readonly valor: string;
  /** Del color de su trozo de la barra. Lo dice también el nombre. */
  readonly tinte?: NombreTinte;
}

const LADO = 10;

export function Resultado({ nombre, valor, tinte }: PropsResultado) {
  const { colores, espaciado, radios } = useTema();
  return (
    <View
      accessible
      accessibilityLabel={`${nombre}: ${valor}`}
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        columnGap: espaciado.md,
      }}
    >
      <View
        style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.sm, flexShrink: 1 }}
      >
        {tinte === undefined ? null : (
          <View
            style={{
              width: LADO,
              height: LADO,
              borderRadius: radios.completo,
              backgroundColor: colores.tintes[tinte].vivo,
            }}
          />
        )}
        <Texto tono="secundario" style={{ flexShrink: 1 }}>
          {nombre}
        </Texto>
      </View>
      <Texto nivel="boton" style={{ fontVariant: ['tabular-nums'] }}>
        {valor}
      </Texto>
    </View>
  );
}
