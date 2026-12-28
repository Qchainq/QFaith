import type { NombreIcono } from '@shared/components/Icono';
import type { NombreTinte } from '@shared/theme/tokens';

import type { CosaHecha } from '../models/progreso';

/** Con el icono y el tinte que ya tiene cada módulo en Inicio. */
export const ASPECTO: Readonly<
  Record<CosaHecha, { readonly icono: NombreIcono; readonly tinte: NombreTinte }>
> = {
  habitos: { icono: 'habitos', tinte: 'oliva' },
  lecturas: { icono: 'lectura', tinte: 'acento' },
  planes: { icono: 'planes', tinte: 'oliva' },
  oraciones: { icono: 'oracion', tinte: 'oliva' },
  memoriales: { icono: 'memorial', tinte: 'dorado' },
  diario: { icono: 'diario', tinte: 'acento' },
  sermones: { icono: 'sermones', tinte: 'acento' },
  propositos: { icono: 'accion', tinte: 'oliva' },
};
