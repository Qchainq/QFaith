// «Esta vez no hubo», y volver a contarla, con lo que falle si falla.
import { falloDeLoUltimo } from '@shared/errores/fallos';

import type { Vez } from '../use-cases/pagos';
import { useSaltarVeces } from './useFinanzas';

export function useSaltar() {
  const accion = useSaltarVeces();
  return {
    trabajando: accion.isPending,
    /** Clave de i18n. */
    fallo: falloDeLoUltimo([accion, 'errores.cambio']),
    saltar: (veces: readonly Vez[], si = true): void => accion.mutate({ veces, saltar: si }),
  };
}
