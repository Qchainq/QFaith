// Si se puede entrar con Google o con Apple.
import { useQuery } from '@tanstack/react-query';

import { puertasAbiertas, seVinoPorUna, type Puerta } from '../use-cases/entrarPorPuerta';

/** Cada cuánto se vuelve a preguntar si no contestó: quizá se abrió sin conexión. */
const REINTENTO_MS = 15_000;

const NINGUNA: readonly Puerta[] = [];

/**
 * Las que hay. Mientras no se sepa, o si el servidor no contesta, ninguna: el correo sirve
 * siempre, y un botón que falla al pulsarlo es peor que no tenerlo.
 */
export function usePuertas(hacenFalta: boolean): readonly Puerta[] {
  const { data = NINGUNA } = useQuery({
    queryKey: ['autenticacion', 'puertas'],
    queryFn: puertasAbiertas,
    enabled: hacenFalta,
    refetchInterval: ({ state }) => (state.status === 'error' ? REINTENTO_MS : false),
  });
  return data;
}

/**
 * Si se puede entrar con alguna, **con lo que ya se sabe**: lo que se preguntó antes de entrar,
 * o que quien está dentro vino por una. Es para contar algo de ellas, y eso no merece otra
 * pregunta al servidor. Si no se sabe, es que no.
 */
export function useHayPuertas(): boolean {
  const seSabeDeAlguna = usePuertas(false).length > 0;
  const { data: vinoPorUna = false } = useQuery({
    queryKey: ['autenticacion', 'vinoPorUna'],
    queryFn: seVinoPorUna,
  });
  return seSabeDeAlguna || vinoPorUna;
}
