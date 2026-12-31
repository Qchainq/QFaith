// Puente entre las pantallas y las personas que se acompañan.
//
// Solo sabe de ellas, y no de lo que se tiene con cada una: la agenda pregunta aquí por los
// cumpleaños y los avisos, y si esto preguntara a su vez por la agenda darían vueltas.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { leerClaveDeAcompanar } from '@modules/acompanamiento/models/claves';
import { useFuentesEntreDos } from '@modules/acompanamiento/hooks/useEntreDos';
import {
  useRefrescarAcompanamientos,
  useRepositorioRegistros,
} from '@modules/acompanamiento/hooks/useRegistros';
import { TIPO_ACOMPANAMIENTO } from '@modules/acompanamiento/repositories/repositorioRegistros';
import { retirarLoDe } from '@modules/acompanamiento/use-cases/apuntar';
import { retirarYa } from '@modules/acompanamiento/use-cases/retirar';
import { useOlvidarLoAMedias } from '@modules/borradores/hooks/useBorradores';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import type { DesdeFormulario } from '@shared/database/tipos';
import type { Lectura } from '@shared/services/contenido/repositorioCifrado';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import type { BorradorPersona, ContenidoPersona, Persona } from '../models/persona';
import {
  crearRepositorioPersonas,
  TIPO_PERSONA,
  type RepositorioPersonas,
} from '../repositories/repositorioPersonas';
import { guardarPersona } from '../use-cases/prepararPersona';

export const clavesDePersonas = {
  todo: (usuarioId: string) => ['personas', usuarioId] as const,
  lista: (usuarioId: string) => ['personas', usuarioId, 'lista'] as const,
};

export function useRepositorioPersonas(): RepositorioPersonas {
  const { motor, almacen, usuarioId } = useSincronizacion();
  return useMemo(
    () =>
      crearRepositorioPersonas({
        motor,
        almacen,
        usuarioId,
        clave: () => claveDeDominio('agenda'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [motor, almacen, usuarioId],
  );
}

/** Todas. Al releer solo se abre lo que haya cambiado. */
export function usePersonas() {
  const repositorio = useRepositorioPersonas();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  const queryKey = clavesDePersonas.lista(usuarioId);
  return useQuery({
    queryKey,
    queryFn: () => repositorio.leer(cliente.getQueryData<Lectura<ContenidoPersona>>(queryKey)),
    // Lleva dentro un mapa: compararlo dato a dato costaría más que volver a pintar.
    structuralSharing: false,
  });
}

/** Cómo se llaman, para proponerlos donde se escriba con quién. */
export function useNombresConocidos(): readonly string[] {
  const personas = usePersonas().data?.todos;
  return useMemo(
    () => (personas ?? []).map(({ nombre }) => nombre).sort((a, b) => a.localeCompare(b)),
    [personas],
  );
}

/** Una sola, para quien llega a ella sin pasar por la lista. */
export function useBuscarPersona(): (id: string) => Promise<Persona | null> {
  return useRepositorioPersonas().obtener;
}

function useRefresco(): () => Promise<void> {
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  return () => cliente.invalidateQueries({ queryKey: clavesDePersonas.todo(usuarioId) });
}

export function useGuardarPersona() {
  const repositorio = useRepositorioPersonas();
  const refrescar = useRefresco();
  return useMutation({
    mutationFn: (borrador: DesdeFormulario<BorradorPersona>) =>
      guardarPersona(repositorio, borrador),
    // Se espera: al volver, ya está en su sitio.
    onSuccess: refrescar,
  });
}

/**
 * A la papelera, y con ella su proceso: si vuelve, vuelve con él. Sus citas y sus oraciones
 * están en otros sitios, y ahí se quedan.
 */
export function useEliminarPersona() {
  const repositorio = useRepositorioPersonas();
  const acompanamientos = useRepositorioRegistros();
  const entreDos = useFuentesEntreDos();
  const refrescarAcompanamientos = useRefrescarAcompanamientos();
  const refrescar = useRefresco();
  const olvidar = useOlvidarLoAMedias();
  return useMutation({
    mutationFn: async (id: string) => {
      // Antes lo suyo: si se corta a medias, ella sigue ahí para volver a intentarlo.
      const participaba = await retirarLoDe(acompanamientos, id);
      await repositorio.eliminar(id);
      // Sin esperarlo: aquí ya está hecho, y puede no haber red.
      if (participaba !== null) void retirarYa(entreDos, participaba);
      await olvidar(TIPO_PERSONA, (clave) => clave === id);
      await olvidar(TIPO_ACOMPANAMIENTO, (clave) => leerClaveDeAcompanar(clave)?.de === id);
    },
    onSettled: refrescarAcompanamientos,
    onSuccess: refrescar,
  });
}
