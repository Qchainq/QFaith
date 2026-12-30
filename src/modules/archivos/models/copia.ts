// Cómo se llama la copia que alguien se lleva de un archivo suyo.
import { diaDe } from '@shared/i18n/fechas';

import { esFoto, type Archivo, type TipoArchivo } from './archivo';

export const EXTENSION: Readonly<Record<TipoArchivo, string>> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/heic': 'heic',
  'image/webp': 'webp',
  'audio/m4a': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
  'application/pdf': 'pdf',
};

/** Lo que algún sistema de archivos no admite en un nombre. */
const PROHIBIDO = /[\\/:*?"<>|\u0000-\u001f]+/g;

/**
 * Con el suyo si lo tenía. `intento` lo numera cuando ya hay uno igual en la carpeta:
 * el que estaba no se pisa.
 */
export function nombreDeCopia(
  archivo: Pick<Archivo, 'nombre' | 'tipo' | 'creadoEn'>,
  intento = 1,
): string {
  const extension = EXTENSION[archivo.tipo];
  const limpio = archivo.nombre
    .replace(PROHIBIDO, '-')
    .replace(new RegExp(`\\.${extension}$`, 'i'), '')
    .replace(/^[.\s]+/, '')
    .slice(0, 100)
    .trim();
  const clase = esFoto(archivo) ? 'foto' : 'archivo';
  const base = limpio.length > 0 ? limpio : `agenda-de-lider-${clase}-${diaDe(archivo.creadoEn)}`;
  return `${base}${intento === 1 ? '' : `-${intento}`}.${extension}`;
}
