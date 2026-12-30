// Lo que alguien dejó escrito en el formulario de antes, puesto en el taller.
import type { TFunction } from 'i18next';

import { referenciasEscritas } from '@modules/biblia/use-cases/enlazarPasajes';
import { claveDeReferencia, type Referencia } from '@shared/services/contenido/referencia';
import { leerHora } from '@shared/services/notificaciones/programacion';

import type { FormularioDeAntes } from '../models/formularioDeAntes';
import type { FormularioEmpezar } from '../models/formularioEmpezar';
import type { PredicacionPorGuardar, Taller } from '../models/predicacion';
import { bloquesDe, type CambioDelTaller } from './taller';

/** El que se estaba escribiendo sin llegar a añadirlo también es suyo, si se sabe cuál es. */
function conElQueSeEscribia(
  t: TFunction,
  { pasajes, pasaje }: Pick<FormularioDeAntes, 'pasajes' | 'pasaje'>,
): readonly Referencia[] {
  const [uno, ...otros] = pasaje.trim() === '' ? [] : referenciasEscritas(t, pasaje);
  return sinRepetir(uno === undefined || otros.length > 0 ? pasajes : [...pasajes, uno]);
}

const sinRepetir = (pasajes: readonly Referencia[]): readonly Referencia[] => [
  ...new Map(pasajes.map((uno) => [claveDeReferencia(uno), uno])).values(),
];

function enPartes(t: TFunction, viejo: FormularioDeAntes): Partial<Taller> {
  const { titulo, clase, fecha, hora, aviso, lugar, idea, bosquejo, pasos } = viejo;
  return {
    titulo,
    clase,
    lugar,
    idea,
    ...(fecha === ''
      ? { fecha: null, hora: null, aviso: null }
      : { fecha, hora: leerHora(hora), aviso }),
    pasajes: conElQueSeEscribia(t, viejo),
    bloques: bloquesDe({ bosquejo, bloques: [] }),
    pasos: pasos.map((paso) => ({ ...paso, dia: null })),
  };
}

/** Lo que cambió en el formulario, para ponerlo sobre lo que haya guardado ahora. */
export const loQueCambio = (
  t: TFunction,
  {
    partida,
    valores,
  }: { readonly partida: FormularioDeAntes; readonly valores: FormularioDeAntes },
): CambioDelTaller => {
  const antes = enPartes(t, partida);
  const ahora = enPartes(t, valores);
  // Sin título no se puede guardar nada: se queda el que tenía.
  return {
    antes,
    ahora: ahora.titulo?.trim() === '' ? { ...ahora, titulo: partida.titulo } : ahora,
  };
};

/** La que se empieza, con lo que ya llevara escrito de antes. */
export function conLoDeAntes(
  t: TFunction,
  contenido: PredicacionPorGuardar,
  deAntes: FormularioEmpezar['deAntes'],
): PredicacionPorGuardar {
  if (deAntes === null) return contenido;
  const pasos = deAntes.pasos.filter(({ texto }) => texto.trim() !== '');
  return {
    ...contenido,
    pasajes: [...sinRepetir([...conElQueSeEscribia(t, deAntes), ...contenido.pasajes])],
    idea: deAntes.idea.trim() || contenido.idea,
    bosquejo: deAntes.bosquejo.trim(),
    ...(pasos.length === 0 ? {} : { pasos }),
  };
}
