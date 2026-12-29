// Los botones redondos de arriba. Dos o más van juntos en la misma píldora: son de lo
// mismo, y sueltos se comerían el sitio del título.
import { View } from 'react-native';

import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface BotonDeCabecera {
  readonly icono: NombreIcono;
  /** La dice el lector de pantalla. Ya traducida por quien llama. */
  readonly etiqueta: string;
  readonly alPulsar: () => void;
  readonly inactivo?: boolean;
  /** Es de los que se quedan puestos: un filtro. */
  readonly puesto?: boolean;
}

export function BotonesDeCabecera({ botones }: { readonly botones: readonly BotonDeCabecera[] }) {
  const { colores, radios } = useTema();
  if (botones.length === 0) return null;
  return (
    <View
      style={{
        flexDirection: 'row',
        borderRadius: radios.completo,
        borderWidth: 1,
        borderColor: colores.fichaBorde,
        backgroundColor: colores.ficha,
        boxShadow: colores.fichaSombra,
      }}
    >
      {botones.map(({ icono, etiqueta, alPulsar, inactivo = false, puesto }) => (
        <Pulsable
          key={etiqueta}
          onPress={alPulsar}
          disabled={inactivo}
          accessibilityLabel={etiqueta}
          accessibilityState={{
            disabled: inactivo,
            ...(puesto === undefined ? {} : { selected: puesto }),
          }}
          estiloInterior={{
            // El borde ya cuenta: redondo entero, mide lo que un dedo.
            width: AREA_TACTIL_MINIMA - 2,
            height: AREA_TACTIL_MINIMA - 2,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: inactivo ? 0.45 : 1,
          }}
          hitSlop={2}
        >
          <Icono nombre={icono} color={colores.textoPrincipal} tamano={20} />
        </Pulsable>
      ))}
    </View>
  );
}
