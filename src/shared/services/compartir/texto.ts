// Sacar un texto de la aplicación porque la persona lo pide: al portapapeles, o a otra
// aplicación con el menú del teléfono.
//
// Solo para lo que es público, como un versículo, o lo que ha escrito la aplicación y es igual
// para todo el mundo. Lo que alguien ha escrito aquí es privado, y al salir por este camino lo
// podría leer cualquier otra aplicación.
//
// Hay tres excepciones, y en las tres se ve entero lo que va a salir: el bosquejo de una
// predicación, que se escribe para decirlo delante de la gente (se dice antes que sale sin
// cifrar); cuándo se puede quedar con alguien, que son días y horas sin nada de lo apuntado; y las
// palabras de despedida a quien se acompañó, que se escriben para mandárselas.
import { setStringAsync } from 'expo-clipboard';
import { Share } from 'react-native';

export async function copiarTexto(texto: string): Promise<void> {
  await setStringAsync(texto);
}

/** Abre el menú de compartir del teléfono. Cerrarlo sin elegir nada no es un fallo. */
export async function compartirTexto(texto: string): Promise<void> {
  await Share.share({ message: texto });
}
