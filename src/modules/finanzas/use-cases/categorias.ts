// Las categorías de cada quien: las que añade, y las de serie que no quiere ver.
//
// Ninguna se borra. Una retirada deja de ofrecerse, y lo que se apuntó en ella sigue siendo suyo.
import {
  CATEGORIAS_DE_GASTO,
  CATEGORIAS_DE_INGRESO,
  type CategoriaDeSerie,
} from '@shared/services/contenido/finanzas';
import { igualar } from '@shared/services/contenido/palabras';

import { LARGO_DEL_NOMBRE, type Ajustes, type CategoriaPropia } from '../models/finanzas';

export type De = CategoriaPropia['de'];

export const deSerie = (de: De): readonly CategoriaDeSerie[] =>
  de === 'ingreso' ? CATEGORIAS_DE_INGRESO : CATEGORIAS_DE_GASTO;

/** A donde va lo que no se dice de qué es: estas no se pueden esconder. */
const SIEMPRE: ReadonlySet<string> = new Set<CategoriaDeSerie>(['otros', 'otrosIngresos']);
export const seEsconde = (categoria: string): boolean => !SIEMPRE.has(categoria);

/** Las que admite el registro de los ajustes (`esquemaAjustes`). */
const COMO_MUCHO = 60;

export type PorQueNo = 'vacia' | 'repetida' | 'retirada' | 'escondida' | 'muchas';

/** Dos con el mismo nombre no se distinguirían al apuntar. Se compara sin tildes ni mayúsculas. */
export function porQueNoVale(
  { categorias, escondidas }: Ajustes,
  { id, nombre, de }: { readonly id: string | null; readonly nombre: string; readonly de: De },
  nombreDeSerie: (categoria: CategoriaDeSerie) => string,
): PorQueNo | null {
  const buscado = igualar(nombre.trim());
  if (buscado === '') return 'vacia';
  const suya = categorias.find(
    (una) => una.id !== id && una.de === de && igualar(una.nombre) === buscado,
  );
  if (suya !== undefined) return suya.retirada ? 'retirada' : 'repetida';
  const yaViene = deSerie(de).find((una) => igualar(nombreDeSerie(una)) === buscado);
  if (yaViene !== undefined) return escondidas.includes(yaViene) ? 'escondida' : 'repetida';
  return id === null && categorias.length >= COMO_MUCHO ? 'muchas' : null;
}

const limpio = (nombre: string): string => nombre.trim().slice(0, LARGO_DEL_NOMBRE);

export const conNueva =
  (id: string, nombre: string, de: De) =>
  (los: Ajustes): Ajustes => ({
    ...los,
    categorias: [...los.categorias, { id, nombre: limpio(nombre), de, retirada: false }],
  });

const cambiando =
  (id: string, cambio: Partial<CategoriaPropia>) =>
  (los: Ajustes): Ajustes => ({
    ...los,
    categorias: los.categorias.map((una) => (una.id === id ? { ...una, ...cambio } : una)),
  });
export const conOtroNombre = (id: string, nombre: string) =>
  cambiando(id, { nombre: limpio(nombre) });
export const retirando = (id: string, retirada: boolean) => cambiando(id, { retirada });

export const escondiendo =
  (categoria: CategoriaDeSerie, escondida: boolean) =>
  (los: Ajustes): Ajustes => ({
    ...los,
    escondidas: [
      ...los.escondidas.filter((una) => una !== categoria),
      ...(escondida ? [categoria] : []),
    ],
  });
