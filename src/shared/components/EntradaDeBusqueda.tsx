// Parece un campo, y al tocarlo lleva a la búsqueda.
import { View } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsEntradaDeBusqueda {
  /** Ya traducidas por quien llama. */
  readonly nombre: string;
  /** Lo que se puede encontrar: es lo que se lee dentro. */
  readonly donde: string;
  readonly alPulsar: () => void;
}

export function EntradaDeBusqueda({ nombre, donde, alPulsar }: PropsEntradaDeBusqueda) {
  const tema = useTema();
  return (
    <Pulsable onPress={alPulsar} accessibilityLabel={nombre} accessibilityHint={donde}>
      <Superficie relleno="md">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: tema.espaciado.md }}>
          <Icono nombre="buscar" color={tema.colores.textoTenue} tamano={20} />
          <Texto tono="tenue" style={{ flexShrink: 1 }}>
            {donde}
          </Texto>
        </View>
      </Superficie>
    </Pulsable>
  );
}
