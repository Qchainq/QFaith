// Lo que se ofrece organizar ahora, y dejarlo para otra vez.
import { useEstadoSincronizacion } from '@shared/state/estadoSincronizacion';

import type { Ahora } from '../use-cases/organizar/huecos';
import { loQueToca, type LoQueToca } from '../use-cases/organizar/loQueToca';
import { useCambiarDia, useDejarLaSemana, type Organizado } from './useOrganizar';

export interface Ofrecimiento {
  readonly toca: LoQueToca;
  readonly alDejar: () => void;
}

/** `null` si ahora no viene a cuento nada, o si todavía no se sabe. */
export function useLoQueToca(
  organizado: Organizado,
  cuando: Ahora,
  deAntes: number,
): Ofrecimiento | null {
  const dejarLaSemana = useDejarLaSemana();
  const cambiarDia = useCambiarDia();
  const llegando = useEstadoSincronizacion(({ porTraer }) => porTraer === 'llegando');
  // Sin haberlo leído, o en un teléfono nuevo al que aún le llega, se ofrecería lo ya hecho.
  if (llegando || organizado.cargando || organizado.sinCargar !== null) return null;
  // Se va con el toque, sin esperar a que se guarde. Si no se pudiera guardar, vuelve.
  if (dejarLaSemana.isPending || cambiarDia.isPending) return null;
  const toca = loQueToca({ ...organizado, cuando, deAntes });
  if (toca === null) return null;
  return {
    toca,
    alDejar: () => {
      if (toca.que === 'semana') dejarLaSemana.mutate(toca.lunes);
      else if (toca.que === 'manana') {
        cambiarDia.mutate({ dia: toca.dia, cambio: { preparado: true } });
      } else cambiarDia.mutate({ dia: cuando.hoy, cambio: { repasado: true } });
    },
  };
}
