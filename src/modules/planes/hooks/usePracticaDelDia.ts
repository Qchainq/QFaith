// La acción de un día se puede llevar a la agenda. Entonces está en dos sitios, y lo que se diga en
// uno vale en el otro: aquí, del plan a la agenda; al revés, `useAlternarTarea`.
import { useMutation } from '@tanstack/react-query';

import { useMarcarLaAccion } from '@modules/agenda/hooks/useAgenda';

import type { Practica } from '../models/guia';
import { claveDeDia } from '../models/plan';
import { usePonerPractica } from './usePlanes';

export function usePracticaDelDia() {
  const { mutateAsync: ponerEnElPlan } = usePonerPractica();
  const marcarEnLaAgenda = useMarcarLaAccion();
  return useMutation({
    mutationFn: async (dia: {
      readonly inscripcionId: string;
      readonly numero: number;
      readonly practica: Practica | null;
    }): Promise<void> => {
      await ponerEnElPlan(dia);
      // «Esta vez no» no dice nada de la tarea: quien la apuntó puede querer hacerla otro día.
      if (dia.practica === 'paso') return;
      await marcarEnLaAgenda({
        accionDe: claveDeDia(dia.inscripcionId, dia.numero),
        hecha: dia.practica === 'hecha',
      }).catch(() => undefined); // En el plan ya está dicho, que es lo que se ha pedido.
    },
  });
}
