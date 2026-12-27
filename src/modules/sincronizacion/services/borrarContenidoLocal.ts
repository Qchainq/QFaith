// Borra del teléfono el contenido de una cuenta que ya no existe.
//
// Vive junto a `contextoSincronizacion` porque deshace lo que aquel abre: la
// base local y los archivos. No cierra la conexión, que es compartida.
import { crearAlmacenSqlite } from '@shared/database/almacenSqlite';
import { crearEjecutorExpo } from '@shared/database/ejecutorExpo';
import { borrarArchivosDe } from '@shared/services/storage/sistemaDeArchivosExpo';

export async function borrarContenidoLocal(usuarioId: string): Promise<void> {
  const almacen = await crearAlmacenSqlite(await crearEjecutorExpo(), usuarioId);
  await almacen.vaciar();
  borrarArchivosDe(usuarioId);
}
