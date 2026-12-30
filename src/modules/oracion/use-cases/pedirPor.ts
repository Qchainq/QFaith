// Pedir por alguien desde su ficha, cuando ya había una petición a medio escribir.
import { nombresDe } from '@shared/components/CampoDeNombres';
import { igualar } from '@shared/services/contenido/palabras';

/**
 * Lo que se dejó a medias sigue ahí, y se le añade por quién se venía a pedir: las
 * personas que lleva, con ella. `null` si no hay nada que añadir.
 */
export function personasCon(dejadas: string | undefined, con: string | undefined): string | null {
  if (dejadas === undefined || con === undefined) return null;
  const puestas = nombresDe(dejadas);
  return puestas.some((nombre) => igualar(nombre) === igualar(con))
    ? null
    : [...puestas, con].join(', ');
}
