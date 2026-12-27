// Que el tema y el idioma elegidos se noten.
//
// Los dos se guardaban y nadie los usaba. Son de la cuenta y no del teléfono:
// al salir se vuelve a los del sistema, que son los de quien lo tenga en la mano.
import { leerCopia } from '@shared/database/copiaDeCuenta';
import { aplicarIdioma } from '@shared/i18n';
import { useEstadoApariencia } from '@shared/state/estadoApariencia';

import { conCambios } from '../models/cambiosSinEnviar';
import type { Idioma, Tema } from '../models/perfil';
import { AJUSTES_DE_PARTIDA, PERFIL_DE_PARTIDA } from '../repositories/repositorioCuenta';
import { aAjustes, aPerfil } from './gestionPerfil';

export const aplicarTema = (tema: Tema): void => useEstadoApariencia.getState().elegirTema(tema);

export async function aplicarPreferencias({
  tema,
  idioma,
}: {
  readonly tema?: Tema;
  readonly idioma?: Idioma;
}): Promise<void> {
  if (tema !== undefined) aplicarTema(tema);
  if (idioma !== undefined) await aplicarIdioma(idioma);
}

/** Cuando no hay nadie dentro: lo que diga el teléfono. */
export async function olvidarPreferencias(): Promise<void> {
  aplicarTema('system');
  await aplicarIdioma(null);
}

/**
 * Las de esta cuenta, según la copia del teléfono.
 *
 * Se llama al arrancar **antes** de enseñar nada, también la pantalla de
 * bloqueo: si no, quien eligió el tema oscuro vería un fogonazo blanco cada vez.
 * Si no se pueden leer se queda lo del sistema; no es motivo para no abrir.
 */
export async function aplicarPreferenciasGuardadas(usuarioId: string): Promise<void> {
  try {
    const [ajustes, perfil] = await Promise.all([
      leerCopia('ajustes', usuarioId, { user_id: usuarioId, ...AJUSTES_DE_PARTIDA }),
      leerCopia('perfil', usuarioId, { id: usuarioId, ...PERFIL_DE_PARTIDA }),
    ]);
    await aplicarPreferencias({
      ...(ajustes === null ? {} : { tema: aAjustes(conCambios(ajustes)).tema }),
      ...(perfil === null ? {} : { idioma: aPerfil(conCambios(perfil)).idioma }),
    });
  } catch {
    // Nada que registrar: el motivo vendría del almacén seguro (invariante 2).
  }
}
