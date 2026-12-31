// Lo que publican QFaith y la iglesia, para encontrarlo junto a lo propio.
//
// Ya se ha bajado para enseñarlo en su módulo, y se busca aquí: tampoco para esto sale
// del teléfono lo que se escribe.
import { guiaDe } from '@modules/planes/contenido/planesDeLaCasa';
import { claveDeLaFicha } from '@modules/planes/models/clave';
import { estaViva, type Inscripcion, type Plan } from '@modules/planes/models/plan';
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
  const guia = plan.guia?.numero ?? null;
  const suyas = inscripciones
    .filter((una) => una.planId === plan.id || (guia !== null && guiaDe(una) === guia))
    .sort((una, otra) => otra.empezadoEn.localeCompare(una.empezadoEn));
  return suyas.find(estaViva) ?? suyas[0];
};

/**
 * Los planes: los que se siguen, el suyo por dentro; los de la casa, su ficha; los de otros, la
 * lista donde se ofrecen.
 *
 * El mismo puede llegar dos veces, del catálogo y de lo guardado en el teléfono. Sin
 * conexión solo está lo segundo. Y uno de la casa que se sigue se guarda con otro identificador.
 */
export function planesQueSeEncuentran(
  planes: readonly Plan[],
  inscripciones: readonly Inscripcion[],
): readonly Documento[] {
  const sinRepetir = new Map(
    planes.map((plan) => [plan.guia === undefined ? plan.id : `guia:${plan.guia.numero}`, plan]),
  );
  const conLaSuya = [...sinRepetir.values()].map((plan) => ({
    plan,
    inscripcion: laDe(plan, inscripciones),
  }));
  // Lo que se sigue, delante: entre cuarenta que se parecen, es el que casi siempre se busca.
  const cuanto = (una: Inscripcion | undefined): number =>
    una === undefined ? 2 : estaViva(una) ? 0 : 1;
  conLaSuya.sort((uno, otro) => cuanto(uno.inscripcion) - cuanto(otro.inscripcion));
  return conLaSuya.map(({ plan, inscripcion }) => {
    const destino: Destino =
      inscripcion === undefined
        ? plan.guia === undefined
          ? { a: 'modulo', modulo: 'planes' }
          : {
              a: 'registro',
              tipo: 'user_reading_plans',
              clave: claveDeLaFicha(plan.guia.numero),
            }
        : {
            a: 'registro',
            tipo: 'reading_progress',
            clave: inscripcion.id,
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
