// Para cuál de sus metas cuenta cada paso.
//
// Solo si de verdad va a contar: de unos versículos sueltos no consta que se haya leído, y decir
// que suman para «Leer la Biblia» sería prometer algo que luego no se ve en Tu semana.
import { enMarcha, type ClaseDeMeta, type Meta } from '@modules/metas/models/meta';
import { diaDeClave } from '@modules/planes/models/plan';

import type { MetaDelPaso, Paso } from '../models/camino';
import type { QuienesHoy } from './quienesHoy';

/** Las que se siguen hoy. Las que se dejaron por ahora, no: por algo se dejaron. */
export const lasDeAhora = (metas: readonly Meta[], hoy: string): readonly Meta[] =>
  metas.filter((meta) => enMarcha(meta) && (meta.hasta === null || meta.hasta >= hoy));

export const esMetaElPlan = (metas: readonly Meta[], lecturaId: string): boolean =>
  metas.some(({ clase, de }) => clase === 'plan' && de?.id === diaDeClave(lecturaId).inscripcionId);

const deLaClase = (metas: readonly Meta[], cual: ClaseDeMeta): Meta | undefined =>
  metas.find(({ clase }) => clase === cual);

export const esMetaEscribir = (metas: readonly Meta[]): boolean =>
  deLaClase(metas, 'diario') !== undefined;

function laDelPaso(paso: Paso, metas: readonly Meta[], quienes: QuienesHoy): Meta | undefined {
  switch (paso.que) {
    case 'lee':
      if (paso.origen === 'pasaje') {
        return paso.pasaje.versiculoInicio === null ? deLaClase(metas, 'leer') : undefined;
      }
      return metas.find((meta) => esMetaElPlan([meta], paso.lecturaId)) ?? deLaClase(metas, 'leer');
    case 'ora':
      // Orar no se cuenta: no hay meta que lo lleve (invariante 12).
      return undefined;
    case 'reflexiona':
      return deLaClase(metas, 'diario');
    case 'acompana':
    case 'atiende': {
      const { de, id } = paso.renglon;
      if (de === 'habito')
        return metas.find((meta) => meta.clase === 'habito' && meta.de?.id === id);
      return de === 'cita' && quienes.conAlguien.has(id) ? deLaClase(metas, 'personas') : undefined;
    }
  }
}

export function metaDelPaso(
  paso: Paso,
  metas: readonly Meta[],
  quienes: QuienesHoy,
): MetaDelPaso | undefined {
  const meta = laDelPaso(paso, metas, quienes);
  return meta === undefined ? undefined : { clase: meta.clase, titulo: meta.titulo };
}
