// Lo que pasa un momento por la caché del teléfono sin cifrar.
//
// No hay otra forma: la cámara, quien reduce las fotos, el micrófono y el reproductor son
// del sistema, escriben y leen archivos, y de nuestro cifrado no saben nada. La carpeta es
// de la aplicación: las demás no la ven y no entra en ninguna copia de seguridad. Pero un
// teléfono se pierde y se repara, así que lo que se puede hacer se hace aquí, en un solo
// sitio: que dure lo justo y que no quede nada.
//
//   1. Quien deja una copia la borra **al terminar con ella**, salga bien o mal.
//   2. El sistema puede cerrar la aplicación a la mitad, y entonces no se ha borrado nada:
//      las carpetas enteras se vacían al abrirla, y antes de elegir, de grabar y de escuchar.
//
// Quien vaya a escribir en otra carpeta de la caché tiene que apuntarla aquí.
import { Directory, File, Paths } from 'expo-file-system';

/** Lo que se está escuchando. Es nuestra; las demás las crean los módulos de Expo. */
const PARA_ESCUCHAR = 'audio-abierto';

const DE_FOTOS = ['ImagePicker', 'ImageManipulator'];
/** Donde graba `expo-audio`, que en iOS es la primera y en Android la segunda, y la nuestra. */
const DE_AUDIO = ['ExpoAudio', 'Audio', PARA_ESCUCHAR];

function vaciar(carpetas: readonly string[]): void {
  for (const nombre of carpetas) {
    try {
      const carpeta = new Directory(Paths.cache, nombre);
      if (carpeta.exists) for (const copia of carpeta.list()) copia.delete();
    } catch {
      // Se vuelve a intentar la próxima vez.
    }
  }
}

/** Todo lo que quedara de la vez anterior. Nunca lanza. */
export const borrarTemporales = (): void => vaciar([...DE_FOTOS, ...DE_AUDIO]);

/**
 * Solo las fotos. Nunca lanza. Quien recorta una deja más de una copia, y de las de en medio no
 * dice dónde están.
 */
export const borrarTemporalesDeFotos = (): void => vaciar(DE_FOTOS);

/** Solo lo grabado y lo escuchado. Nunca lanza. */
export const borrarTemporalesDeAudio = (): void => vaciar(DE_AUDIO);

/**
 * Borra una copia al terminar con ella. Nunca lanza.
 *
 * Solo lo que es `file:`, que es siempre una copia dentro de la aplicación. Lo que
 * en Android llega como `content:` es **el original de la persona**.
 */
export function borrarCopia(uri: string): void {
  if (!uri.startsWith('file:')) return;
  try {
    new File(uri).delete();
  } catch {
    // Ya no está, que es lo que se quería.
  }
}

/** Lo que hay en una copia, que se borra en el acto se haya podido leer o no. */
export async function leerYBorrar(uri: string): Promise<Uint8Array> {
  try {
    return await new File(uri).bytes();
  } finally {
    borrarCopia(uri);
  }
}

/**
 * Deja algo ya descifrado donde el reproductor pueda leerlo, y dice dónde. Lo borra quien
 * lo pide. La extensión hace falta: iOS sabe por ella qué clase de audio es.
 */
export function dejarParaEscuchar(contenido: Uint8Array, extension: string): string {
  const carpeta = new Directory(Paths.cache, PARA_ESCUCHAR);
  if (!carpeta.exists) carpeta.create({ intermediates: true });
  // Siempre el mismo nombre: solo suena una cosa a la vez.
  const copia = new File(carpeta, `escuchando.${extension}`);
  try {
    if (copia.exists) copia.delete();
    copia.create();
    copia.write(contenido);
  } catch (causa) {
    borrarCopia(copia.uri);
    throw causa;
  }
  return copia.uri;
}
