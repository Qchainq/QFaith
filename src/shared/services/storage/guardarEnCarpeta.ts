// Entregar un archivo a la persona, en la carpeta que ella elija.
//
// Se escribe **directamente en su carpeta**. El camino habitual —dejar el
// archivo en la aplicación y abrir el diálogo de compartir— obligaría a tener
// aquí una copia sin cifrar de todo, y a adivinar cuándo borrarla: quien la
// recibe puede tardar en leerla. Así no hay copia intermedia que olvidar.
//
// Lo que toca el sistema vive en `selectorDeCarpetaExpo`. Aquí queda lo que se
// decide: no pisar nada, no dejar un archivo a medias y distinguir a quien se
// arrepiente de un fallo.
import { ErrorApp } from '@shared/errores/erroresApp';

export interface ArchivoEnCarpeta {
  escribir(contenido: string): void;
  borrar(): void;
}

export interface CarpetaElegida {
  /** `null` si ya hay un archivo con ese nombre. Nunca lo sustituye. */
  crear(nombre: string): ArchivoEnCarpeta | null;
}

export interface SelectorDeCarpeta {
  /** `null` si la persona cierra el selector sin elegir. */
  elegir(): Promise<CarpetaElegida | null>;
}

export type ResultadoGuardar = 'guardado' | 'cancelado';

/** Los nombres que se prueban antes de rendirse. */
const MAXIMO_DE_INTENTOS = 50;

export async function guardarEnCarpeta(parametros: {
  readonly selector: SelectorDeCarpeta;
  /** El nombre para cada intento, contando desde 1. */
  readonly nombre: (intento: number) => string;
  readonly contenido: string;
}): Promise<ResultadoGuardar> {
  let archivo: ArchivoEnCarpeta | null = null;

  try {
    const carpeta = await parametros.selector.elegir();
    if (carpeta === null) return 'cancelado';

    for (let intento = 1; archivo === null && intento <= MAXIMO_DE_INTENTOS; intento += 1) {
      archivo = carpeta.crear(parametros.nombre(intento));
    }
    if (archivo === null) throw new Error('sin nombre libre');

    archivo.escribir(parametros.contenido);
    return 'guardado';
  } catch {
    // Un archivo a medias parece una copia y no lo es.
    try {
      archivo?.borrar();
    } catch {
      // Si tampoco deja borrarlo, lo que importa sigue siendo decir que no se
      // ha guardado.
    }
    // Sin la causa: suele llevar dentro la ruta de la carpeta (invariante 2).
    throw new ErrorApp({
      codigo: 'ARCHIVO_NO_GUARDADO',
      categoria: 'permisos',
      claveMensaje: 'exportacion.errorGuardar',
      puedeReintentarse: true,
    });
  }
}
