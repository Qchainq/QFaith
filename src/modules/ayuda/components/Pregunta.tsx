// Una pregunta que se abre al tocarla y enseña su respuesta debajo.
import { useState } from 'react';
import { View } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface PropsPregunta {
  readonly pregunta: string;
  readonly respuesta: string;
  readonly abiertaDeEntrada?: boolean;
}

export function Pregunta({ pregunta, respuesta, abiertaDeEntrada = false }: PropsPregunta) {
  const { colores, espaciado } = useTema();
  const [abierta, setAbierta] = useState(abiertaDeEntrada);

  return (
    <View>
      <Pulsable
        onPress={() => setAbierta(!abierta)}
        accessibilityLabel={pregunta}
        accessibilityState={{ expanded: abierta }}
        estiloInterior={{
          minHeight: AREA_TACTIL_MINIMA + 2,
          flexDirection: 'row',
          alignItems: 'center',
          gap: espaciado.sm + espaciado.xs,
          paddingVertical: espaciado.sm,
        }}
      >
        <Texto nivel={abierta ? 'boton' : 'texto'} style={{ flex: 1 }}>
          {pregunta}
        </Texto>
        <Icono
          nombre={abierta ? 'plegar' : 'desplegar'}
          color={colores.textoSecundario}
          tamano={20}
        />
      </Pulsable>
      {abierta ? (
        <Texto
          nivel="nota"
          tono="secundario"
          style={{ fontSize: 15, lineHeight: 22, paddingBottom: espaciado.md }}
        >
          {respuesta}
        </Texto>
      ) : null}
    </View>
  );
}
