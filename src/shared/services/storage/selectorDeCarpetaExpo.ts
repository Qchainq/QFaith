// Selector de carpetas del sistema, sobre `expo-file-system`.
import { Directory, File } from 'expo-file-system';

import type { SelectorDeCarpeta } from './guardarEnCarpeta';

/** Cómo dice cada plataforma que la persona cerró el selector sin elegir. */
const CANCELADO = new Set(['ERR_PICKER_CANCELLED', 'ERR_FILE_PICKING_CANCELLED']);

const esCancelacion = (causa: unknown): boolean =>
  typeof causa === 'object' &&
  causa !== null &&
  'code' in causa &&
  CANCELADO.has(String(causa.code));

export const selectorDeCarpetaExpo: SelectorDeCarpeta = {
  elegir: async () => {
    let carpeta: Directory;
    try {
      carpeta = await Directory.pickDirectoryAsync();
    } catch (causa) {
      if (esCancelacion(causa)) return null;
      throw causa;
    }

    return {
      crear: (nombre) => {
        // En iOS la carpeta es una ruta y hay que mirar si el nombre está
        // libre. En Android es una referencia opaca (`content:`) en la que no
        // se puede mirar así, y es el sistema quien añade «(1)» si se repite.
        if (carpeta.uri.startsWith('file:') && new File(carpeta, nombre).exists) return null;

        const archivo = carpeta.createFile(nombre, 'application/json');
        return {
          escribir: (contenido) => archivo.write(contenido),
          borrar: () => archivo.delete(),
        };
      },
    };
  },
};
