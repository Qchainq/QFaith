// Borra del teléfono el contenido de una cuenta que ya no existe.
//
// Vive junto a `contextoSincronizacion` porque deshace sobre todo lo que aquel
// abre: la base local y los archivos. No cierra la conexión, que es compartida.
import { crearAlmacenSqlite } from '@shared/database/almacenSqlite';
import { esBaseSinClave } from '@shared/database/baseCifrada';
import { borrarCopias } from '@shared/database/copiaDeCuenta';
import { crearEjecutorExpo } from '@shared/database/ejecutorExpo';
import { borrarArchivosDe } from '@shared/services/storage/sistemaDeArchivosExpo';

export async function borrarContenidoLocal(usuarioId: string): Promise<void> {
  try {
    const almacen = await crearAlmacenSqlite(await crearEjecutorExpo(), usuarioId);
    await almacen.vaciar();
  } catch (causa) {
    // Sin su clave no hay nada que vaciar: ya no la abre nadie. Lo demás sí se puede borrar.
    if (!esBaseSinClave(causa)) throw causa;
  }
  borrarArchivosDe(usuarioId);
  await borrarCopias(usuarioId);
}
