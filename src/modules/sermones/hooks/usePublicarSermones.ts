// Los sermones de una iglesia, para quien los publica. Van por la red, y en claro.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useUsuarioId } from '@modules/iglesia/hooks/useIglesia';
import { useRepositorioOrganizar } from '@modules/iglesia/hooks/useOrganizar';
import type {
  DatosDeSermon,
  RepositorioOrganizarIglesia,
} from '@shared/services/supabase/repositorioOrganizarIglesia';

type Repositorio = RepositorioOrganizarIglesia | undefined;

/** También los que están a medias y los retirados, que solo ve quien lidera. */
export function useSermonesQuePublico(iglesiaId: string, repositorio: Repositorio) {
  const repo = useRepositorioOrganizar(repositorio);
  const usuarioId = useUsuarioId();
  return useQuery({
    // Cuelga de Sermones: al publicar uno se vuelve a leer la lista de todos.
    queryKey: ['sermones', usuarioId, 'quePublico', iglesiaId] as const,
    queryFn: () => repo.sermones(iglesiaId),
  });
}

export type AccionDePublicar =
  | { readonly hacer: 'guardar'; readonly sermon: DatosDeSermon; readonly publicado: boolean }
  | { readonly hacer: 'retirar'; readonly sermonId: string };

export function usePublicarSermon(repositorio: Repositorio) {
  const repo = useRepositorioOrganizar(repositorio);
  const usuarioId = useUsuarioId();
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (accion: AccionDePublicar) =>
      accion.hacer === 'guardar'
        ? repo.guardarSermon(accion.sermon, accion.publicado)
        : repo.retirarSermon(accion.sermonId),
    // También si falla: lo normal es que lo que se veía ya no fuera así.
    onSettled: () => cliente.invalidateQueries({ queryKey: ['sermones', usuarioId] }),
  });
}
