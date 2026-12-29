// Encontrar los pasajes que nombra un texto, para poder abrirlos: «como dice Juan 3:16».
//
// Solo con el nombre entero del libro. Una abreviatura suelta en medio de una frase puede
// ser cualquier cosa, y un botón que no lleva a lo que se dice estorba más que ayuda.
import type { TFunction } from 'i18next';

import { configuracion } from '@shared/constants/configuracion';
import { igualar } from '@shared/services/contenido/palabras';
import {
  claveDeReferencia,
  formasDeNombrar,
  type Referencia,
} from '@shared/services/contenido/referencia';

import { LIBROS_COMUNES } from '../models/libros';
import { referenciasEscritas } from './enlazarPasajes';

/** Más serían una lista, y no un atajo. */
const MAXIMO = 3;

/** En todos los idiomas: a quien pregunta en español con el teléfono en inglés se le contesta
 * en español. */
function nombresDeLibros(t: TFunction): readonly string[] {
  const todos = LIBROS_COMUNES.flatMap(({ codigo }) =>
    configuracion.idiomas.soportados.flatMap((idioma) => formasDeNombrar(t, codigo, idioma)),
  );
  // De más largo a más corto: si no, «1 Juan 4» se quedaría en «Juan 4».
  return [...new Set(todos.map(igualar))].sort((uno, otro) => otro.length - uno.length);
}

export function pasajesCitados(t: TFunction, texto: string): readonly Referencia[] {
  const cita = new RegExp(
    `(?:^|[^a-z0-9])((?:${nombresDeLibros(t).join('|')})\\s+\\d{1,3}` +
      '(?::\\d{1,3}(?:\\s?[-–—]\\s?\\d{1,3})?)?)(?![a-z0-9])',
    'g',
  );
  const vistos = new Map<string, Referencia>();
  for (const [, citado = ''] of igualar(texto).matchAll(cita)) {
    const [pasaje] = referenciasEscritas(t, citado);
    if (pasaje !== undefined) vistos.set(claveDeReferencia(pasaje), pasaje);
  }
  return [...vistos.values()].slice(0, MAXIMO);
}
