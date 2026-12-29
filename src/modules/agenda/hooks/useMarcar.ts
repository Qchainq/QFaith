// Marcar algo del día, sea de lo que sea: cada cosa se guarda en su sitio.
import { useAlternarDia } from '@modules/habitos/hooks/useHabitos';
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

export function useMarcar(alMarcarHabito?: () => unknown): Marcar {
  const tarea = useAlternarTarea();
  const habito = useAlternarDia();
  const accion = useAlternarHecha();
  return {
    marcar: ({ de, id, dia }) => {
      if (de === 'habito') {
        habito.mutate({ habitoId: id, fecha: dia }, { onSuccess: () => void alMarcarHabito?.() });
      } else if (de === 'sermon') accion.mutate(id);
      else tarea.mutate({ id, dia });
    },
    fallo: falloDeLoUltimo(
      [tarea, 'errores.cambio'],
      [habito, 'errores.cambio'],
      [accion, 'errores.cambio'],
    ),
    olvidarFallo: () => {
      tarea.reset();
      habito.reset();
      accion.reset();
    },
  };
}
