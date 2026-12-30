// Por dónde empezar una propia, para quien no sabe qué escribir. Pequeñas a propósito.
import type { FormularioMeta } from './meta';

export interface IdeaDeMeta extends Pick<FormularioMeta, 'cuanto' | 'ventana'> {
  readonly clave: string;
}

export const IDEAS_DE_META = [
  { clave: 'orar', cuanto: 5, ventana: 'semana' },
  { clave: 'caminar', cuanto: 3, ventana: 'semana' },
  { clave: 'familia', cuanto: 1, ventana: 'semana' },
  { clave: 'descansar', cuanto: 1, ventana: 'semana' },
  { clave: 'servir', cuanto: 2, ventana: 'mes' },
  { clave: 'libros', cuanto: 6, ventana: 'total' },
] as const satisfies readonly IdeaDeMeta[];
