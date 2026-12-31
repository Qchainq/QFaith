// Lo que se hace con alguien más a menudo, a un toque y sin ocupar media pantalla.
import { useWindowDimensions, View } from 'react-native';

import { Emblema } from '@shared/components/Emblema';
import type { NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { esLetraGrande } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

export interface Accion {
  readonly icono: NombreIcono;
  readonly tinte: NombreTinte;
  /** Una palabra, que va debajo del icono. Ya traducida por quien llama. */
  readonly etiqueta: string;
  /** Lo que hace, entero: es lo que se lee en voz alta. */
  readonly nombre: string;
  readonly alPulsar: () => void;
}

export function Acciones({ acciones }: { readonly acciones: readonly Accion[] }) {
  const { espaciado, radios } = useTema();
  // Con la letra grande no caben las cuatro palabras en una línea: de dos en dos.
  const deDosEnDos = esLetraGrande(useWindowDimensions().fontScale);
  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: deDosEnDos ? 'wrap' : 'nowrap',
        rowGap: espaciado.sm,
      }}
    >
      {acciones.map(({ icono, tinte, etiqueta, nombre, alPulsar }) => (
        <Pulsable
          key={nombre}
          onPress={alPulsar}
          accessibilityLabel={nombre}
          estilo={deDosEnDos ? { width: '50%' } : { flex: 1 }}
          estiloInterior={{
            alignItems: 'center',
            gap: espaciado.xs + 2,
            paddingVertical: espaciado.xs,
            borderRadius: radios.md,
          }}
        >
          <Emblema icono={icono} tinte={tinte} tamano="grande" />
          <Texto nivel="etiqueta">{etiqueta}</Texto>
        </Pulsable>
      ))}
    </View>
  );
}
