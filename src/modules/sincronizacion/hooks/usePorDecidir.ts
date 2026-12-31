// Puente entre la pantalla de cambios por decidir y sus casos de uso.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import { useSincronizacion } from '../services/contextoSincronizacion';
import {
  decidir,
  listarPorDecidir,
  type Decision,
  type DependenciasPorDecidir,
} from '../use-cases/porDecidir';
import { contarLoQueQueda } from '../use-cases/sincronizarConEstado';

function useDependencias(): DependenciasPorDecidir {
  const { motor, almacen, usuarioId } = useSincronizacion();
  return useMemo(
    () => ({
      motor,
      almacen,
      usuarioId,
      claveDeDominio,
      claveHash: () => clavesDerivadas().claveHash,
    }),
    [motor, almacen, usuarioId],
  );
}

export function usePorDecidir() {
  const dependencias = useDependencias();
  return useQuery({
    queryKey: ['porDecidir', dependencias.usuarioId],
    queryFn: () => listarPorDecidir(dependencias),
  });
}

export function useDecidir() {
  const dependencias = useDependencias();
  const consultas = useQueryClient();

  return useMutation({
    mutationFn: (decision: Decision) => decidir(dependencias, decision),
    // Se refresca también si falla: puede que lo que se veía ya no esté, y
    // entonces insistir fallaría siempre.
    onSettled: async () => {
      await contarLoQueQueda(dependencias.motor);
      // Todas y no solo esta: lo elegido se ve en el diario, en la oración o
      // donde viva, y sus recordatorios pueden cambiar. Se espera a la lista, y no a las
      // demás: alguna pregunta a la red.
      const lista = consultas.invalidateQueries({
        queryKey: ['porDecidir', dependencias.usuarioId],
      });
      void consultas.invalidateQueries();
      await lista;
    },
    // Repetir una decisión sin que nadie lo pida no es un reintento inocuo.
    retry: false,
  });
}
