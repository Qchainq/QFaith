// Si se puede entrar con Google o con Apple.
import { useQuery } from '@tanstack/react-query';

import { puertasAbiertas, type Puerta } from '../use-cases/entrarPorPuerta';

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
