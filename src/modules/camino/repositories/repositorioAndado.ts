// Por qué pasos del camino se ha pasado hoy, cifrado y solo en este teléfono.
//
// Mañana ya no está: ni se guarda qué días se hizo ni se cuentan (invariante 12). Va todo en un
// sobre, y lo que se ve sin abrirlo es siempre lo mismo.
import type { AlmacenLocal } from '@shared/database/tipos';
import { cifrar, descifrar } from '@shared/services/crypto/servicioCriptografia';
import type { ClaveContenido } from '@shared/services/crypto/tipos';

import { esquemaAndado, sinAndar, type Andado } from '../models/andado';

export const TIPO_ANDADO = 'path_today';
const ID = 'camino';

export interface DependenciasAndado {
  readonly almacen: Pick<AlmacenLocal, 'obtenerDescarga' | 'guardarDescargas' | 'quitarDescargas'>;
  readonly usuarioId: string;
  readonly clave: () => ClaveContenido;
  readonly claveHash: () => Uint8Array;
}

export function crearRepositorioAndado({
  almacen,
  usuarioId,
  clave,
  claveHash,
}: DependenciasAndado) {
  const vinculo = { usuarioId, tipoEntidad: TIPO_ANDADO, entidadId: ID };

  async function guardado(): Promise<Andado | null> {
    const descarga = await almacen.obtenerDescarga(TIPO_ANDADO, ID);
    if (descarga === null) return null;
    // Fuera del intento: con la aplicación bloqueada no hay clave, y eso no es no haber andado.
    const conCual = clave();
    try {
      return esquemaAndado.parse(
        JSON.parse(descifrar({ sobre: descarga.sobre, clave: conCual, vinculo })),
      );
    } catch {
      return null;
    }
  }

  return {
    /** Lo de hoy. Lo de otro día se olvida al mirarlo. */
    async leer(hoy: string): Promise<Andado> {
      const suyo = await guardado();
      if (suyo === null || suyo.dia === hoy) return suyo ?? sinAndar(hoy);
      // Quien dejó el camino abierto anoche mira el de ayer: lo de hoy no se quita.
      if (suyo.dia < hoy) await almacen.quitarDescargas([{ tipo: TIPO_ANDADO }]);
      return sinAndar(hoy);
    },

    async cambiar(hoy: string, cambio: (andado: Andado) => Andado): Promise<void> {
      const suyo = await guardado();
      if (suyo !== null && suyo.dia > hoy) return;
      const andado = cambio(suyo?.dia === hoy ? suyo : sinAndar(hoy));
      await almacen.guardarDescargas([
        {
          tipo: TIPO_ANDADO,
          id: ID,
          sobre: cifrar({
            contenido: JSON.stringify(andado),
            clave: clave(),
            claveHash: claveHash(),
            vinculo,
          }),
          // La columna va en claro: diría cuándo se estuvo con Dios.
          descargadoEn: '',
        },
      ]);
    },
  };
}

export type RepositorioAndado = ReturnType<typeof crearRepositorioAndado>;
