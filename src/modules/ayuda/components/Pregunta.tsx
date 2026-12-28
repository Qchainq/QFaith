// Una pregunta que se abre al tocarla y enseña su respuesta debajo.
import { useState } from 'react';
import { View } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Renglon } from '@shared/components/Renglon';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsPregunta {
  readonly pregunta: string;
  readonly respuesta: string;
}

export function Pregunta({ pregunta, respuesta }: PropsPregunta) {
  const tema = useTema();
  const [abierta, setAbierta] = useState(false);

  return (
    <View>
      <Pulsable
        onPress={() => setAbierta(!abierta)}
        accessibilityLabel={pregunta}
        accessibilityState={{ expanded: abierta }}
      >
        <Renglon
          titulo={pregunta}
          fin={
            <Icono
              nombre={abierta ? 'plegar' : 'desplegar'}
              color={tema.colores.textoTenue}
              tamano={20}
            />
          }
        />
      </Pulsable>
      {abierta ? (
        <View style={{ paddingBottom: tema.espaciado.md }}>
          <Texto nivel="texto" tono="secundario">
            {respuesta}
          </Texto>
        </View>
      ) : null}
    </View>
  );
}
