import type { NombreTono } from '@shared/theme/tokens';

import type { EstadoPulso } from '../models/pulso';

/**
 * El color de cada respuesta. Solo sirve para encontrarla antes: no hay uno para lo bueno y
 * otro para lo malo, ninguno es el rojo de los avisos, y van mezclados.
 */
export const TONO_DE: Readonly<Record<EstadoPulso, NombreTono>> = {
  enPaz: 'azul',
  agradecido: 'dorado',
  ansioso: 'arcilla',
  triste: 'azul',
  cansado: 'marino',
  tentado: 'arcilla',
  confundido: 'marino',
  necesitoDireccion: 'oliva',
  alejadoDeDios: 'oliva',
};
