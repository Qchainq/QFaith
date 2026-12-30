// Puente entre las pantallas y los encuentros.
//
// Lo que se escribe en ellos va de uno en uno (`EN_FILA`): los puntos se guardan solos, y dos
// seguidos leerían los dos lo de antes. También hacen cola los cambios de la cita, que se los
// llevan a otro día.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useOlvidarLoAMedias } from '@modules/borradores/hooks/useBorradores';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import type { DesdeFormulario } from '@shared/database/tipos';
import { diaDe } from '@shared/i18n/fechas';
import type { Paso } from '@shared/services/contenido/lider';
import type { Lectura } from '@shared/services/contenido/repositorioCifrado';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import { claveDeFormulario, leerQueSeEscribe } from '../models/clave';
import type { ContenidoEncuentro } from '../models/encuentro';
import type { LecturaAgenda } from '../repositories/repositorioAgenda';
import {
  crearRepositorioEncuentros,
  type RepositorioEncuentros,
} from '../repositories/repositorioEncuentros';
import { buscarLoDe, type DeQue, type LoDeLaVez, type LoDeUna } from '../use-cases/encuentros';
import {
  acordar,
  cambiarPuntos,
  escribirNotas,
  guardarCharla,
  quitarEncuentro,
  traerPuntos,
  type Acuerdo,
  type CambioDeNotas,
  type Charla,
  type DondeSeGuardan,
} from '../use-cases/gestionEncuentros';
import { clavesDeAgenda, useRepositorioAgenda } from './useRepositorioAgenda';

export const clavesDeEncuentros = {
  todo: (usuarioId: string) => ['encuentros', usuarioId] as const,
  lista: (usuarioId: string) => ['encuentros', usuarioId, 'lista'] as const,
};

export function useRepositorioEncuentros(): RepositorioEncuentros {
  const { motor, almacen, usuarioId } = useSincronizacion();
  return useMemo(
    () =>
      crearRepositorioEncuentros({
        motor,
        almacen,
        usuarioId,
        clave: () => claveDeDominio('agenda'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [motor, almacen, usuarioId],
  );
}

/** Todos. Al releer solo se abre lo que haya cambiado. */
export function useEncuentros() {
  const repositorio = useRepositorioEncuentros();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  const queryKey = clavesDeEncuentros.lista(usuarioId);
  return useQuery({
    queryKey,
    queryFn: () => repositorio.leer(cliente.getQueryData<Lectura<ContenidoEncuentro>>(queryKey)),
    // Lleva dentro un mapa: compararlo dato a dato costaría más que volver a pintar.
    structuralSharing: false,
  });
}

export const EN_FILA = { id: 'agenda/encuentros' } as const;

/** Lo que piden los casos de uso para leer y escribir encuentros. */
export function useDondeSeGuardan(): DondeSeGuardan {
  const repositorio = useRepositorioEncuentros();
  const agenda = useRepositorioAgenda();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  return useMemo(
    () => ({
      // Lo ya abierto no se vuelve a abrir: esto se lee en cada punto que se marca.
      agenda: {
        ...agenda,
        leer: () =>
          agenda.leer(cliente.getQueryData<LecturaAgenda>(clavesDeAgenda.apuntes(usuarioId))),
      },
      encuentros: {
        leer: () =>
          repositorio.leer(
            cliente.getQueryData<Lectura<ContenidoEncuentro>>(clavesDeEncuentros.lista(usuarioId)),
          ),
        guardar: repositorio.guardar,
        eliminar: repositorio.eliminar,
        idParaCrear: repositorio.idParaCrear,
      },
    }),
    [agenda, cliente, repositorio, usuarioId],
  );
}

/** Los acuerdos son tareas: lo que cambia aquí se ve también en la agenda. */
export function useRefrescarEncuentros(): () => Promise<void> {
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  return async () => {
    await Promise.all([
      cliente.invalidateQueries({ queryKey: clavesDeEncuentros.todo(usuarioId) }),
      cliente.invalidateQueries({ queryKey: clavesDeAgenda.todo(usuarioId) }),
    ]);
  };
}

function useEscribir<P, R>(escribir: (donde: DondeSeGuardan, pedido: P) => Promise<R>) {
  const donde = useDondeSeGuardan();
  const refrescar = useRefrescarEncuentros();
  return useMutation({
    scope: EN_FILA,
    mutationFn: (pedido: P) => escribir(donde, pedido),
    // Se espera: al volver, lo escrito ya está en su sitio. También si falla: ha podido
    // guardarse una parte, y se enseña lo que hay.
    onSettled: refrescar,
  });
}

export interface CambioDePuntos {
  readonly de: DeQue;
  readonly antes: readonly Paso[];
  readonly ahora: readonly Paso[];
}

export const useCambiarPuntos = () =>
  useEscribir((donde, { de, ...cambio }: CambioDePuntos) => cambiarPuntos(donde, de, cambio));

export const useTraerPuntos = () =>
  useEscribir((donde, { de, puntos }: { readonly de: DeQue; readonly puntos: readonly Paso[] }) =>
    traerPuntos(donde, de, puntos),
  );

export const useEscribirNotas = () =>
  useEscribir((donde, { de, ...cambio }: CambioDeNotas & { readonly de: DeQue }) =>
    escribirNotas(donde, de, cambio),
  );

export const useAcordar = () =>
  useEscribir((donde, { de, ...acuerdo }: Acuerdo & { readonly de: DeQue | null }) =>
    acordar(donde, de, acuerdo),
  );

export const useGuardarCharla = () =>
  useEscribir((donde, charla: DesdeFormulario<Charla>) =>
    guardarCharla(donde, charla, diaDe(new Date().toISOString())),
  );

/** Se lleva también lo que se estuviera cambiando de él. */
export function useQuitarEncuentro() {
  const olvidar = useOlvidarLoAMedias();
  return useEscribir(async (donde, { ids, apunteId, dia }: LoDeLaVez) => {
    await quitarEncuentro(donde, ids[0]);
    const suyos = [...ids, claveDeFormulario({ id: apunteId, dia })];
    await olvidar('encounters', (clave) => suyos.includes(leerQueSeEscribe(clave).cual));
  });
}

/** Lo que se nombra desde fuera: quien llega puede no haber leído nada todavía. */
export function useBuscarLoDe(): (clave: string) => Promise<LoDeUna | null> {
  const { encuentros, agenda } = useDondeSeGuardan();
  return async (clave) =>
    buscarLoDe(clave, {
      encuentros: (await encuentros.leer()).todos,
      apuntes: (await agenda.leer()).apuntes,
    });
}
