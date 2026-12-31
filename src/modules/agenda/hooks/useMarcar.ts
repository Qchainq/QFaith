// Marcar algo del día, sea de lo que sea: cada cosa se guarda en su sitio.
import { useAlternarDia } from '@modules/habitos/hooks/useHabitos';
import { useAlternarLectura } from '@modules/planes/hooks/useAlternarLectura';
import { useMarcarPaso } from '@modules/predicaciones/hooks/usePredicaciones';
import { leerClaveDePaso } from '@modules/predicaciones/models/clave';
import { useAlternarHecha } from '@modules/sermones/hooks/useSermones';
import { falloDeLoUltimo } from '@shared/errores/fallos';

import type { Renglon } from '../models/renglon';
import { useAlternarTarea } from './useAgenda';

export interface Marcar {
  readonly marcar: (renglon: Renglon) => void;
  /** Clave de i18n de lo último que se marcó, si no salió. */
  readonly fallo: string | null;
  readonly olvidarFallo: () => void;
}

export function useMarcar(): Marcar {
  const tarea = useAlternarTarea();
  const habito = useAlternarDia();
  const accion = useAlternarHecha();
  const paso = useMarcarPaso();
  const lectura = useAlternarLectura();
  return {
    marcar: ({ de, id, dia, hecho }) => {
      const suPaso = de === 'paso' ? leerClaveDePaso(id) : null;
      if (de === 'habito') {
        habito.mutate({ habitoId: id, fecha: dia });
      } else if (de === 'lectura') lectura.mutate({ clave: id, leida: hecho === true });
      else if (de === 'sermon') accion.mutate(id);
      else if (suPaso !== null) paso.mutate({ ...suPaso, hecho: hecho !== true });
      else tarea.mutate({ id, dia });
    },
    fallo: falloDeLoUltimo(
      [tarea, 'errores.cambio'],
      [habito, 'errores.cambio'],
      [accion, 'errores.cambio'],
      [paso, 'errores.cambio'],
      [lectura, 'errores.cambio'],
    ),
    olvidarFallo: () => {
      tarea.reset();
      habito.reset();
      accion.reset();
      paso.reset();
      lectura.reset();
    },
  };
}
