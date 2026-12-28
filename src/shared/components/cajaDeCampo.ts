// La caja de lo que se rellena: la misma para lo que se escribe y lo que se elige.
import type { ViewStyle } from 'react-native';

import type { Tema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export const cajaDeCampo = (tema: Tema, borde: string): ViewStyle => ({
  borderWidth: 1,
  borderColor: borde,
  borderRadius: tema.radios.md,
  backgroundColor: tema.colores.cristal,
  paddingHorizontal: tema.espaciado.md,
  paddingVertical: tema.espaciado.sm + tema.espaciado.xs,
  minHeight: AREA_TACTIL_MINIMA + tema.espaciado.sm,
});
