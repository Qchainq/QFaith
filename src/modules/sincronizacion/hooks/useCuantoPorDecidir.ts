import { useDudasDeCuenta } from '@modules/perfil/hooks/usePerfil';
import type { RepositorioPerfil } from '@shared/services/supabase/repositorioPerfil';
import { useEstadoSincronizacion } from '@shared/state/estadoSincronizacion';

/**
 * Cuántas cosas esperan a que la persona elija.
 *
 * Lo escrito lo cuenta la sincronización; el perfil y los ajustes van por su
 * lado. Los avisos llevan a la misma lista, así que cuentan las dos cosas.
 */
export function useCuantoPorDecidir(repositorio?: RepositorioPerfil): number {
  const contenido = useEstadoSincronizacion((estado) => estado.porDecidir);
  return contenido + useDudasDeCuenta(repositorio).length;
}
