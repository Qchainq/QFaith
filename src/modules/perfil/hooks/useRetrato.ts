// La foto que se pone la persona, y cómo la cambia.
//
// Se guarda cifrada, con lo que es solo suyo (`esquemaRetrato`). Es suya y de nadie más: quien
// pinte a otra persona no la busca aquí, porque no está.
import { useMutation } from '@tanstack/react-query';

import { useGuardarRetrato, useOrganizado } from '@modules/agenda/hooks/useOrganizar';
import type { DeDondeElRetrato } from '@shared/services/storage/selectorDeArchivos';
import { elegirRetrato } from '@shared/services/storage/selectorDeArchivosExpo';
import { hastaDesbloquear } from '@shared/state/hastaDesbloquear';

/** Lista para `Monograma`. `null` si no tiene, o mientras se abre: se ve la inicial. */
export function useRetrato(): string | null {
  return useOrganizado().retrato;
}

/** Quitarla se hace con `null`. */
export function useCambiarRetrato() {
  const { mutateAsync: guardar } = useGuardarRetrato();
  return useMutation({
    /** `false` si se cerró sin elegir ninguna: lo que había sigue igual. */
    mutationFn: async (deDonde: DeDondeElRetrato | null): Promise<boolean> => {
      const foto = deDonde === null ? null : await elegirRetrato(deDonde);
      if (deDonde !== null && foto === null) return false;
      // Se puede tardar en elegirla más que el plazo de bloqueo, y sin clave no se cifra.
      await hastaDesbloquear();
      await guardar(foto);
      return true;
    },
  });
}
