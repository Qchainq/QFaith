// Los temas que la persona ha puesto a mano, uno por cada cosa que ha corregido.
//
// El identificador se deriva del original: corregir otra vez cambia la misma ficha, y dos
// teléfonos que corrigen lo mismo hablan de la misma (el esquema solo admite una por origen).
import type { AlmacenLocal } from '@shared/database/tipos';
import { cifrarConservando, sobreQueSeCorrige } from '@shared/services/contenido/conservar';
import { generarUuidDesde } from '@shared/services/crypto/aleatoriedad';
import { descifrar } from '@shared/services/crypto/servicioCriptografia';
import type { ClaveContenido, VinculoRegistro } from '@shared/services/crypto/tipos';
import type { MotorSincronizacion } from '@shared/services/sync/motorSincronizacion';

import {
  esquemaContenidoElemento,
  ORIGENES,
  type Correccion,
  type Origen,
  type Pieza,
  type Tema,
} from '../models/biblioteca';

export const TIPO_ELEMENTO = 'life_library_items';

export interface DependenciasRepositorioBiblioteca {
  readonly motor: MotorSincronizacion;
  readonly almacen: AlmacenLocal;
  readonly usuarioId: string;
  readonly claveBiblioteca: () => ClaveContenido;
  readonly claveHash: () => Uint8Array;
}

export interface FichasGuardadas {
  readonly correcciones: readonly Correccion[];
  /**
   * Las que hacían solas las versiones de antes, con el título y un trozo de lo escrito. Ya
   * no hacen falta, y son una copia que nadie pidió.
   */
  readonly deAntes: readonly string[];
}

const esOrigen = (valor: unknown): valor is Origen =>
  typeof valor === 'string' && (ORIGENES as readonly string[]).includes(valor);

export const identificadorDeFicha = (origen: Origen, origenId: string): string =>
  generarUuidDesde(`biblioteca/${origen}/${origenId}`);

const vinculoDe = (usuarioId: string, entidadId: string): VinculoRegistro => ({
  usuarioId,
  tipoEntidad: TIPO_ELEMENTO,
  entidadId,
});

/** Lo que hay guardado. También lo pide la búsqueda, que encuentra por temas. */
export async function leerFichas({
  almacen,
  usuarioId,
  claveBiblioteca,
}: Pick<DependenciasRepositorioBiblioteca, 'usuarioId' | 'claveBiblioteca'> & {
  readonly almacen: Pick<AlmacenLocal, 'listar'>;
}): Promise<FichasGuardadas> {
  const correcciones: Correccion[] = [];
  const deAntes: string[] = [];
  for (const { id, sobre, metadatos } of await almacen.listar(TIPO_ELEMENTO)) {
    const { source_type: origen, source_id: origenId } = metadatos;
    let temas: readonly Tema[] | undefined;
    try {
      temas = esquemaContenidoElemento.parse(
        JSON.parse(
          descifrar({ sobre, clave: claveBiblioteca(), vinculo: vinculoDe(usuarioId, id) }),
        ),
      ).temasAMano;
    } catch {
      // La que no se abre, o la que ha escrito una versión más nueva con un tema que aquí
      // no existe, se deja como está: los temas de eso salen solos.
      continue;
    }
    if (temas === undefined) deAntes.push(id);
    else if (esOrigen(origen) && typeof origenId === 'string') {
      correcciones.push({ id, origen, origenId, temas });
    }
  }
  return { correcciones, deAntes };
}

export function crearRepositorioBiblioteca(dependencias: DependenciasRepositorioBiblioteca) {
  const { motor, almacen, usuarioId } = dependencias;

  const listar = (): Promise<FichasGuardadas> => leerFichas(dependencias);

  /** Lo que ha elegido la persona, y manda sobre lo que se reconozca en el texto. */
  async function corregir(
    { origen, id: origenId }: Pick<Pieza, 'origen' | 'id'>,
    temas: readonly Tema[],
  ): Promise<void> {
    const id = identificadorDeFicha(origen, origenId);
    await motor.registrarCambioLocal({
      id,
      tipoEntidad: TIPO_ELEMENTO,
      sobre: cifrarConservando({
        esquema: esquemaContenidoElemento,
        contenido: { titulo: '', resumen: '', temas: [], temasAMano: [...temas] },
        habia: await sobreQueSeCorrige(almacen, TIPO_ELEMENTO, id),
        clave: dependencias.claveBiblioteca(),
        claveHash: dependencias.claveHash(),
        vinculo: vinculoDe(usuarioId, id),
      }),
      metadatos: {
        source_type: origen,
        source_id: origenId,
        occurred_at: null,
        is_favorite: false,
      },
    });
  }

  const retirar = async (id: string): Promise<void> => {
    await motor.registrarEliminacionLocal(TIPO_ELEMENTO, id);
  };

  /** Quita lo elegido a mano: manda otra vez lo que se reconozca en el texto. */
  const volverALosSuyos = ({ origen, id }: Pick<Pieza, 'origen' | 'id'>): Promise<void> =>
    retirar(identificadorDeFicha(origen, id));

  return { listar, corregir, retirar, volverALosSuyos };
}

export type RepositorioBiblioteca = ReturnType<typeof crearRepositorioBiblioteca>;
