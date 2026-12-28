// Lo que publican QFaith y la iglesia, para encontrarlo junto a lo propio.
//
// Ya se ha bajado para enseñarlo en su módulo, y se busca aquí: tampoco para esto sale
// del teléfono lo que se escribe.
import { claveDeDia, estaViva, type Inscripcion, type Plan } from '@modules/planes/models/plan';
import type { Sermon } from '@modules/sermones/models/sermon';
import { prepararTexto } from '@shared/services/contenido/palabras';

import type { Destino, Documento } from '../models/busqueda';

const publicado = (
  de: Pick<Documento, 'id' | 'grupo' | 'clase' | 'titulo' | 'fecha' | 'destino'>,
  textos: readonly (string | null)[],
): Documento => {
  const conTexto = textos.filter((uno): uno is string => uno !== null && uno !== '');
  return {
    ...de,
    referencia: null,
    delPlan: null,
    textos: conTexto,
    temas: [],
    palabras: prepararTexto([de.titulo, ...conTexto].join('\n')),
  };
};

/** La que se seguiría: la que está en marcha, o la última. */
const laDe = (plan: Plan, inscripciones: readonly Inscripcion[]): Inscripcion | undefined => {
  const suyas = inscripciones
    .filter(({ planId }) => planId === plan.id)
    .sort((una, otra) => otra.empezadoEn.localeCompare(una.empezadoEn));
  return suyas.find(estaViva) ?? suyas[0];
};

/**
 * Los planes: los que se siguen, por el día en que van; los demás, en su lista.
 *
 * El mismo puede llegar dos veces, del catálogo y de lo guardado en el teléfono. Sin
 * conexión solo está lo segundo.
 */
export function planesQueSeEncuentran(
  planes: readonly Plan[],
  inscripciones: readonly Inscripcion[],
): readonly Documento[] {
  const sinRepetir = new Map(planes.map((plan) => [plan.id, plan]));
  return [...sinRepetir.values()].map((plan) => {
    const inscripcion = laDe(plan, inscripciones);
    const destino: Destino =
      inscripcion === undefined
        ? { a: 'modulo', modulo: 'planes' }
        : {
            a: 'registro',
            tipo: 'reading_progress',
            clave: claveDeDia(inscripcion.id, inscripcion.diaActual),
          };
    return publicado(
      {
        id: `plan:${plan.id}`,
        grupo: 'planes',
        clase: 'planes.titulo',
        titulo: plan.titulo,
        fecha: null,
        destino,
      },
      [plan.descripcion],
    );
  });
}

export const sermonesQueSeEncuentran = (sermones: readonly Sermon[]): readonly Documento[] =>
  sermones.map(({ id, titulo, fecha, predicador, resumen }) =>
    publicado(
      {
        id: `sermon:${id}`,
        grupo: 'sermones',
        clase: 'sermones.titulo',
        titulo: titulo ?? '',
        fecha,
        destino: { a: 'modulo', modulo: 'sermones' },
      },
      [resumen, predicador],
    ),
  );
