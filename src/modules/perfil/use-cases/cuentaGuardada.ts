// El perfil y los ajustes de una cuenta según este teléfono, con lo que se cambió
// aquí y todavía no ha salido.
import { leerCopia } from '@shared/database/copiaDeCuenta';

import { conCambios } from '../models/cambiosSinEnviar';
import type { Ajustes, Perfil } from '../models/perfil';
import { AJUSTES_DE_PARTIDA, PERFIL_DE_PARTIDA } from '../repositories/repositorioCuenta';
import { aAjustes, aPerfil } from './gestionPerfil';

export interface CuentaGuardada {
  /** `null` si este teléfono todavía no lo ha recibido. */
  readonly perfil: Perfil | null;
  readonly ajustes: Ajustes | null;
}

export async function leerCuentaGuardada(usuarioId: string): Promise<CuentaGuardada> {
  const [ajustes, perfil] = await Promise.all([
    leerCopia('ajustes', usuarioId, { user_id: usuarioId, ...AJUSTES_DE_PARTIDA }),
    leerCopia('perfil', usuarioId, { id: usuarioId, ...PERFIL_DE_PARTIDA }),
  ]);
  return {
    perfil: perfil === null ? null : aPerfil(conCambios(perfil)),
    ajustes: ajustes === null ? null : aAjustes(conCambios(ajustes)),
  };
}
