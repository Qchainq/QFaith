// Un campo que no se escribe: se toca, y se elige en una lista que se abre encima.
import { Keyboard, View } from 'react-native';

import { cajaDeCampo } from '@shared/components/cajaDeCampo';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Rotulo } from '@shared/components/Rotulo';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsCampoQueAbre {
  /** Ya traducidos por quien llama. */
  readonly etiqueta: string;
  /** Lo elegido. `null` si no hay nada. */
  readonly valor: string | null;
  /** Lo que se lee mientras no se ha elegido. */
  readonly vacio: string;
  readonly opcional?: boolean;
  readonly alPulsar: () => void;
}

export function CampoQueAbre({
  etiqueta,
  valor,
  vacio,
  opcional = false,
  alPulsar,
}: PropsCampoQueAbre) {
  const tema = useTema();
  return (
    <View style={{ gap: tema.espaciado.sm - 2 }}>
      <Rotulo texto={etiqueta} opcional={opcional} />
      <Pulsable
        onPress={() => {
          Keyboard.dismiss();
          alPulsar();
        }}
        accessibilityLabel={`${etiqueta}: ${valor ?? vacio}`}
        estiloInterior={[
          cajaDeCampo(tema, 'normal'),
          { flexDirection: 'row', alignItems: 'center', gap: tema.espaciado.sm },
        ]}
      >
        <Texto tono={valor === null ? 'tenue' : 'principal'} style={{ flex: 1 }}>
          {valor ?? vacio}
        </Texto>
        <Icono nombre="desplegar" color={tema.colores.acento} tamano={20} />
      </Pulsable>
    </View>
  );
}
