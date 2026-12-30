// Lo que se guarda de lo que se ha escrito en una ficha.
import { ErrorApp } from '@shared/errores/erroresApp';

import {
  cumpleDe,
  LARGO_DE_LAS_NOTAS,
  LARGO_DEL_NOMBRE,
  NOMBRES_DE_ANTES,
  type BorradorPersona,
  type ContenidoPersona,
  type FormularioPersona,
} from '../models/persona';
import { seguido } from './quienEs';

const noVale = (claveMensaje: string): ErrorApp =>
  new ErrorApp({
    codigo: 'PERSONA_INVALIDA',
    categoria: 'validacion',
    claveMensaje,
    puedeReintentarse: false,
  });

/** Un mes sin su día no se guarda a medias ni se quita sin decirlo. */
export function borradorDe({
  mes,
  dia,
  ...escrito
}: FormularioPersona): Omit<BorradorPersona, 'id'> {
  if (mes !== null && dia === null) throw noVale('personas.errores.sinDia');
  return { ...escrito, cumple: cumpleDe({ mes, dia }) };
}

/**
 * Los nombres con los que se la apuntó, menos el de ahora.
 *
 * Cambiar «Marta» por «Marta Ruiz» no puede dejar sus citas sin dueña. El de siempre escrito
 * con otras mayúsculas no es otro nombre.
 */
function nombresDeAntes(nombre: string, antes: ContenidoPersona | null): string[] {
  if (antes === null) return [];
  const deAhora = seguido(nombre);
  const deAntes = [...antes.nombresDeAntes, antes.nombre].filter((uno) => seguido(uno) !== deAhora);
  // Si no caben todos, se sueltan los más viejos.
  return deAntes
    .filter((uno, cual) => !deAntes.slice(cual + 1).some((otro) => seguido(otro) === seguido(uno)))
    .slice(-NOMBRES_DE_ANTES);
}

/** `antes` es lo que hay guardado de ella, o `null` si es nueva. */
export function prepararPersona(
  escrito: Omit<BorradorPersona, 'id'>,
  antes: ContenidoPersona | null,
): ContenidoPersona {
  // Una coma separa a dos personas donde se escribe con quién: en un nombre lo partiría.
  const nombre = escrito.nombre.replace(/[\s,]+/g, ' ').trim();
  const notas = escrito.notas.trim();
  if (nombre === '') throw noVale('personas.errores.sinNombre');
  if (nombre.length > LARGO_DEL_NOMBRE) throw noVale('personas.errores.nombreLargo');
  if (notas.length > LARGO_DE_LAS_NOTAS) throw noVale('personas.errores.notasLargas');
  return {
    nombre,
    nombresDeAntes: nombresDeAntes(nombre, antes),
    cumple: escrito.cumple,
    // Sin fecha no hay de qué avisar.
    avisoDeCumple: escrito.cumple !== null && escrito.avisoDeCumple,
    notas,
  };
}
