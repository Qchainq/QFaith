import type { NombreIcono } from '@shared/components/Icono';
import type { NombreTinte } from '@shared/theme/tokens';

import type { CosaHecha } from '../models/progreso';

/** El icono y el color de cada módulo: «acento», aquí dentro, sería el oliva del Progreso. */
export const ASPECTO: Readonly<
  Record<CosaHecha, { readonly icono: NombreIcono; readonly tinte: NombreTinte }>
> = {
  habitos: { icono: 'habitos', tinte: 'oliva' },
  lecturas: { icono: 'lectura', tinte: 'azul' },
  capitulos: { icono: 'biblia', tinte: 'marino' },
  planes: { icono: 'planes', tinte: 'oliva' },
  encuentros: { icono: 'persona', tinte: 'arcilla' },
  tareas: { icono: 'tarea', tinte: 'azul' },
  peticiones: { icono: 'oracion', tinte: 'arcilla' },
  oraciones: { icono: 'oracion', tinte: 'arcilla' },
  memoriales: { icono: 'memorial', tinte: 'dorado' },
  diario: { icono: 'diario', tinte: 'azul' },
  sermones: { icono: 'sermones', tinte: 'azul' },
  propositos: { icono: 'accion', tinte: 'oliva' },
  metas: { icono: 'metas', tinte: 'oliva' },
};
