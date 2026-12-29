// Algo que se confirma antes de seguir: «Ya la guardé en un lugar seguro».
//
// Cuadrada, y no redonda como lo que se hace en el día: aquí se dice que sí a algo.
import { View } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface PropsAcuerdo {
  /** Ya traducida por quien llama. */
  readonly etiqueta: string;
  readonly marcado: boolean;
  readonly alCambiar: (marcado: boolean) => void;
  /** Se ha querido seguir sin marcarlo. */
  readonly error?: string;
  readonly deshabilitado?: boolean;
}

const LADO = 24;

export function Acuerdo({
  etiqueta,
  marcado,
  alCambiar,
  error,
  deshabilitado = false,
}: PropsAcuerdo) {
  const { colores, espaciado, radios } = useTema();
  return (
    <View>
      <Pulsable
        onPress={() => alCambiar(!marcado)}
        disabled={deshabilitado}
        accessibilityRole="checkbox"
        accessibilityLabel={etiqueta}
        accessibilityState={{ checked: marcado, disabled: deshabilitado }}
        {...(error === undefined ? {} : { accessibilityHint: error })}
        estiloInterior={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: espaciado.sm + espaciado.xs,
          minHeight: AREA_TACTIL_MINIMA,
        }}
      >
        <View
          style={{
            width: LADO,
            height: LADO,
            borderRadius: radios.sm / 2,
            borderWidth: 1.75,
            borderColor:
              error !== undefined ? colores.error : marcado ? colores.relleno : colores.campoBorde,
            backgroundColor: marcado ? colores.relleno : colores.campo,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {marcado ? <Icono nombre="hecho" color={colores.sobreRelleno} tamano={16} /> : null}
        </View>
        <Texto nivel="nota" style={{ flex: 1 }}>
          {etiqueta}
        </Texto>
      </Pulsable>
      {error === undefined ? null : (
        <Texto nivel="nota" tono="error" accessibilityLiveRegion="polite">
          {error}
        </Texto>
      )}
    </View>
  );
}
