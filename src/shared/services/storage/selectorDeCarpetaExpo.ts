// Selector de carpetas del sistema, sobre `expo-file-system`.
import { Directory, File } from 'expo-file-system';

import type { CarpetaElegida, SelectorDeCarpeta } from './guardarEnCarpeta';

/** Cómo dice cada plataforma que la persona cerró el selector sin elegir. */
const CANCELADO = new Set(['ERR_PICKER_CANCELLED', 'ERR_FILE_PICKING_CANCELLED']);

const esCancelacion = (causa: unknown): boolean =>
  typeof causa === 'object' &&
  causa !== null &&
  'code' in causa &&
  CANCELADO.has(String(causa.code));

function sobre(carpeta: Directory): CarpetaElegida {
  // En iOS la carpeta es una ruta y hay que mirar si el nombre está libre. En
  // Android es una referencia opaca (`content:`) en la que no se puede mirar así,
  // y es el sistema quien añade «(1)» si se repite.
  const ocupado = (nombre: string): boolean =>
    carpeta.uri.startsWith('file:') &&
    (new File(carpeta, nombre).exists || new Directory(carpeta, nombre).exists);

  return {
    crear: (nombre, tipo) => {
      if (ocupado(nombre)) return null;
      const archivo = carpeta.createFile(nombre, tipo);
      return {
        escribir: (contenido) => archivo.write(contenido),
        borrar: () => archivo.delete(),
      };
    },
    crearCarpeta: (nombre) => {
      if (ocupado(nombre)) return null;
      const nueva = carpeta.createDirectory(nombre);
      return { ...sobre(nueva), borrar: () => nueva.delete() };
    },
  };
}

export const selectorDeCarpetaExpo: SelectorDeCarpeta = {
  elegir: async () => {
    try {
      return sobre(await Directory.pickDirectoryAsync());
    } catch (causa) {
      if (esCancelacion(causa)) return null;
      throw causa;
    }
  },
};
