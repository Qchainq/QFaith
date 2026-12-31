// Marcar una lectura desde fuera de Planes: en la agenda, en Inicio o al acabar un capítulo.
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';

import { diaDeClave } from '../models/plan';
import { clavesConsulta, usePlanesGuardados, useRepositorioSeguimiento } from './usePlanes';

export interface LecturaPorAlternar {
  /** `claveDeDia`. */
  readonly clave: string;
  /** Si ahora está leída: entonces se le quita. */
  readonly leida: boolean;
}

/** La da por leída, o deshace haberla dado. Lo que se escribió en ella se queda. */
export function useAlternarLectura() {
  const repositorio = useRepositorioSeguimiento();
  const guardados = usePlanesGuardados().data;
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();

  return useMutation({
    // De una en una: dos toques seguidos no pueden adelantar el plan dos veces.
    scope: { id: 'planes/alternar' },
    mutationFn: async ({ clave, leida }: LecturaPorAlternar) => {
      const { inscripcionId, numero } = diaDeClave(clave);
      const inscripcion = await repositorio.obtener(inscripcionId);
      const totalDias =
        inscripcion === null ? undefined : guardados?.get(inscripcion.planId)?.plan.dias;
      if (totalDias === undefined) throw new Error('Ese plan no está en este teléfono');
      const cual = { inscripcionId, numero, totalDias };
      return leida ? repositorio.desmarcarDia(cual) : repositorio.completarDia(cual);
    },
    onSuccess: () =>
      cliente.invalidateQueries({ queryKey: clavesConsulta.inscripciones(usuarioId) }),
  });
}
