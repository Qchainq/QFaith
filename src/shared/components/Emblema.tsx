// Un icono sobre su mancha de color. Es lo que da a cada módulo cara propia sin
// salirse de tres tonos.
import { View } from 'react-native';

import { Icono, type NombreIcono } from '@shared/components/Icono';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

const MEDIDAS = {
  pequeno: { lado: 36, icono: 18 },
  normal: { lado: 44, icono: 21 },
} as const;

export interface PropsEmblema {
  readonly icono: NombreIcono;
  readonly tinte?: NombreTinte;
  readonly tamano?: keyof typeof MEDIDAS;
}

export function Emblema({ icono, tinte = 'acento', tamano = 'normal' }: PropsEmblema) {
  const tema = useTema();
  const { fondo, color } = tema.colores.tintes[tinte];
  const medida = MEDIDAS[tamano];

  return (
    <View
      style={{
        width: medida.lado,
        height: medida.lado,
        borderRadius: tamano === 'pequeno' ? tema.radios.sm : tema.radios.md,
        backgroundColor: fondo,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icono nombre={icono} color={color} tamano={medida.icono} />
    </View>
  );
}
