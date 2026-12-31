// Las fichas de los planes de la casa. Los días van aparte (`dias.ts`), y no se abren hasta que
// hacen falta: aquí está lo justo para elegir uno.
import escritas from './fichas.json';

import type { FichaEscrita } from './escrito';

export const FICHAS_ESCRITAS = escritas as unknown as readonly FichaEscrita[];
