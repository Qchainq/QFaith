// Las cuatro partes de cada día guiado, siempre las mismas y en este orden.
import type { NombreIcono } from '@shared/components/Icono';
import type { NombreTinte } from '@shared/theme/tokens';

export type ParteDelDia = 'lee' | 'reflexiona' | 'ora' | 'haz';

export const PARTES_DEL_DIA = [
  { parte: 'lee', icono: 'lectura', tinte: 'azul' },
  { parte: 'reflexiona', icono: 'reflexion', tinte: 'dorado' },
  { parte: 'ora', icono: 'oracion', tinte: 'arcilla' },
  { parte: 'haz', icono: 'accion', tinte: 'oliva' },
] as const satisfies readonly {
  readonly parte: ParteDelDia;
  readonly icono: NombreIcono;
  readonly tinte: NombreTinte;
}[];
