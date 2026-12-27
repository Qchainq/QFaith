// El fondo de todas las pantallas: un degradado muy leve.
//
// El cristal necesita algo detrás. Sobre un color plano, una tarjeta
// translúcida y una opaca son la misma tarjeta.
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet } from 'react-native';

import { PARADAS_DEL_FONDO } from '@shared/theme/degradado';
import { useTema } from '@shared/theme/ProveedorTema';

export function Fondo() {
  const tema = useTema();
  return (
    <LinearGradient
      colors={tema.colores.degradadoFondo}
      locations={PARADAS_DEL_FONDO}
      style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}
    />
  );
}
