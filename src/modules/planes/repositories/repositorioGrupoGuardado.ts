// Las lecturas en grupo, tal como se vieron la última vez. Cifradas y en este teléfono.
//
// Los nombres de quienes leen y lo que se lleva cada cual son de otras personas, así que en la
// base local van como el diario: en un sobre. Lo que queda en claro son los identificadores.
//
// No es la copia que manda. Con red se pregunta siempre, y lo que haya llegado sustituye a esto.
import type { z } from 'zod';

import type { AlmacenLocal } from '@shared/database/tipos';
import { cifrar, descifrar } from '@shared/services/crypto/servicioCriptografia';
import type { ClaveContenido } from '@shared/services/crypto/tipos';

import {
  esquemaLecturasDelGrupo,
  esquemaLoDeUnaLectura,
  type LecturasDelGrupo,
  type LoDeUnaLectura,
} from '../models/loDelGrupo';

export const TIPO_LECTURAS_VISTAS = 'group_readings_seen';
/** Lo de una de las lecturas de un plan: quién la ha leído y qué se lleva. */
export const TIPO_LECTURA_VISTA = 'group_reading_seen';
const LISTA = 'lista';

export interface DependenciasGrupoGuardado {
  readonly almacen: Pick<
    AlmacenLocal,
    'obtenerDescarga' | 'listarDescargas' | 'guardarDescargas' | 'quitarDescargas'
  >;
  readonly usuarioId: string;
  readonly clavePlanes: () => ClaveContenido;
  readonly claveHash: () => Uint8Array;
}

/** De cuál de las lecturas de qué plan. */
export interface CualDelGrupo {
  readonly lecturaId: string;
  readonly numero: number;
}

const ENTRE = ':';
const idDe = ({ lecturaId, numero }: CualDelGrupo): string => `${lecturaId}${ENTRE}${numero}`;

/**
 * De cada plan se recuerdan estas, las últimas que se hayan mirado. Las demás se olvidan: un
 * año entero de lo que otras personas escribieron no tiene por qué quedarse en este teléfono.
 */
const SE_RECUERDAN = 7;

export function crearRepositorioGrupoGuardado(dependencias: DependenciasGrupoGuardado) {
  const { almacen, usuarioId } = dependencias;

  /** `null` si no se ha visto nunca, o si lo que hay no se entiende. */
  async function leer<T>(tipo: string, id: string, esquema: z.ZodType<T>): Promise<T | null> {
    const guardado = await almacen.obtenerDescarga(tipo, id);
    if (guardado === null) return null;
    // Fuera del intento: con la aplicación bloqueada no hay clave, y eso no es no saberlo.
    const clave = dependencias.clavePlanes();
    const vinculo = { usuarioId, tipoEntidad: tipo, entidadId: id };
    try {
      return esquema.parse(JSON.parse(descifrar({ sobre: guardado.sobre, clave, vinculo })));
    } catch {
      return null;
    }
  }

  // La columna de cuándo se bajó va en claro. En la lista diría cuándo se miró, y se deja
  // vacía; en las otras dice solo el orden en que olvidarlas.
  const cerrar = (tipo: string, id: string, contenido: unknown, descargadoEn: string) => ({
    tipo,
    id,
    sobre: cifrar({
      contenido: JSON.stringify(contenido),
      clave: dependencias.clavePlanes(),
      claveHash: dependencias.claveHash(),
      vinculo: { usuarioId, tipoEntidad: tipo, entidadId: id },
    }),
    descargadoEn,
  });

  const leerLista = (): Promise<LecturasDelGrupo | null> =>
    leer(TIPO_LECTURAS_VISTAS, LISTA, esquemaLecturasDelGrupo);

  /** Va entera. De las que ya no están se olvida también lo que tuvieran dentro. */
  async function guardarLista(lista: LecturasDelGrupo): Promise<void> {
    await almacen.guardarDescargas([cerrar(TIPO_LECTURAS_VISTAS, LISTA, lista, '')]);
    const siguen = new Set(lista.lecturas.filter(({ participo }) => participo).map(({ id }) => id));
    const sobran = (await almacen.listarDescargas(TIPO_LECTURA_VISTA)).filter(
      ({ id }) => !siguen.has(id.split(ENTRE)[0] ?? ''),
    );
    if (sobran.length > 0) await almacen.quitarDescargas(sobran);
  }

  const leerUna = (cual: CualDelGrupo): Promise<LoDeUnaLectura | null> =>
    leer(TIPO_LECTURA_VISTA, idDe(cual), esquemaLoDeUnaLectura);

  async function guardarUna(cual: CualDelGrupo, lo: LoDeUnaLectura): Promise<void> {
    const suyas = (await almacen.listarDescargas(TIPO_LECTURA_VISTA)).filter(
      ({ id }) => id.startsWith(cual.lecturaId + ENTRE) && id !== idDe(cual),
    );
    const orden = Math.max(0, ...suyas.map(({ descargadoEn }) => Number(descargadoEn) || 0)) + 1;
    await almacen.guardarDescargas([cerrar(TIPO_LECTURA_VISTA, idDe(cual), lo, String(orden))]);
    const sobran = [...suyas]
      .sort((a, b) => Number(b.descargadoEn) - Number(a.descargadoEn))
      .slice(SE_RECUERDAN - 1);
    if (sobran.length > 0) await almacen.quitarDescargas(sobran);
  }

  return { leerLista, guardarLista, leerUna, guardarUna };
}

export type RepositorioGrupoGuardado = ReturnType<typeof crearRepositorioGrupoGuardado>;
