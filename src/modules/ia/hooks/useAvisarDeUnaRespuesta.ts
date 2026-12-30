import { useMutation } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { tokenAcceso } from '@shared/services/auth/servicioAutenticacion';
import { crearClienteRest } from '@shared/services/supabase/rest';

import type { AvisoDeRespuesta } from '../models/avisoDeRespuesta';
import { crearRepositorioAvisos, type RepositorioAvisos } from '../repositories/repositorioAvisos';
import { avisarDeUnaRespuesta } from '../use-cases/avisarDeUnaRespuesta';

export function useAvisarDeUnaRespuesta(repositorio?: RepositorioAvisos) {
  const { usuarioId } = useSincronizacion();
  const elegido = useMemo(
    () =>
      repositorio ??
      crearRepositorioAvisos(
        crearClienteRest({ proveerToken: async () => tokenAcceso(usuarioId) }),
      ),
    [repositorio, usuarioId],
  );
  return useMutation({
    mutationFn: (aviso: Pick<AvisoDeRespuesta, 'id' | 'motivo'>) =>
      avisarDeUnaRespuesta(elegido, aviso),
  });
}
