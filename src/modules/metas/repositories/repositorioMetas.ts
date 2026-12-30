// Dónde se guardan las metas.
import { leerMarca } from '@shared/database/lecturaVigente';
import type { MarcaDeVersion } from '@shared/database/tipos';
import {
  crearRepositorioCifrado,
  type DependenciasDeSesion,
} from '@shared/services/contenido/repositorioCifrado';

import { esquemaContenidoMeta, type ContenidoMeta } from '../models/meta';

export const TIPO_META = 'goals';

// Leer, cambiar y volver a guardar, de una en una y para todo el que lo pida: el «Hoy sí» de
// Inicio, el de la propia meta y lo que se junta de otro teléfono. Sin turno, dos toques
// seguidos leerían lo mismo y el segundo se llevaría la marca del primero.
let cola: Promise<unknown> = Promise.resolve();

export function crearRepositorioMetas(dependencias: DependenciasDeSesion) {
  const cifrado = crearRepositorioCifrado<ContenidoMeta>({
    ...dependencias,
    tipo: TIPO_META,
    esquema: esquemaContenidoMeta,
  });

  return {
    ...cifrado,

    /**
     * Lo que hay ahora y su marca, para cambiar algo de ello, o `null` si ya no está. Lanza
     * si está y no se puede abrir.
     */
    async loVigente(
      id: string,
    ): Promise<{ readonly contenido: ContenidoMeta; readonly marca: MarcaDeVersion } | null> {
      // La marca antes: si algo cambia entre las dos lecturas, sobra una pregunta.
      const marca = await leerMarca(dependencias.almacen, TIPO_META, id);
      const contenido = await cifrado.loQueSeCorrige(id, marca);
      return contenido === null ? null : { contenido, marca };
    },

    /** Espera a que acabe quien esté cambiando algo, y no deja entrar a otro hasta acabar. */
    porTurno<T>(tarea: () => Promise<T>): Promise<T> {
      const resultado = cola.then(tarea);
      cola = resultado.catch(() => undefined);
      return resultado;
    },
  };
}

export type RepositorioMetas = ReturnType<typeof crearRepositorioMetas>;
