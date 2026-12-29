// Un aviso de una línea que lleva a donde se resuelve.
import { View } from 'react-native';

import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

export interface PropsAvisoPulsable {
  /** Ya traducido por quien llama. */
  readonly texto: string;
  readonly icono: NombreIcono;
  readonly tinte?: NombreTinte;
  readonly alPulsar: () => void;
}

export function AvisoPulsable({ texto, icono, tinte = 'dorado', alPulsar }: PropsAvisoPulsable) {
  const { colores, espaciado, radios } = useTema();
  const { fondo, color } = colores.tintes[tinte];
  return (
    <Pulsable
      onPress={alPulsar}
      accessibilityLabel={texto}
      estiloInterior={{
        minHeight: 52,
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaciado.sm + espaciado.xs,
        paddingVertical: espaciado.sm + espaciado.xs,
        paddingLeft: espaciado.md + 2,
        paddingRight: espaciado.md - 2,
        borderRadius: radios.lg,
        backgroundColor: fondo,
      }}
    >
      <Icono nombre={icono} color={color} tamano={20} />
      <View style={{ flex: 1 }}>
        <Texto nivel="boton" style={{ color }}>
          {texto}
        </Texto>
      </View>
      <Icono nombre="seguir" color={color} tamano={20} />
    </Pulsable>
  );
}
