// En qué partes de una predicación hay algo escrito que no se pudo guardar.
//
// Lo que se da y lo que se comparte sale de lo guardado: quien escribió algo que no está ahí
// tiene que enterarse antes de ponerse delante de la gente.
import { useQuery } from '@tanstack/react-query';

import { clavesConsulta, useRepositorioBorradores } from '@modules/borradores/hooks/useBorradores';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';

import { leerClaveDeParte } from '../models/clave';
import type { ParteDelTaller } from '../models/predicacion';
import { TIPO_PREDICACION } from '../repositories/repositorioPredicaciones';

const NADA: readonly ParteDelTaller[] = [];

export function useLoQueNoSeGuardo(id: string): readonly ParteDelTaller[] {
  const repositorio = useRepositorioBorradores();
  const { usuarioId } = useSincronizacion();
  const { data } = useQuery({
    queryKey: [...clavesConsulta.pendientes(usuarioId), 'taller', id],
    queryFn: async () =>
      (await repositorio.listar()).flatMap(({ tipo, clave }) => {
        const suya = tipo === TIPO_PREDICACION ? leerClaveDeParte(clave) : null;
        return suya?.id === id ? [suya.parte] : [];
      }),
    // Se viene de escribir: lo de hace un momento ya no vale.
    staleTime: 0,
    gcTime: 0,
  });
  return data ?? NADA;
}
