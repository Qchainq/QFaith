// El icono y el color de cada clase de bloque, y cómo se llama cada uno.
import type { TFunction } from 'i18next';

import type { NombreIcono } from '@shared/components/Icono';
import { nombreDelBloque } from '@shared/services/contenido/enPalabras';
import type { Bloque, ClaseDeBloque } from '@shared/services/contenido/predicacion';
import type { NombreTinte } from '@shared/theme/tokens';

import { tieneAlgo } from '../use-cases/bloques';
import { SOLO_LA_IDEA } from '../use-cases/pulpito';

export const ASPECTO_DEL_BLOQUE: Readonly<
  Record<ClaseDeBloque, { readonly icono: NombreIcono; readonly tinte: NombreTinte }>
> = {
  // Amanece al empezar y se pone al acabar: es el sol de la aplicación.
  introduccion: { icono: 'amanecer', tinte: 'dorado' },
  lectura: { icono: 'lectura', tinte: 'marino' },
  punto: { icono: 'bandera', tinte: 'azul' },
  explicacion: { icono: 'buscar', tinte: 'azul' },
  ilustracion: { icono: 'foto', tinte: 'arcilla' },
  aplicacion: { icono: 'accion', tinte: 'oliva' },
  transicion: { icono: 'pasoA', tinte: 'neutro' },
  conclusion: { icono: 'ocaso', tinte: 'dorado' },
  llamado: { icono: 'novedades', tinte: 'arcilla' },
  libre: { icono: 'notas', tinte: 'neutro' },
};

export interface NombreDelBloque {
  /** «Punto 2», o «Introducción» si solo hay una. */
  readonly parte: string;
  /** «Punto 2, Las guía»: lo que dicen los botones, para saber de cuál es cada uno. */
  readonly entero: string;
}

/** Cómo se ve una parte al darla. */
export interface ParteQueSeVe extends Pick<Bloque, 'titulo' | 'texto' | 'pasajes'> {
  /** «Punto 2», o vacío si no hace falta decirlo. */
  readonly nombre: string;
}

/** De la que está sin escribir se ve su nombre, en el sitio de su título: es lo que toca. */
export function comoSeVen(t: TFunction, partes: readonly Bloque[]): readonly ParteQueSeVe[] {
  const nombres = nombresDeLosBloques(t, partes);
  return partes.map((parte, cual) => {
    const nombre = parte.id === SOLO_LA_IDEA ? '' : (nombres[cual]?.parte ?? '');
    return tieneAlgo(parte) ? { ...parte, nombre } : { ...parte, titulo: nombre, nombre: '' };
  });
}

/** Cómo se llama cada uno. Los que se repiten van numerados: con tres puntos hay que saber cuál. */
export function nombresDeLosBloques(
  t: TFunction,
  bloques: readonly Bloque[],
): readonly NombreDelBloque[] {
  const cuantos = new Map<ClaseDeBloque, number>();
  for (const { clase } of bloques) cuantos.set(clase, (cuantos.get(clase) ?? 0) + 1);
  const van = new Map<ClaseDeBloque, number>();
  return bloques.map(({ clase, titulo }) => {
    const numero = (van.get(clase) ?? 0) + 1;
    van.set(clase, numero);
    const nombre = nombreDelBloque(t, { clase, titulo: '' });
    const parte =
      cuantos.get(clase) === 1
        ? nombre
        : t('predicaciones.porBloques.numerado', { clase: nombre, numero });
    const suyo = titulo.trim();
    return {
      parte,
      entero:
        suyo === '' ? parte : t('predicaciones.porBloques.conTitulo', { parte, titulo: suyo }),
    };
  });
}
