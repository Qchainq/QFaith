// Casos de uso de Biblia.
//
// La regla propia de este módulo es de licencias, no de privacidad: el texto
// bíblico **no pertenece al usuario** (Documento 12). No se exporta, no se
// vuelca a su respaldo cifrado y no se trata como contenido suyo. Lo suyo son
// sus notas, que sí van cifradas y sí se respaldan.
import { ErrorApp } from '@shared/errores/erroresApp';
import { claveDeValidacion } from '@shared/errores/validacion';

import {
  esquemaBorradorNota,
  type BorradorNota,
  type Libro,
  type Lugar,
  type NotaBiblica,
  type Versiculo,
} from '../models/biblia';
import type { RepositorioBiblia } from '../repositories/repositorioBiblia';
import type { RepositorioBibliaGuardada } from '../repositories/repositorioBibliaGuardada';
import type { RepositorioNotasBiblicas } from '../repositories/repositorioNotasBiblicas';

/** De dónde sale el texto: de fuera, o de lo que ya se ha bajado. */
export interface FuentesDelTexto {
  readonly repositorio: Pick<RepositorioBiblia, 'libros' | 'capitulo'>;
  readonly guardada: Pick<RepositorioBibliaGuardada, 'libros' | 'anotarLibros' | 'capitulo'>;
}

/**
 * Lo que acaba de llegar se queda apuntado para la próxima vez. No lo espera nadie, y si no se
 * puede guardar, o la aplicación se bloquea justo entonces, solo se vuelve a esperar a la red.
 */
export const apuntar = (guardar: Promise<void>): void => void guardar.catch(() => undefined);

/**
 * Si no hay ninguna, puede que las de fuera no se hayan puesto nunca en la lista. Con alguna,
 * eso se mira al ir a elegir (`useTraduccionesAlDia`): entrar en la Biblia no puede esperar.
 */
export async function listarTraducciones(
  repositorio: Pick<RepositorioBiblia, 'traducciones' | 'ponerAlDia'>,
) {
  const hay = await repositorio.traducciones();
  if (hay.length > 0) return hay;
  const hayNuevas = await repositorio.ponerAlDia().catch(() => false);
  return hayNuevas ? repositorio.traducciones() : hay;
}

/**
 * Primero lo que hay en el teléfono, y si no está, se pide.
 *
 * Con la traducción descargada no se usa la red ni habiéndola: es más rápido, no
 * gasta datos y nadie ve qué se está leyendo. Si lo de aquí no se puede abrir, es
 * como si no estuviera: el texto es público y se puede volver a pedir.
 */
async function primeroLoDeAqui<T>(aqui: Promise<T | null>, fuera: () => Promise<T>): Promise<T> {
  return (await aqui.catch(() => null)) ?? fuera();
}

export async function listarLibros(
  { repositorio, guardada }: FuentesDelTexto,
  traduccionId: string,
): Promise<readonly Libro[]> {
  return primeroLoDeAqui(guardada.libros(traduccionId), async () => {
    const libros = await repositorio.libros(traduccionId);
    apuntar(guardada.anotarLibros(traduccionId, libros));
    return libros;
  });
}

export async function leerCapitulo(
  { repositorio, guardada }: FuentesDelTexto,
  lugar: Lugar,
): Promise<readonly Versiculo[]> {
  return primeroLoDeAqui(guardada.capitulo(lugar), () => repositorio.capitulo(lugar));
}

export async function notasDelCapitulo(
  repositorio: RepositorioNotasBiblicas,
  parametros: { readonly libro: string; readonly capitulo: number },
): Promise<readonly NotaBiblica[]> {
  return repositorio.delCapitulo(parametros.libro, parametros.capitulo);
}

export async function guardarNota(
  repositorio: RepositorioNotasBiblicas,
  borrador: BorradorNota,
): Promise<NotaBiblica> {
  const validado = esquemaBorradorNota.safeParse({
    texto: borrador.texto,
    libro: borrador.libro,
    capitulo: borrador.capitulo,
    versiculoInicio: borrador.versiculoInicio,
    versiculoFin: borrador.versiculoFin,
  });

  if (!validado.success) {
    throw new ErrorApp({
      codigo: 'NOTA_INVALIDA',
      categoria: 'validacion',
      claveMensaje: claveDeValidacion(validado.error),
      puedeReintentarse: false,
    });
  }

  return repositorio.guardar({
    ...(borrador.id === undefined ? {} : { id: borrador.id }),
    ...validado.data,
    traduccionId: borrador.traduccionId ?? null,
    marca: borrador.marca,
  });
}

export async function eliminarNota(
  repositorio: RepositorioNotasBiblicas,
  id: string,
): Promise<void> {
  await repositorio.eliminar(id);
}
