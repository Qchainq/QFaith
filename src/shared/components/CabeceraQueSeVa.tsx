// La cabecera con dibujo, puesta al principio de lo que se desplaza.
import { View } from 'react-native';

import { useHuecos } from '@shared/components/huecos';
import { useTema } from '@shared/theme/ProveedorTema';

/** Lo que se puede tirar de una lista hacia abajo en un iPhone antes de que vuelva. */
const TIRON = 600;

/** `null` en las que la llevan quieta, que son casi todas. */
export function CabeceraQueSeVa() {
  const { espaciado } = useTema();
  const { cabecera, colorDeArriba, lateral, montado = 0 } = useHuecos();
  if (cabecera === undefined) return null;
  return (
    <View style={{ marginHorizontal: -lateral, marginBottom: espaciado.ml - montado }}>
      {/* Al tirar hacia abajo se ve más cabecera, y no el fondo. */}
      <View
        style={{
          position: 'absolute',
          top: -TIRON,
          left: 0,
          right: 0,
          height: TIRON,
          backgroundColor: colorDeArriba,
        }}
      />
      {cabecera}
    </View>
  );
}
