// De qué eventos de la iglesia se quiere aviso, cifrado y en este teléfono.
//
// No se sube: la iglesia sabe quién va, pero no quién necesita que se lo recuerden. Van todos
// en un solo sobre, que con una fila para cada uno se vería en claro cuántos son.
import { z } from 'zod';

import type { AlmacenLocal } from '@shared/database/tipos';
import { cifrar, descifrar } from '@shared/services/crypto/servicioCriptografia';
import type { ClaveContenido } from '@shared/services/crypto/tipos';

import { esquemaAvisoDeEvento, type AvisoDeEvento } from '../models/avisoDeEvento';

export const TIPO_AVISOS_DE_EVENTOS = 'event_reminders';
const ID = 'eventos';

const esquema = z.array(esquemaAvisoDeEvento);

export interface DependenciasAvisosDeEventos {
  readonly almacen: Pick<AlmacenLocal, 'obtenerDescarga' | 'guardarDescargas' | 'quitarDescargas'>;
  readonly usuarioId: string;
  readonly claveAgenda: () => ClaveContenido;
  readonly claveHash: () => Uint8Array;
}

export function crearRepositorioAvisosDeEventos(dependencias: DependenciasAvisosDeEventos) {
  const { almacen, usuarioId } = dependencias;
  const vinculo = { usuarioId, tipoEntidad: TIPO_AVISOS_DE_EVENTOS, entidadId: ID };

  async function listar(): Promise<readonly AvisoDeEvento[]> {
    const guardados = await almacen.obtenerDescarga(TIPO_AVISOS_DE_EVENTOS, ID);
    if (guardados === null) return [];
    // Fuera del intento: con la aplicación bloqueada no hay clave, y eso no es que no haya
    // ninguno puesto.
    const clave = dependencias.claveAgenda();
    try {
      return esquema.parse(JSON.parse(descifrar({ sobre: guardados.sobre, clave, vinculo })));
    } catch {
      return [];
    }
  }

  async function guardar(avisos: readonly AvisoDeEvento[]): Promise<void> {
    if (avisos.length === 0) {
      await almacen.quitarDescargas([{ tipo: TIPO_AVISOS_DE_EVENTOS }]);
      return;
    }
    await almacen.guardarDescargas([
      {
        tipo: TIPO_AVISOS_DE_EVENTOS,
        id: ID,
        sobre: cifrar({
          contenido: JSON.stringify(avisos),
          clave: dependencias.claveAgenda(),
          claveHash: dependencias.claveHash(),
          vinculo,
        }),
        // La columna va en claro y no puede quedar vacía. Diría cuándo se pidió.
        descargadoEn: '',
      },
    ]);
  }

  /** Lo que haya, cambiado. Si se devuelve lo mismo no se escribe. */
  async function cambiar(
    como: (avisos: readonly AvisoDeEvento[]) => readonly AvisoDeEvento[],
  ): Promise<void> {
    const antes = await listar();
    const despues = como(antes);
    if (despues !== antes) await guardar(despues);
  }

  return { listar, cambiar };
}

export type RepositorioAvisosDeEventos = ReturnType<typeof crearRepositorioAvisosDeEventos>;
