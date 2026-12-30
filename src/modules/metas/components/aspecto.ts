import type { NombreIcono } from '@shared/components/Icono';
import type { NombreTono } from '@shared/theme/tokens';

import type { ClaseDeMeta } from '../models/meta';

/**
 * El icono y el color de su módulo. El dorado no sale: en una meta es el sol de haber
 * llegado.
 */
export const ASPECTO_DE_META: Readonly<
  Record<ClaseDeMeta, { readonly icono: NombreIcono; readonly tono: NombreTono }>
> = {
  leer: { icono: 'biblia', tono: 'marino' },
  habito: { icono: 'habitos', tono: 'oliva' },
  personas: { icono: 'persona', tono: 'arcilla' },
  diario: { icono: 'diario', tono: 'azul' },
  plan: { icono: 'planes', tono: 'oliva' },
  predicacion: { icono: 'predicacion', tono: 'azul' },
  propia: { icono: 'accion', tono: 'oliva' },
};
