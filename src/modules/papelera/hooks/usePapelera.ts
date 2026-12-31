// Puente entre la pantalla de la papelera y sus casos de uso.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { claveDeDominio } from '@shared/services/keys/servicioClaves';

import {
  contarPapelera,
  listarPapelera,
  restaurar,
  type DependenciasPapelera,
  type EnPapelera,
} from '../use-cases/papelera';

function useDependencias(): DependenciasPapelera {
  const { motor, almacen, usuarioId } = useSincronizacion();
  return useMemo(
    () => ({ motor, almacen, usuarioId, claveDeDominio }),
    [motor, almacen, usuarioId],
  );
}

export function usePapelera(ahora?: Date) {
  const dependencias = useDependencias();
  return useQuery({
    queryKey: ['papelera', dependencias.usuarioId],
    queryFn: () => listarPapelera(dependencias, ahora ?? new Date()),
    // Se borra desde diez módulos y ninguno tiene por qué saber que existe
    // esta lista: se vuelve a mirar cada vez que se abre.
    staleTime: 0,
  });
}

/** Cuántas cosas esperan ahí, o `undefined` mientras no se sepa. */
export function useCuantoEnPapelera(): number | undefined {
  const dependencias = useDependencias();
  return useQuery({
    queryKey: ['papelera', dependencias.usuarioId, 'cuantas'],
    queryFn: () => contarPapelera(dependencias),
    staleTime: 0,
  }).data;
}

export function useRestaurar() {
  const dependencias = useDependencias();
  const consultas = useQueryClient();
  return useMutation({
    mutationFn: (elemento: EnPapelera) => restaurar(dependencias, elemento),
    // Todas: lo restaurado vuelve a la pantalla de su módulo, y un hábito
    // recupera sus recordatorios.
    //
    // Sin esperar a que se relean: alguna pregunta a la red, y sin ella «Restaurar» se
    // quedaba diez segundos dando vueltas con lo suyo ya hecho.
    onSettled: () => void consultas.invalidateQueries(),
    retry: false,
  });
}
