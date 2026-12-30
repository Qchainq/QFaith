import { NavigationContext } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { useCallback, useContext, useEffect, useMemo } from 'react';

import { useApuntes } from '@modules/agenda/hooks/useAgenda';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { diaDe } from '@shared/i18n/fechas';
import { useAlVolverAVerse } from '@shared/navigation/alVolverAVerse';

import { desdeCuando } from '../models/progreso';
import { contarLaSemana, type LoDeEstosDias, type Semana } from '../models/semana';
import { crearRepositorioProgreso } from '../repositories/repositorioProgreso';
import { loHechoEnLaAgenda } from '../use-cases/loHechoEnLaAgenda';

export interface HechosRecientes {
  /** Lo hecho en los últimos treinta días, o `null` mientras no se sabe. */
  readonly hay: LoDeEstosDias | null;
  readonly fallida: boolean;
  readonly volverAContar: () => void;
}

/**
 * Lo hecho en los últimos treinta días, de todos los sitios donde se cuenta.
 *
 * Se pide una vez por pantalla y se le da a `useTuSemana` y a `useMetas`: así se lee una sola
 * vez para las dos. Lo de la agenda es la misma consulta que ya usa `useAgenda`. Se vuelve a
 * contar cuando la pantalla está delante otra vez, y cuando se guarda algo estando delante: en
 * Inicio se marca un hábito sin salir de él.
 */
export function useHechosRecientes(ahora: Date): HechosRecientes {
  const { almacen, motor, usuarioId } = useSincronizacion();
  const repositorio = useMemo(() => crearRepositorioProgreso(almacen), [almacen]);
  const desde = desdeCuando('mes', diaDe(ahora.toISOString())) ?? '';

  const consulta = useQuery({
    queryKey: ['progreso', usuarioId, 'recientes', desde],
    queryFn: async () => ({
      hechos: await repositorio.hechos(desde),
      capitulos: await repositorio.diasConCapitulo(desde),
    }),
    staleTime: 0,
  });
  const { data, isLoadingError, refetch } = consulta;
  // Sin cancelar la que esté en marcha: al abrirse la pantalla ya se está leyendo.
  const volverAContar = useCallback(() => void refetch({ cancelRefetch: false }), [refetch]);
  useAlVolverAVerse(volverAContar);

  const navegacion = useContext(NavigationContext);
  useEffect(
    () =>
      motor.alEscribir(() => {
        // Lo que se escribe en otra pantalla ya se contará al volver.
        if (navegacion?.isFocused() ?? true) void refetch();
      }),
    [motor, navegacion, refetch],
  );

  const { data: agenda, isLoadingError: sinAgenda } = useApuntes();
  const hay = useMemo(
    () =>
      data === undefined || agenda === undefined
        ? null
        : { ...data, ...loHechoEnLaAgenda(agenda.apuntes, desde, ahora) },
    [data, agenda, desde, ahora],
  );
  return { hay, fallida: isLoadingError || sinAgenda, volverAContar };
}

/**
 * «Tu semana»: hasta tres cosas hechas, y los días que tuvieron algo. `null` mientras no se
 * sabe.
 */
export const useTuSemana = ({ hay }: HechosRecientes, ahora: Date): Semana | null =>
  useMemo(
    () => (hay === null ? null : contarLaSemana(hay, diaDe(ahora.toISOString()))),
    [hay, ahora],
  );
