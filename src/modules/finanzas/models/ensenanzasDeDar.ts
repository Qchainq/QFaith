// Lo que se enseña sobre dar, y en qué pasajes leerlo.
//
// Lo que dice cada una está en los textos (`finanzas.generosidad.ensenanzas.<id>`). El versículo no:
// se lee en la Biblia de la aplicación, con lo que tiene alrededor. Van varios en cada una porque
// uno suelto se presta a hacerle decir lo que no dice.
import type { NombreIcono } from '@shared/components/Icono';
import type { Referencia } from '@shared/services/contenido/referencia';

const pasaje = (
  libro: string,
  capitulo: number,
  versiculoInicio: number,
  versiculoFin: number | null = null,
): Referencia => ({ libro, capitulo, versiculoInicio, versiculoFin });

export interface EnsenanzaDeDar {
  readonly id: 'voluntad' | 'generosidad' | 'necesitado' | 'administracion' | 'motivos' | 'presion';
  readonly icono: NombreIcono;
  readonly pasajes: readonly Referencia[];
}

export const ENSENANZAS_DE_DAR: readonly EnsenanzaDeDar[] = [
  {
    id: 'voluntad',
    icono: 'servicio',
    pasajes: [pasaje('2CO', 9, 7), pasaje('2CO', 8, 12)],
  },
  {
    id: 'generosidad',
    icono: 'favorito',
    pasajes: [pasaje('ACT', 20, 35), pasaje('LUK', 21, 1, 4)],
  },
  {
    id: 'necesitado',
    icono: 'iglesia',
    pasajes: [pasaje('1JN', 3, 17, 18), pasaje('DEU', 15, 7, 8)],
  },
  {
    id: 'administracion',
    icono: 'organizar',
    pasajes: [pasaje('2CO', 8, 13, 14), pasaje('1CO', 16, 2)],
  },
  {
    id: 'motivos',
    icono: 'pulso',
    pasajes: [pasaje('MAT', 6, 1, 4), pasaje('1CO', 13, 3)],
  },
  {
    id: 'presion',
    icono: 'seguridad',
    pasajes: [pasaje('2CO', 8, 8), pasaje('2CO', 9, 5)],
  },
];
