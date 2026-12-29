// Por qué peticiones de otras personas se está orando, cifrado y en este teléfono.
//
// Se guarda cuáles, y nunca lo que dicen: lo que otra persona comparte no se queda aquí.
// No se sube ni se le dice a nadie, tampoco a quien la compartió. Van todas en un solo
// sobre: con una fila para cada una, se vería en claro cuántas son.
import { z } from 'zod';

import type { AlmacenLocal } from '@shared/database/tipos';
import { cifrar, descifrar } from '@shared/services/crypto/servicioCriptografia';
import type { ClaveContenido } from '@shared/services/crypto/tipos';

export const TIPO_ORANDO = 'praying_for';
const ID = 'peticiones';

const esquema = z.array(z.uuid());

export interface DependenciasOrando {
  readonly almacen: Pick<AlmacenLocal, 'obtenerDescarga' | 'guardarDescargas' | 'quitarDescargas'>;
  readonly usuarioId: string;
  readonly claveOracion: () => ClaveContenido;
  readonly claveHash: () => Uint8Array;
}

export function crearRepositorioOrando(dependencias: DependenciasOrando) {
  const { almacen, usuarioId } = dependencias;
  const vinculo = { usuarioId, tipoEntidad: TIPO_ORANDO, entidadId: ID };

  async function listar(): Promise<readonly string[]> {
    const guardadas = await almacen.obtenerDescarga(TIPO_ORANDO, ID);
    if (guardadas === null) return [];
    // Fuera del intento: con la aplicación bloqueada no hay clave, y eso no es que no se
    // esté orando por nadie.
    const clave = dependencias.claveOracion();
    try {
      return esquema.parse(JSON.parse(descifrar({ sobre: guardadas.sobre, clave, vinculo })));
    } catch {
      return [];
    }
  }

  async function guardar(peticiones: readonly string[]): Promise<void> {
    if (peticiones.length === 0) {
      await almacen.quitarDescargas([{ tipo: TIPO_ORANDO }]);
      return;
    }
    await almacen.guardarDescargas([
      {
        tipo: TIPO_ORANDO,
        id: ID,
        sobre: cifrar({
          contenido: JSON.stringify(peticiones),
          clave: dependencias.claveOracion(),
          claveHash: dependencias.claveHash(),
          vinculo,
        }),
        // La columna va en claro y no puede quedar vacía. Diría cuándo se oró.
        descargadoEn: '',
      },
    ]);
  }

  /**
   * Empieza a orar por una, o deja de hacerlo. De paso se olvidan las que ya no están
   * entre las recibidas: quien las compartió las ha retirado.
   */
  async function alternar(peticionId: string, recibidas: readonly string[]): Promise<void> {
    const antes = await listar();
    const quedan = antes.filter((una) => una !== peticionId && recibidas.includes(una));
    await guardar(antes.includes(peticionId) ? quedan : [...quedan, peticionId]);
  }

  return { listar, alternar };
}

export type RepositorioOrando = ReturnType<typeof crearRepositorioOrando>;
