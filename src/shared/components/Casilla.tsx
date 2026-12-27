// Una cosa del día que se marca y se desmarca.
//
// Oliva al estar hecha, y con su señal: el color solo no lo diría. Sin hacer no
// lleva color ninguno, porque sin hacer no está mal (invariante 12).
import { View } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface PropsCasilla {
  readonly etiqueta: string;
  readonly detalle?: string;
  readonly marcada: boolean;
  readonly alCambiar: () => void;
}

const LADO = 28;

export function Casilla({ etiqueta, detalle, marcada, alCambiar }: PropsCasilla) {
  const tema = useTema();
  const { fondo, color } = tema.colores.tintes.oliva;
  return (
    <Pulsable
      onPress={alCambiar}
      accessibilityRole="checkbox"
      accessibilityLabel={etiqueta}
      accessibilityState={{ checked: marcada }}
      estiloInterior={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: tema.espaciado.md,
        minHeight: AREA_TACTIL_MINIMA,
        paddingVertical: tema.espaciado.sm,
      }}
    >
      <View
        style={{
          width: LADO,
          height: LADO,
          borderRadius: tema.radios.completo,
          borderWidth: 1.5,
          borderColor: marcada ? color : tema.colores.textoTenue,
          backgroundColor: marcada ? fondo : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {marcada ? <Icono nombre="hecho" color={color} tamano={17} /> : null}
      </View>
      <View style={{ flex: 1 }}>
        <Texto nivel="texto">{etiqueta}</Texto>
        {detalle === undefined ? null : (
          <Texto nivel="nota" tono="secundario">
            {detalle}
          </Texto>
        )}
      </View>
    </Pulsable>
  );
}
