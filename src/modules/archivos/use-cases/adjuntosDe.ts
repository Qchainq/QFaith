// Lo adjunto a un registro, visto desde quien lo borra.
//
// No hace falta ninguna clave para retirarlo: por eso está aparte del
// repositorio, y lo pueden usar los módulos que solo saben borrar lo suyo.
import type { AlmacenLocal, RegistroLocal } from '@shared/database/tipos';
import type { AlmacenamientoLocal } from '@shared/services/storage/puertoAlmacenamiento';
import type { MotorSincronizacion } from '@shared/services/sync/motorSincronizacion';

import type { OrigenArchivo } from '../models/archivo';

export const TIPO_ARCHIVO = 'private_media';

export const esDe = (
  { metadatos }: RegistroLocal,
  origen: OrigenArchivo,
  origenId: string,
): boolean => metadatos.owner_type === origen && metadatos.owner_id === origenId;

export async function retirarAdjuntosDe(
  {
    motor,
    almacen,
  }: {
    readonly motor: Pick<MotorSincronizacion, 'registrarEliminacionLocal'>;
    readonly almacen: AlmacenLocal;
  },
  origen: OrigenArchivo,
  origenId: string,
): Promise<void> {
  for (const registro of await almacen.listar(TIPO_ARCHIVO)) {
    if (esDe(registro, origen, origenId)) {
      await motor.registrarEliminacionLocal(TIPO_ARCHIVO, registro.id, { seFueCon: origenId });
    }
  }
}

/** Una ficha se va de este teléfono para siempre, y con ella los bytes de aquí. */
export async function olvidarBytes(
  local: AlmacenamientoLocal,
  { tipoEntidad, metadatos }: RegistroLocal,
): Promise<void> {
  if (tipoEntidad === TIPO_ARCHIVO && typeof metadatos.storage_path === 'string') {
    await local.borrar(metadatos.storage_path);
  }
}
