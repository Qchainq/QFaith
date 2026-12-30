// Lo que ya se sabe de cada cosa escrita, para no abrir miles cada vez que se entra.
//
// Cifrado, en este teléfono y en un solo sobre, como las últimas lecturas: no pasa por el
// motor, no se sube y no sale en la copia para llevarse. No lleva nada de lo escrito: de qué
// trata y qué pasajes cita, y nada más. Si falta o no se abre, se vuelve a hacer.
import { z } from 'zod';

import type { AlmacenLocal } from '@shared/database/tipos';
import { esquemaReferencia } from '@shared/services/contenido/referencia';
import { cifrar, descifrar } from '@shared/services/crypto/servicioCriptografia';
import type { ClaveContenido } from '@shared/services/crypto/tipos';

import { TEMAS } from '../models/biblioteca';
import type { YaLeido } from '../use-cases/organizarBiblioteca';

export const TIPO_INDICE = 'biblioteca_indice';
const ID = 'indice';

const esquema = z.object({
  hechoCon: z.string(),
  leido: z.array(
    z.tuple([
      z.string(),
      z.object({
        nonce: z.string(),
        conTexto: z.boolean(),
        temas: z.array(z.enum(TEMAS)),
        pasajes: z.array(esquemaReferencia),
      }),
    ]),
  ),
});

export interface DependenciasRepositorioIndice {
  readonly almacen: Pick<AlmacenLocal, 'obtenerDescarga' | 'guardarDescargas'>;
  readonly usuarioId: string;
  readonly claveBiblioteca: () => ClaveContenido;
  readonly claveHash: () => Uint8Array;
  /** Con qué reglas se hizo. Con otras, lo guardado no vale. */
  readonly hechoCon: string;
}

export function crearRepositorioIndice(dependencias: DependenciasRepositorioIndice) {
  const { almacen, usuarioId, hechoCon } = dependencias;
  const vinculo = { usuarioId, tipoEntidad: TIPO_INDICE, entidadId: ID };

  async function leer(): Promise<YaLeido> {
    const guardado = await almacen.obtenerDescarga(TIPO_INDICE, ID);
    if (guardado === null) return new Map();
    // Fuera del intento: con la aplicación bloqueada no hay clave, y eso no es que esté roto.
    const clave = dependencias.claveBiblioteca();
    try {
      const abierto = esquema.parse(
        JSON.parse(descifrar({ sobre: guardado.sobre, clave, vinculo })),
      );
      return new Map(abierto.hechoCon === hechoCon ? abierto.leido : []);
    } catch {
      return new Map();
    }
  }

  async function guardar(leido: YaLeido): Promise<void> {
    await almacen.guardarDescargas([
      {
        tipo: TIPO_INDICE,
        id: ID,
        sobre: cifrar({
          contenido: JSON.stringify({ hechoCon, leido: [...leido] }),
          clave: dependencias.claveBiblioteca(),
          claveHash: dependencias.claveHash(),
          vinculo,
        }),
        // La columna va en claro: aquí diría cuándo se entró por última vez.
        descargadoEn: '',
      },
    ]);
  }

  return { leer, guardar };
}

export type RepositorioIndice = ReturnType<typeof crearRepositorioIndice>;
