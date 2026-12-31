import { fragmento } from '@shared/services/contenido/palabras';

/** Lo bastante para acordarse. Entero está donde se escribió. */
const LARGO = 220;

/** Lo primero de algo largo, seguido y sin partir una palabra. */
export const principio = (texto: string): string =>
  fragmento(texto, [], LARGO)
    .map((trozo) => trozo.texto)
    .join('');
