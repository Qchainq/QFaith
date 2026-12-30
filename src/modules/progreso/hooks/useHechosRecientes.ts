import { NavigationContext } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { useCallback, useContext, useEffect, useMemo } from 'react';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { cargaFallida, type CargaFallida } from '@shared/errores/fallos';
import { diaDe } from '@shared/i18n/fechas';
import { useAlVolverAVerse } from '@shared/navigation/alVolverAVerse';

import { desdeCuando, type Hecho } from '../models/progreso';
import { contarLaSemana, type Semana } from '../models/semana';
import { crearRepositorioProgreso } from '../repositories/repositorioProgreso';
import { useTodoLoHecho } from './useTodoLoHecho';

export interface HechosRecientes {
  /** Lo hecho en los últimos treinta días, o `null` mientras no se sabe. */
  readonly hechos: readonly Hecho[] | null;
  readonly sinCargar: CargaFallida | null;
}

/**
 * Lo hecho en los últimos treinta días, de todos los sitios donde se cuenta.
 *
 * Se pide una vez por pantalla y se le da a `useTuSemana` y a `useMetas`: así se lee una sola
 * vez para las dos. Se vuelve a contar cuando la pantalla está delante otra vez, y cuando se
 * guarda algo estando delante: en Inicio se marca un hábito sin salir de él.
 */
export function useHechosRecientes(ahora: Date): HechosRecientes {
  const { almacen, motor, usuarioId } = useSincronizacion();
  const repositorio = useMemo(() => crearRepositorioProgreso(almacen), [almacen]);
  const desde = desdeCuando('mes', diaDe(ahora.toISOString()));

  const consulta = useQuery({
    queryKey: ['progreso', usuarioId, 'recientes', desde],
    queryFn: () => repositorio.hechos(desde),
    staleTime: 0,
  });
  const { data, refetch } = consulta;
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

  const { hechos, consultas } = useTodoLoHecho(data, desde, ahora);
  return { hechos, sinCargar: cargaFallida(consulta, ...consultas) };
}

/**
 * «Tu semana»: hasta tres cosas hechas, y los días que tuvieron algo. `null` mientras no se
 * sabe.
 */
export const useTuSemana = ({ hechos }: HechosRecientes, ahora: Date): Semana | null =>
  useMemo(
    () => (hechos === null ? null : contarLaSemana(hechos, diaDe(ahora.toISOString()))),
    [hechos, ahora],
  );
