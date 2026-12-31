// Lo que se apunta suelto de alguien: un avance, y que ahora necesita más cuidado. Y qué pasa
// con todo cuando la persona se quita de la lista, o vuelve.
import type { ConMarca } from '@shared/database/tipos';

import type {
  ClaseDeAvance,
  ContenidoAtencion,
  ContenidoVinculo,
  RegistroDeAcompanamiento,
} from '../models/registros';
import type { RepositorioRegistros } from '../repositories/repositorioRegistros';

export interface AvanceEscrito extends ConMarca {
  /** De uno que se corrige. */
  readonly id?: string | undefined;
  readonly personaId: string;
  readonly dia: string;
  readonly texto: string;
  readonly que: ClaseDeAvance;
  readonly objetivoId: string;
}

export function guardarAvance(
  repositorio: Pick<RepositorioRegistros, 'guardar' | 'porTurno'>,
  { id, marca, ...escrito }: AvanceEscrito,
): Promise<string> {
  return repositorio.porTurno(async () => {
    const guardado = await repositorio.guardar({
      ...(id === undefined ? {} : { id }),
      contenido: { clase: 'avance', ...escrito, texto: escrito.texto.trim() },
      marca,
    });
    return guardado.id;
  });
}

/** Con `desde` a `null`, ya no. */
export async function cambiarAtencion(
  repositorio: Pick<RepositorioRegistros, 'cambiar' | 'idDe'>,
  personaId: string,
  como: Pick<ContenidoAtencion, 'desde' | 'hasta' | 'motivo'>,
): Promise<void> {
  const ninguna: ContenidoAtencion = {
    clase: 'atencion',
    personaId,
    desde: null,
    hasta: null,
    motivo: '',
  };
  await repositorio.cambiar<ContenidoAtencion>(repositorio.idDe(ninguna), ninguna, (atencion) => ({
    ...atencion,
    ...como,
    motivo: como.motivo.trim(),
  }));
}

/** Lo que habla de esa persona. Lo propio de quien es acompañado no es de ninguna. */
const esDe = (registro: RegistroDeAcompanamiento, personaId: string): boolean =>
  registro.clase !== 'mio' && registro.personaId === personaId;

/**
 * A la papelera con ella. Lo que se quitó antes ya estaba allí, y no vuelve al recuperarla.
 *
 * Una invitación abierta se apunta para retirarla: si no, quien la tuviera podría aceptarla, y al
 * volver la persona se enseñaría un código que ya no sirve.
 *
 * Devuelve en qué acompañamiento participaba, para que deje de verlo, o `null` si en ninguno.
 */
export async function retirarLoDe(
  repositorio: Pick<RepositorioRegistros, 'leer' | 'eliminarCon' | 'cambiar'>,
  personaId: string,
): Promise<string | null> {
  const { todos } = await repositorio.leer();
  let participaba: string | null = null;
  for (const registro of todos) {
    if (!esDe(registro, personaId)) continue;
    if (registro.clase === 'vinculo') {
      participaba = registro.acompanamientoId || null;
      await repositorio.cambiar<ContenidoVinculo>(registro.id, null, sinInvitacion);
    }
    await repositorio.eliminarCon(registro.id, personaId);
  }
  return participaba;
}

/** Deja de tenerla, y queda por retirar de donde está. */
export const sinInvitacion = (vinculo: ContenidoVinculo): ContenidoVinculo =>
  vinculo.invitacion === null
    ? vinculo
    : {
        ...vinculo,
        invitacion: null,
        porRetirar: [...new Set([...vinculo.porRetirar, vinculo.invitacion.id])],
      };
