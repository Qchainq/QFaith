// Una palabra sobre su mancha: el tipo de una entrada, el estado de una petición.
import { View } from 'react-native';

import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

export interface PropsInsignia {
  readonly texto: string;
  readonly tinte?: NombreTinte;
}

export function Insignia({ texto, tinte = 'neutro' }: PropsInsignia) {
  const tema = useTema();
  const { fondo, color } = tema.colores.tintes[tinte];
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        paddingHorizontal: tema.espaciado.sm + 2,
        paddingVertical: tema.espaciado.xs - 1,
        borderRadius: tema.radios.completo,
        backgroundColor: fondo,
      }}
    >
      <Texto nivel="pie" style={{ color }}>
        {texto}
      </Texto>
    </View>
  );
}
