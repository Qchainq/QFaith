// Por dónde se ha pasado hoy, y apuntarlo.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import type { EstadoPulso } from '@modules/pulso/models/pulso';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import { alAcabar, alPasar, alSaltar, sinAndar, type Andado } from '../models/andado';
import { claveDeComoEsta } from '../models/camino';
import { crearRepositorioAndado } from '../repositories/repositorioAndado';

const claveDeConsulta = (usuarioId: string, hoy: string) => ['camino', usuarioId, hoy] as const;

function useRepositorioAndado() {
  const { almacen, usuarioId } = useSincronizacion();
  return useMemo(
    () =>
      crearRepositorioAndado({
        almacen,
        usuarioId,
        clave: () => claveDeDominio('agenda'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [almacen, usuarioId],
  );
}

/** `undefined` mientras se mira. Si no se puede leer, el camino empieza de nuevo. */
export function useAndado(hoy: string): Andado | undefined {
  const repositorio = useRepositorioAndado();
  const { usuarioId } = useSincronizacion();
  const { data, isError } = useQuery({
    queryKey: claveDeConsulta(usuarioId, hoy),
    queryFn: () => repositorio.leer(hoy),
    // Solo cambia desde aquí.
    staleTime: Infinity,
  });
  return useMemo(() => data ?? (isError ? sinAndar(hoy) : undefined), [data, isError, hoy]);
}

export interface Andar {
  /** Con la clave del paso (`Paso.clave`). */
  readonly pasar: (clave: string) => void;
  readonly saltar: (clave: string) => void;
  /** Se ha llegado al final. */
  readonly acabar: () => void;
}

/**
 * Se ve con el toque, y se guarda después. Si no se pudiera guardar no se dice: no es nada que
 * haya escrito, y mientras la aplicación siga abierta se recuerda igual.
 */
export function useAndar(hoy: string): Andar {
  const repositorio = useRepositorioAndado();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  const { mutate } = useMutation({
    // En fila: dos seguidos parten cada uno de lo que dejó el anterior.
    scope: { id: 'camino/andado' },
    mutationFn: (cambio: (andado: Andado) => Andado) => repositorio.cambiar(hoy, cambio),
    onMutate: async (cambio) => {
      const queryKey = claveDeConsulta(usuarioId, hoy);
      // Lo que se estuviera leyendo aún no lo lleva, y lo taparía.
      await cliente.cancelQueries({ queryKey });
      cliente.setQueryData<Andado>(queryKey, (suyo) => cambio(suyo ?? sinAndar(hoy)));
    },
  });
  return useMemo(
    () => ({
      pasar: (clave) => mutate((andado) => alPasar(andado, clave)),
      saltar: (clave) => mutate((andado) => alSaltar(andado, clave)),
      acabar: () => mutate(alAcabar),
    }),
    [mutate],
  );
}

/**
 * Quien ha recorrido lo que se le preparó al decir cómo está ya ha leído y ha orado: en el camino
 * de hoy, esa lectura y esa oración constan, haya dicho o no cómo se siente después.
 */
export function useAlAcompanar(hoy: string): (estado: EstadoPulso) => void {
  const { pasar } = useAndar(hoy);
  return useCallback(
    (estado) => {
      pasar(claveDeComoEsta('lee', estado));
      pasar(claveDeComoEsta('ora', estado));
    },
    [pasar],
  );
}
