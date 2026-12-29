// Ver solo una parte del diario.
import type { BorradorEntrada } from './entradaDiario';
import { claveDeEtiqueta } from './etiquetas';

export interface FiltroPorEtiqueta {
  readonly por: 'etiqueta';
  readonly clave: string;
  readonly nombre: string;
}

export type Filtro = { readonly por: 'dia'; readonly dia: string } | FiltroPorEtiqueta;

/** Si algo que se acaba de escribir se vería con él puesto. */
export const entraEn = (
  filtro: Filtro,
  { fecha, etiquetas }: Pick<BorradorEntrada, 'fecha' | 'etiquetas'>,
): boolean =>
  filtro.por === 'dia'
    ? filtro.dia === fecha
    : etiquetas.some((etiqueta) => claveDeEtiqueta(etiqueta) === filtro.clave);
