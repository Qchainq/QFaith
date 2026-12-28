// Las últimas lecturas, cifradas y en este teléfono.
//
// El Documento 12 no tiene tabla para ellas, y no la necesitan: no las ha escrito nadie,
// no pasan por el motor, no se suben y no salen en la copia para llevarse. Van todas en
// un solo sobre: con una fila para cada una, se vería en claro cuáles son y de cuándo.
import type { AlmacenLocal } from '@shared/database/tipos';
import { cifrar, descifrar } from '@shared/services/crypto/servicioCriptografia';
import type { ClaveContenido } from '@shared/services/crypto/tipos';

import type { Lugar } from '../models/biblia';
import { conLectura, esquemaLecturas, type Lectura } from '../models/lecturas';

export const TIPO_LECTURAS = 'bible_history';
const ID = 'ultimas';

export interface DependenciasLecturas {
  readonly almacen: Pick<AlmacenLocal, 'obtenerDescarga' | 'guardarDescargas' | 'quitarDescargas'>;
  readonly usuarioId: string;
  readonly claveNotas: () => ClaveContenido;
  readonly claveHash: () => Uint8Array;
}

export function crearRepositorioLecturas(dependencias: DependenciasLecturas) {
  const { almacen, usuarioId } = dependencias;
  const vinculo = { usuarioId, tipoEntidad: TIPO_LECTURAS, entidadId: ID };

  async function listar(): Promise<readonly Lectura[]> {
    const guardadas = await almacen.obtenerDescarga(TIPO_LECTURAS, ID);
    if (guardadas === null) return [];
    // Fuera del intento: con la aplicación bloqueada no hay clave, y eso no es que no se
    // haya leído nada.
    const clave = dependencias.claveNotas();
    try {
      return esquemaLecturas.parse(
        JSON.parse(descifrar({ sobre: guardadas.sobre, clave, vinculo })),
      );
    } catch {
      return [];
    }
  }

  async function anotar(lugar: Lugar): Promise<void> {
    const leidaEn = new Date().toISOString();
    const lecturas = conLectura(await listar(), lugar, leidaEn);
    await almacen.guardarDescargas([
      {
        tipo: TIPO_LECTURAS,
        id: ID,
        sobre: cifrar({
          contenido: JSON.stringify(lecturas),
          clave: dependencias.claveNotas(),
          claveHash: dependencias.claveHash(),
          vinculo,
        }),
        // La columna va en claro y no puede quedar vacía. Aquí diría cuándo se leyó por
        // última vez.
        descargadoEn: '',
      },
    ]);
  }

  /** Del todo: quien borra por dónde ha pasado no espera encontrarlo en una papelera. */
  async function borrar(): Promise<void> {
    await almacen.quitarDescargas([{ tipo: TIPO_LECTURAS }]);
  }

  return { listar, anotar, borrar };
}

export type RepositorioLecturas = ReturnType<typeof crearRepositorioLecturas>;
