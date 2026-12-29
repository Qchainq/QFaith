// Por quién se está orando. No sale de este teléfono.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import type { Recibida } from '../models/compartir';
import { crearRepositorioOrando, type RepositorioOrando } from '../repositories/repositorioOrando';

// Aparte de lo demás de la iglesia: no hay que preguntarlo otra vez porque cambie algo allí.
const claveDeOrando = (usuarioId: string) => ['orando', usuarioId] as const;

function useRepositorioOrando(): RepositorioOrando {
  const { almacen, usuarioId } = useSincronizacion();
  return useMemo(
    () =>
      crearRepositorioOrando({
        almacen,
        usuarioId,
        claveOracion: () => claveDeDominio('oracion'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [almacen, usuarioId],
  );
}

export function useOrando() {
  const repositorio = useRepositorioOrando();
  const { usuarioId } = useSincronizacion();
  return useQuery({ queryKey: claveDeOrando(usuarioId), queryFn: () => repositorio.listar() });
}

export function useAlternarOrando(recibidas: readonly Recibida[]) {
  const repositorio = useRepositorioOrando();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: ({ peticionId }: Recibida) =>
      repositorio.alternar(
        peticionId,
        recibidas.map((una) => una.peticionId),
      ),
    onSettled: () => cliente.invalidateQueries({ queryKey: claveDeOrando(usuarioId) }),
  });
}
