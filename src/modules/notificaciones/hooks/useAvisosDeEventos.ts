// Los avisos de los eventos de la iglesia. No salen de este teléfono.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import type { Evento } from '@modules/iglesia/models/iglesia';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import { avisoPara, type Antelacion } from '../models/avisoDeEvento';
import {
  crearRepositorioAvisosDeEventos,
  type RepositorioAvisosDeEventos,
} from '../repositories/repositorioAvisosDeEventos';
import { avisosAlDia, conAvisoDe, type LoAnunciado } from '../use-cases/avisosDeEventos';

const claveDeAvisos = (usuarioId: string) => ['avisosDeEventos', usuarioId] as const;

function useRepositorio(): RepositorioAvisosDeEventos {
  const { almacen, usuarioId } = useSincronizacion();
  return useMemo(
    () =>
      crearRepositorioAvisosDeEventos({
        almacen,
        usuarioId,
        claveAgenda: () => claveDeDominio('agenda'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [almacen, usuarioId],
  );
}

export function useAvisosDeEventos() {
  const repositorio = useRepositorio();
  const { usuarioId } = useSincronizacion();
  return useQuery({ queryKey: claveDeAvisos(usuarioId), queryFn: () => repositorio.listar() });
}

/** De uno en uno: ponerlo y ponerse al día escriben la misma lista. */
const DE_UNO_EN_UNO = { id: 'avisosDeEventos' };

/** Lo pone o lo cambia; con `null`, lo quita. */
export function useAvisarDeEvento() {
  const repositorio = useRepositorio();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  return useMutation({
    scope: DE_UNO_EN_UNO,
    mutationFn: ({ evento, antelacion }: { evento: Evento; antelacion: Antelacion | null }) =>
      repositorio.cambiar((avisos) =>
        conAvisoDe(
          avisos,
          evento.id,
          antelacion === null ? null : avisoPara(evento, antelacion),
          new Date(),
        ),
      ),
    onSettled: () => cliente.invalidateQueries({ queryKey: claveDeAvisos(usuarioId) }),
  });
}

/** Con lo que se acaba de saber de una iglesia, quita los que ya no valen y mueve los demás. */
export function usePonerAvisosAlDia() {
  const repositorio = useRepositorio();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  return useMutation({
    scope: DE_UNO_EN_UNO,
    mutationFn: ({ iglesiaId, anunciado }: { iglesiaId: string; anunciado: LoAnunciado | null }) =>
      repositorio.cambiar((avisos) => avisosAlDia(avisos, iglesiaId, anunciado)),
    onSettled: () => cliente.invalidateQueries({ queryKey: claveDeAvisos(usuarioId) }),
  });
}
