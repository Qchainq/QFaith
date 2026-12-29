// La caja de un campo: la misma para escribir, para elegir una fecha y para una lista.
import type { ViewStyle } from 'react-native';

import type { Tema } from '@shared/theme/ProveedorTema';

export type EstadoDeCampo = 'normal' | 'activo' | 'error';

/** El borde de más se resta de dentro: al tocarlo, lo escrito no se mueve. */
export function cajaDeCampo(
  { delCampo: colores, espaciado, radios }: Tema,
  estado: EstadoDeCampo,
): ViewStyle {
  const borde = estado === 'normal' ? 1 : 2;
  return {
    minHeight: 52,
    borderWidth: borde,
    borderRadius: radios.md + 2,
    borderColor: {
      normal: colores.campoBorde,
      activo: colores.acento,
      error: colores.error,
    }[estado],
    paddingHorizontal: espaciado.md + 1 - borde,
    paddingVertical: espaciado.sm + 5 - borde,
    backgroundColor: colores.campo,
  };
}
