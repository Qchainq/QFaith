// Una nota, donde se lee el pasaje o donde se repasa. Al tocarla se abre.
import { View } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

/** Entera se lee al abrirla: aquí es para saber cuál es. */
const RENGLONES = 4;

export interface PropsNotaEscrita {
  /** Si no se ve ya de qué pasaje es. */
  readonly referencia?: string;
  readonly texto: string;
  readonly alAbrir: () => void;
}

export function NotaEscrita({ referencia, texto, alAbrir }: PropsNotaEscrita) {
  const { colores, espaciado, radios } = useTema();
  return (
    <Pulsable
      onPress={alAbrir}
      accessibilityLabel={referencia === undefined ? texto : `${referencia}. ${texto}`}
      estiloInterior={{
        minHeight: AREA_TACTIL_MINIMA,
        flexDirection: 'row',
        gap: espaciado.sm + 2,
        paddingHorizontal: espaciado.sm + espaciado.xs,
        paddingVertical: espaciado.sm + 1,
        borderRadius: radios.md - 2,
        backgroundColor: colores.fondo,
      }}
    >
      <View style={{ paddingTop: 3 }}>
        <Icono nombre="editar" color={colores.acento} tamano={14} />
      </View>
      <View style={{ flex: 1 }}>
        {referencia === undefined ? null : (
          <Texto nivel="pie" tono="secundario">
            {referencia}
          </Texto>
        )}
        <Texto nivel="nota" numberOfLines={RENGLONES}>
          {texto}
        </Texto>
      </View>
    </Pulsable>
  );
}
