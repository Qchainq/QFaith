// Los eventos de la iglesia, tal como se vieron la última vez. Cifrados y en este teléfono.
//
// Los trae la red, y quien mira su agenda en el metro no la tiene: sin esto, el domingo se
// queda vacío y parece que no hay nada. Van todos en un solo sobre: a qué iglesia se va, y
// cuántos eventos tiene, tampoco se ve en claro.
import { z } from 'zod';

import type { AlmacenLocal } from '@shared/database/tipos';
import { cifrar, descifrar } from '@shared/services/crypto/servicioCriptografia';
import type { ClaveContenido } from '@shared/services/crypto/tipos';

import type { Evento } from '../models/iglesia';

export const TIPO_EVENTOS_GUARDADOS = 'church_events_seen';
const ID = 'eventos';

/** Los de una iglesia en la que se está. */
export interface EventosDeUna {
  readonly iglesiaId: string;
  readonly eventos: readonly Evento[];
}

const texto = z.string().nullable();
const esquema = z.array(
  z.object({
    iglesiaId: z.string(),
    eventos: z.array(
      z.object({
        id: z.string(),
        iglesiaId: z.string(),
        grupo: z.object({ id: z.string(), nombre: z.string() }).nullable(),
        titulo: z.string(),
        descripcion: texto,
        lugar: texto,
        comienzaEn: z.string(),
        terminaEn: texto,
        aforo: z.number().nullable(),
        plazasLibres: z.number().nullable(),
        requiereInscripcion: z.boolean(),
        estado: z.enum(['scheduled', 'cancelled', 'finished']),
        inscrito: z.boolean(),
      }),
    ),
  }),
);

export interface DependenciasEventosGuardados {
  readonly almacen: Pick<AlmacenLocal, 'obtenerDescarga' | 'guardarDescargas'>;
  readonly usuarioId: string;
  readonly claveAgenda: () => ClaveContenido;
  readonly claveHash: () => Uint8Array;
}

export function crearRepositorioEventosGuardados(dependencias: DependenciasEventosGuardados) {
  const { almacen, usuarioId } = dependencias;
  const vinculo = { usuarioId, tipoEntidad: TIPO_EVENTOS_GUARDADOS, entidadId: ID };

  /** `null` si todavía no se ha sabido nunca. Vacío es que no se está en ninguna iglesia. */
  async function leer(): Promise<readonly EventosDeUna[] | null> {
    const guardados = await almacen.obtenerDescarga(TIPO_EVENTOS_GUARDADOS, ID);
    if (guardados === null) return null;
    // Fuera del intento: con la aplicación bloqueada no hay clave, y eso no es no saberlo.
    const clave = dependencias.claveAgenda();
    try {
      return esquema.parse(JSON.parse(descifrar({ sobre: guardados.sobre, clave, vinculo })));
    } catch {
      return null;
    }
  }

  /** Van todas. La que no esté es una en la que ya no se está, y lo suyo se olvida. */
  // `async`: con la aplicación bloqueada no hay clave, y quien llama espera una promesa que falle.
  const guardar = async (deCadaUna: readonly EventosDeUna[]): Promise<void> =>
    almacen.guardarDescargas([
      {
        tipo: TIPO_EVENTOS_GUARDADOS,
        id: ID,
        sobre: cifrar({
          contenido: JSON.stringify(deCadaUna),
          clave: dependencias.claveAgenda(),
          claveHash: dependencias.claveHash(),
          vinculo,
        }),
        // La columna va en claro y no puede quedar vacía. Diría cuándo se miró.
        descargadoEn: '',
      },
    ]);

  return { leer, guardar };
}

export type RepositorioEventosGuardados = ReturnType<typeof crearRepositorioEventosGuardados>;
