// Lo que es del servidor y no de este teléfono: una lectura en grupo, lo que otra persona
// enseña de su proceso.
//
// Sin red se enseña lo último que se vio, y se dice que es de antes.
import { useQuery, type QueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { configuracion } from '@shared/constants/configuracion';
import { mensajeDeFallo, type CargaFallida } from '@shared/errores/fallos';

/** Se vuelve a probar sola mientras falle: nadie avisa de que ha vuelto la conexión. */
export const insistiendo = ({
  state,
}: {
  readonly state: { readonly status: string };
}): number | false => (state.status === 'error' ? configuracion.sincronizacion.intervaloMs : false);

/** Que no se pueda guardar la copia no impide enseñar lo que ha llegado. */
export const siSePuede = async (guardar: Promise<unknown>): Promise<void> => {
  await guardar.catch(() => undefined);
};

export interface LoDelServidor<T> {
  /** Lo de ahora o, si no ha llegado, lo último que se vio. */
  readonly datos: T | undefined;
  readonly cargando: boolean;
  /** No hay nada que enseñar, ni de ahora ni de antes. */
  readonly sinCargar: CargaFallida | null;
  /** Lo que se ve es de otro rato: ahora mismo no se ha podido traer. */
  readonly deAntes: boolean;
  /** Es lo que hay ahora: de lo que no esté se puede decir que ya no está. */
  readonly alDia: boolean;
  /** El servidor todavía no sabe de esto. */
  readonly noDisponible: boolean;
  readonly alReintentar: () => void;
}

/** Con `null`, el servidor no sabe de esto. */
interface Contestado<T> {
  readonly hay: T | null;
}

/** Lo que contesta el servidor y, mientras no conteste, lo que se guardó la última vez. */
export function useLoDelServidor<T>(parametros: {
  readonly clave: readonly unknown[];
  readonly claveVista: readonly unknown[];
  readonly traer: () => Promise<T>;
  readonly vista: () => Promise<T | null>;
  /** No es un fallo de ahora, que insistiendo pueda pasarse. */
  readonly noSabeDeEsto: (causa: unknown) => boolean;
  readonly activo?: boolean;
}): LoDelServidor<T> {
  const { activo = true } = parametros;
  const ahora = useQuery({
    queryKey: parametros.clave,
    queryFn: async (): Promise<Contestado<T>> => {
      try {
        return { hay: await parametros.traer() };
      } catch (causa) {
        if (parametros.noSabeDeEsto(causa)) return { hay: null };
        throw causa;
      }
    },
    enabled: activo,
    // Es de más gente, y cambia sin que aquí se haga nada: al entrar se mira otra vez.
    staleTime: 0,
    refetchInterval: insistiendo,
  });
  const vista = useQuery({
    queryKey: parametros.claveVista,
    queryFn: parametros.vista,
    enabled: activo && (ahora.data?.hay ?? null) === null,
    staleTime: 0,
  });
  const noDisponible = ahora.data !== undefined && ahora.data.hay === null;
  const datos = ahora.data?.hay ?? vista.data ?? undefined;
  const { refetch } = ahora;
  const alReintentar = useCallback((): void => void refetch(), [refetch]);
  return {
    datos,
    cargando: datos === undefined && !noDisponible && (!ahora.isError || vista.isPending),
    sinCargar:
      datos === undefined && ahora.isError && !vista.isPending
        ? { error: mensajeDeFallo(ahora.error, 'errores.cargar'), alReintentar }
        : null,
    deAntes: datos !== undefined && (ahora.isError || noDisponible),
    alDia: !noDisponible && ahora.isSuccess,
    noDisponible,
    alReintentar,
  };
}

/** Lo último que se trajo en esta sesión, si algo. */
export const leerLoDelServidor = <T>(
  cliente: QueryClient,
  clave: readonly unknown[],
): T | undefined => cliente.getQueryData<Contestado<T>>(clave)?.hay ?? undefined;

/** Quita algo de lo que se trajo, sin esperar a volver a preguntar: podría no haber red. */
export const cambiarLoDelServidor = <T>(
  cliente: QueryClient,
  clave: readonly unknown[],
  cambio: (hay: T) => T,
): void =>
  void cliente.setQueryData<Contestado<T>>(clave, (antes) =>
    antes === undefined || antes.hay === null ? antes : { hay: cambio(antes.hay) },
  );

/** Deja puesto lo que se acaba de traer por otro camino, sin preguntarlo otra vez. */
export const ponerLoDelServidor = <T>(
  cliente: QueryClient,
  clave: readonly unknown[],
  hay: T,
): void => void cliente.setQueryData<Contestado<T>>(clave, { hay });
