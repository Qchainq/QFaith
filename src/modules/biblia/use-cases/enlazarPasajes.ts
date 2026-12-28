// Los pasajes que alguien enlaza a lo que escribe: a una oración, por ahora.
import type { TFunction } from 'i18next';

import { ErrorApp } from '@shared/errores/erroresApp';
import {
  claveDeReferencia,
  nombreDeLibro,
  type Referencia,
} from '@shared/services/contenido/referencia';

import { LIBROS_COMUNES } from '../models/libros';
import { pasajesEscritos } from './pasajeEscrito';

/** Lo que hay en el formulario: los que ya están, y el que se está escribiendo. */
export interface PasajesEnFormulario {
  readonly pasajes: readonly Referencia[];
  readonly pasaje: string;
}

/** Los pasajes que puede ser lo escrito. Vacío si no parece ninguno. */
export const referenciasEscritas = (t: TFunction, escrito: string): readonly Referencia[] =>
  pasajesEscritos(escrito, LIBROS_COMUNES, (codigo) => nombreDeLibro(t, codigo)).map(
    ({ libro, capitulo, versiculo, hasta }) => ({
      libro: libro.codigo,
      capitulo,
      versiculoInicio: versiculo,
      versiculoFin: hasta,
    }),
  );

const estaEntre = (pasajes: readonly Referencia[], uno: Referencia): boolean =>
  pasajes.some((otro) => claveDeReferencia(otro) === claveDeReferencia(uno));

/** Lo que se ofrece al escribir. El que ya está no se ofrece otra vez. */
export const pasajesPorAnadir = (
  t: TFunction,
  { pasajes, pasaje }: PasajesEnFormulario,
): readonly Referencia[] =>
  referenciasEscritas(t, pasaje).filter((uno) => !estaEntre(pasajes, uno));

/**
 * Los que se guardan. El que se escribió sin llegar a añadirlo también es suyo: guardar
 * cierra la pantalla, y se perdería. Si no se sabe cuál es, se dice en vez de tirarlo.
 */
export function pasajesAlGuardar(
  t: TFunction,
  { pasajes, pasaje }: PasajesEnFormulario,
): Referencia[] {
  if (pasaje.trim() === '') return [...pasajes];
  const [uno, ...otros] = referenciasEscritas(t, pasaje);
  if (uno === undefined || otros.length > 0) {
    throw new ErrorApp({
      codigo: 'PASAJE_SIN_RECONOCER',
      categoria: 'validacion',
      claveMensaje: 'biblia.enlazar.sinReconocer',
      puedeReintentarse: false,
    });
  }
  return estaEntre(pasajes, uno) ? [...pasajes] : [...pasajes, uno];
}
