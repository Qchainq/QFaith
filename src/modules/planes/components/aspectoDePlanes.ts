// Con qué se reconoce cada colección. Los planes de una llevan todos su icono: en una lista de
// más de cincuenta se ve de qué va cada uno sin leerlo.
import type { NombreIcono } from '@shared/components/Icono';
import type { NombreTinte } from '@shared/theme/tokens';

import type { Coleccion } from '../models/guia';
import type { Plan } from '../models/plan';

export interface Aspecto {
  readonly icono: NombreIcono;
  readonly tinte: NombreTinte;
}

export const ASPECTO_DE_COLECCION: Readonly<Record<Coleccion, Aspecto>> = {
  transformacion: { icono: 'brote', tinte: 'oliva' },
  primeros: { icono: 'amanecer', tinte: 'dorado' },
  etapas: { icono: 'persona', tinte: 'azul' },
  familia: { icono: 'inicio', tinte: 'arcilla' },
  lideres: { icono: 'bandera', tinte: 'azul' },
  ministerio: { icono: 'servicio', tinte: 'dorado' },
  dificiles: { icono: 'oracion', tinte: 'arcilla' },
  biblia: { icono: 'biblia', tinte: 'azul' },
  fechas: { icono: 'calendario', tinte: 'oliva' },
};

export const aspectoDePlan = ({ guia }: Plan): Aspecto =>
  guia === undefined ? { icono: 'planes', tinte: 'oliva' } : ASPECTO_DE_COLECCION[guia.coleccion];
