// Cómo se llama un adjunto en la lista y cuando se abre.
import type { TFunction } from 'i18next';

import { esFoto, esNotaDeVoz, type Archivo } from '../models/archivo';

/** `todos` son los que están con él: las fotos y las notas de voz se cuentan. */
export function rotuloDe(t: TFunction, archivo: Archivo, todos: readonly Archivo[]): string {
  if (esFoto(archivo)) {
    const fotos = todos.filter(esFoto);
    return t('archivos.fotoDe', { numero: fotos.indexOf(archivo) + 1, total: fotos.length });
  }
  if (archivo.nombre.length > 0) return archivo.nombre;
  if (!esNotaDeVoz(archivo)) return t(`archivos.tipos.${archivo.tipo}`);
  const notas = todos.filter(esNotaDeVoz);
  return notas.length === 1
    ? t('archivos.voz.nota')
    : t('archivos.voz.notaDe', { numero: notas.indexOf(archivo) + 1, total: notas.length });
}
