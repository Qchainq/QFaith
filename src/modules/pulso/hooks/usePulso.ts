// Puente entre la pantalla del Pulso y el repositorio.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import type { DesdeFormulario } from '@shared/database/tipos';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import { fechaDeHoy, type BorradorPulso, type Despues, type Pulso } from '../models/pulso';
import { crearRepositorioPulso, type RepositorioPulso } from '../repositories/repositorioPulso';

export const clavesConsulta = {
  hoy: (usuarioId: string, fecha: string) => ['pulso', usuarioId, 'dia', fecha] as const,
};

// No hay hook de historial a propósito. El repositorio sabe listar los días
// —hace falta para exportar y para la papelera—, pero la pantalla no los
// enseña: ver «llevas cuatro días triste» no ayuda a nadie a estar mejor
// (invariante 12).

export function useRepositorioPulso(): RepositorioPulso {
  const { motor, almacen, usuarioId } = useSincronizacion();

  return useMemo(
    () =>
      crearRepositorioPulso({
        motor,
        almacen,
        usuarioId,
        clavePulso: () => claveDeDominio('pulso'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [motor, almacen, usuarioId],
  );
}

/** Lo de un día, tal como esté ahora. */
export function useBuscarPulso(): (fecha: string) => Promise<Pulso | null> {
  return useRepositorioPulso().deLaFecha;
}

/** Con qué identificador se guarda lo de un día. */
export function useIdDelPulso(): (fecha: string) => string {
  return useRepositorioPulso().idDelDia;
}

export function usePulsoDeHoy(hoy: string = fechaDeHoy()) {
  const repositorio = useRepositorioPulso();
  const { usuarioId } = useSincronizacion();

  return useQuery({
    queryKey: clavesConsulta.hoy(usuarioId, hoy),
    queryFn: () => repositorio.deLaFecha(hoy),
  });
}

export function useGuardarPulso() {
  const repositorio = useRepositorioPulso();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();

  return useMutation({
    mutationFn: (borrador: DesdeFormulario<BorradorPulso>) => repositorio.guardar(borrador),
    onSuccess: (guardado) => {
      // Enseguida: lo que se preparó no espera a que se vuelva a leer lo que se acaba de escribir.
      cliente.setQueryData(clavesConsulta.hoy(usuarioId, guardado.fecha), guardado);
      void cliente.invalidateQueries({ queryKey: ['pulso', usuarioId] });
    },
  });
}

/** Cómo se está después, en lo que se respondió ese día. */
export function useAnotarDespues(fecha: string) {
  const repositorio = useRepositorioPulso();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();

  return useMutation({
    // De una en una: quien cambia de idea enseguida deja la última, y no la que tarde más.
    scope: { id: `pulso/${fecha}` },
    mutationFn: (despues: Despues) => repositorio.anotarDespues(fecha, despues),
    onSuccess: () => {
      void cliente.invalidateQueries({ queryKey: ['pulso', usuarioId] });
    },
  });
}
