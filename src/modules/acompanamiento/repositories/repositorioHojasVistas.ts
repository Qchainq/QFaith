// Lo que la otra persona enseñaba la última vez que se vio. Cifrado y en este teléfono.
//
// Lo escribió otra persona, así que en la base local va en un sobre, como el diario. Solo sirve
// para verlo sin red: con red se pregunta siempre, y lo que llega sustituye a esto entero.
import { z } from 'zod';

import type { AlmacenLocal } from '@shared/database/tipos';
import { TIPO_ACOMPANAMIENTO_VISTO } from '@shared/services/contenido/loDeOtrasPersonas';
import { cifrar, descifrar } from '@shared/services/crypto/servicioCriptografia';
import type { ClaveContenido } from '@shared/services/crypto/tipos';

import {
  esquemaHojaDeQuienAcompana,
  esquemaHojaDeQuienEsAcompanado,
  type Acompanamiento,
} from '../models/hojas';

const LISTA = 'lista';

const enMarcha = {
  id: z.string(),
  otraPersonaId: z.string(),
  iglesiaId: z.string().nullable(),
  desde: z.string().nullable(),
  publicaBase64: z.string().nullable(),
  miResumen: z.string().nullable(),
  ilegible: z.boolean(),
};

const esquemaVistos: z.ZodType<readonly Acompanamiento[]> = z.array(
  z.discriminatedUnion('soyMentor', [
    z.object({
      ...enMarcha,
      soyMentor: z.literal(true),
      invitacionId: z.string().nullable(),
      hoja: esquemaHojaDeQuienEsAcompanado.nullable(),
    }),
    z.object({
      ...enMarcha,
      soyMentor: z.literal(false),
      hoja: esquemaHojaDeQuienAcompana.nullable(),
    }),
  ]),
);

export interface DependenciasHojasVistas {
  readonly almacen: Pick<AlmacenLocal, 'obtenerDescarga' | 'guardarDescargas'>;
  readonly usuarioId: string;
  readonly clave: () => ClaveContenido;
  readonly claveHash: () => Uint8Array;
}

export function crearRepositorioHojasVistas(dependencias: DependenciasHojasVistas) {
  const { almacen, usuarioId } = dependencias;
  const tipo = TIPO_ACOMPANAMIENTO_VISTO;
  const vinculo = { usuarioId, tipoEntidad: tipo, entidadId: LISTA };

  const repositorio = {
    /** `null` si no se han visto nunca, o si lo que hay no se entiende. */
    async leer(): Promise<readonly Acompanamiento[] | null> {
      const guardado = await almacen.obtenerDescarga(tipo, LISTA);
      if (guardado === null) return null;
      // Fuera del intento: con la aplicación bloqueada no hay clave, y eso no es no saberlo.
      const clave = dependencias.clave();
      try {
        const texto = descifrar({ sobre: guardado.sobre, clave, vinculo });
        return esquemaVistos.parse(JSON.parse(texto));
      } catch {
        return null;
      }
    },
    /** Van todas: las que ya no están, terminaron, y de ellas no se recuerda nada. */
    guardar: async (acompanamientos: readonly Acompanamiento[]): Promise<void> => {
      await almacen.guardarDescargas([
        {
          tipo,
          id: LISTA,
          sobre: cifrar({
            contenido: JSON.stringify(acompanamientos),
            clave: dependencias.clave(),
            claveHash: dependencias.claveHash(),
            vinculo,
          }),
          // Va en claro, y diría cuándo se miró.
          descargadoEn: '',
        },
      ]);
    },
    /** De uno que ha terminado no se recuerda nada. */
    async quitar(acompanamientoId: string): Promise<void> {
      const vistos = await repositorio.leer();
      if (vistos?.some(({ id }) => id === acompanamientoId) !== true) return;
      await repositorio.guardar(vistos.filter(({ id }) => id !== acompanamientoId));
    },
  };
  return repositorio;
}

export type RepositorioHojasVistas = ReturnType<typeof crearRepositorioHojasVistas>;
