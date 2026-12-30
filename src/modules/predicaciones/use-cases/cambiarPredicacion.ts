// Cambiar una parte de una predicación sobre lo que haya guardado en ese momento.
//
// Es el único camino por el que escribe el taller, y también el de un ensayo que se apunta o
// un paso que se marca desde la agenda. Cada uno espera su turno, lee lo que hay, pone
// encima solo lo suyo y lo guarda.
import type { MarcaDeVersion } from '@shared/database/tipos';
import { ErrorApp } from '@shared/errores/erroresApp';

import type { LoDeSiempre, Predicacion, Taller } from '../models/predicacion';
import type { RepositorioPredicaciones } from '../repositories/repositorioPredicaciones';
import { esLoMismo } from './juntar';
import {
  comprobarTaller,
  contenidoDe,
  juntarTaller,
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
  'porTurno' | 'loVigente' | 'loQueSeLeyo' | 'obtener' | 'guardar' | 'guardarLasDos'
>;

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
): Promise<Predicacion> => repositorio.porTurno(() => ponerSobreLoQueHay(repositorio, id, cambio));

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
): Promise<Predicacion> {
  const vigente = await repositorio.loVigente(id);
  if (vigente === null) throw yaNoEsta();
  const hay = tallerDe(vigente.contenido);
  const ahora = sinLoVacio(cambio.ahora);
  const { valor, choca } = juntarTaller({ antes: cambio.antes, ahora }, hay);
  if (!choca && esLoMismo(valor, hay)) return comoEsta(repositorio, id);
  comprobarTaller(valor, hay);
  const contenido = contenidoDe(valor, vigente.contenido);
  if (!choca) return repositorio.guardar({ id, contenido, marca: vigente.marca });
  return repositorio.guardarLasDos({
    id,
    contenido,
    sobre: contenidoDe({ ...hay, ...cambio.antes }, vigente.contenido),
  });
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

/**
 * Guarda el formulario: lo de siempre, sin tocar lo del taller.
 *
 * `marca` es cómo estaba al abrirlo. Lo que haya cambiado desde entonces en otra parte se
 * junta, y si es lo mismo que se cambió en el formulario, decide la persona.
 */
export const guardarFormulario = (
  repositorio: Repositorio,
  id: string | undefined,
  contenido: LoDeSiempre,
  marca?: MarcaDeVersion,
): Promise<Predicacion> => {
  if (id === undefined) return repositorio.guardar({ contenido });
  return repositorio.porTurno(async () => {
    const [vigente, leida] =
      marca === undefined || marca === null
        ? [null, null]
        : await Promise.all([repositorio.loVigente(id), repositorio.loQueSeLeyo(id, marca)]);
    // Era nueva, o se quitó mientras se escribía: de eso se encarga el motor.
    if (vigente === null || leida === null) return repositorio.guardar({ id, contenido, marca });
    const { valor, choca } = juntarTaller(
      { antes: tallerDe(leida), ahora: tallerDe({ ...leida, ...contenido }) },
      tallerDe(vigente.contenido),
    );
    if (choca) return repositorio.guardar({ id, contenido, marca });
    const { bloques } = vigente.contenido;
    return repositorio.guardar({
      id,
      contenido: contenidoDe(
        valor,
        // En el formulario el bosquejo se escribe de una pieza, y así se queda.
        { bosquejo: contenido.bosquejo, bloques },
        vigente.contenido,
      ),
      marca: vigente.marca,
    });
  });
};
