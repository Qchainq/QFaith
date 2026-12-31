// Cambiar una parte de una predicación sobre lo que haya guardado en ese momento.
//
// Es el único camino por el que escribe el taller, y también el de un ensayo que se apunta o
// un paso que se marca desde la agenda. Cada uno espera su turno, lee lo que hay, pone
// encima solo lo suyo y lo guarda.
import { ErrorApp } from '@shared/errores/erroresApp';
import { esLoMismo } from '@shared/services/contenido/juntar';

import type { Predicacion, Taller } from '../models/predicacion';
import type { RepositorioPredicaciones } from '../repositories/repositorioPredicaciones';
import {
  comprobarTaller,
  contenidoDe,
  juntarTaller,
  loQueCabe,
  sinLoVacio,
  tallerDe,
  type CambioDelTaller,
} from './taller';

/** Se quitó en otro teléfono: escribirla la traería de vuelta sin que nadie lo pidiera. */
export function yaNoEsta(): ErrorApp {
  return new ErrorApp({
    codigo: 'PREDICACION_AUSENTE',
    categoria: 'validacion',
    claveMensaje: 'notificaciones.apertura.noExiste',
    puedeReintentarse: false,
  });
}

type Repositorio = Pick<
  RepositorioPredicaciones,
  'porTurno' | 'loVigente' | 'obtener' | 'guardar' | 'guardarLasDos'
>;

/**
 * No ha cabido entero, y se va a decir. Pero lo que cabía ya está guardado, y queda así: quien
 * escribe tiene que saberlo, o lo próximo parecería cambiado en dos sitios.
 */
export type AlGuardarParte = (queda: Predicacion) => void;

/**
 * Pone `cambio` sobre lo guardado y devuelve cómo queda. Lanza si no vale o si ya no está.
 *
 * Si otro teléfono cambió lo mismo y dice otra cosa, se guardan las dos y decide la persona,
 * en «Por decidir». Se puede seguir escribiendo mientras tanto.
 */
export const cambiarPredicacion = (
  repositorio: Repositorio,
  id: string,
  cambio: CambioDelTaller,
  alGuardarParte?: AlGuardarParte,
): Promise<Predicacion> =>
  repositorio.porTurno(() => ponerSobreLoQueHay(repositorio, id, cambio, alGuardarParte));

/** No ha cambiado nada. Guardarla otra vez la mandaría a los demás teléfonos sin motivo. */
async function comoEsta(repositorio: Repositorio, id: string): Promise<Predicacion> {
  const predicacion = await repositorio.obtener(id);
  if (predicacion === null) throw yaNoEsta();
  return predicacion;
}

async function ponerSobreLoQueHay(
  repositorio: Repositorio,
  id: string,
  cambio: CambioDelTaller,
  alGuardarParte?: AlGuardarParte,
): Promise<Predicacion> {
  const vigente = await repositorio.loVigente(id);
  if (vigente === null) throw yaNoEsta();
  const hay = tallerDe(vigente.contenido);
  const ahora = sinLoVacio(cambio.ahora);
  const { valor, choca } = juntarTaller({ antes: cambio.antes, ahora }, hay);
  if (!choca && esLoMismo(valor, hay)) return comoEsta(repositorio, id);
  try {
    comprobarTaller(valor, hay);
  } catch (causa) {
    const queda = choca
      ? null
      : await guardarLoQueCabe(repositorio, id, { ...vigente, hay, valor });
    if (queda !== null) alGuardarParte?.(queda);
    throw causa;
  }
  const contenido = contenidoDe(valor, vigente.contenido);
  if (!choca) return repositorio.guardar({ id, contenido, marca: vigente.marca });
  return repositorio.guardarLasDos({
    id,
    contenido,
    sobre: contenidoDe({ ...hay, ...cambio.antes }, vigente.contenido),
  });
}

/**
 * El bosquejo entero no cabe. Se sigue diciendo que no se ha guardado, porque es verdad, pero
 * lo que se escriba en las partes que sí caben ya está a salvo.
 */
async function guardarLoQueCabe(
  repositorio: Repositorio,
  id: string,
  {
    contenido,
    marca,
    hay,
    valor,
  }: NonNullable<Awaited<ReturnType<Repositorio['loVigente']>>> & {
    readonly hay: Taller;
    readonly valor: Taller;
  },
): Promise<Predicacion | null> {
  const bloques = loQueCabe(valor.bloques, hay.bloques);
  if (bloques === null) return null;
  const queda = { ...valor, bloques };
  if (esLoMismo(queda, hay)) return null;
  comprobarTaller(queda, hay);
  return repositorio.guardar({ id, contenido: contenidoDe(queda, contenido), marca });
}

/**
 * Lo mismo, cuando lo que se cambia depende de lo que haya: marcar un paso, añadir un
 * ensayo. `cambiar` recibe lo guardado y devuelve las partes que cambian, ya cambiadas.
 */
export const cambiarSegunHaya = (
  repositorio: Repositorio,
  id: string,
  cambiar: (hay: Taller) => Partial<Taller>,
): Promise<Predicacion> =>
  repositorio.porTurno(async () => {
    const vigente = await repositorio.loVigente(id);
    if (vigente === null) throw yaNoEsta();
    const hay = tallerDe(vigente.contenido);
    const queda = { ...hay, ...cambiar(hay) };
    if (esLoMismo(queda, hay)) return comoEsta(repositorio, id);
    comprobarTaller(queda, hay);
    return repositorio.guardar({
      id,
      contenido: contenidoDe(queda, vigente.contenido),
      marca: vigente.marca,
    });
  });
