// Organización de la Biblioteca de Vida.
//
// Recoge lo que publican los demás módulos, lo clasifica en el dispositivo y
// guarda una ficha por registro de origen. Dos reglas mandan:
//
//   1. **No se duplica contenido.** Se guarda un resumen corto y los temas,
//      nunca el texto completo. El original vive en su módulo.
//   2. **Reclasificar actualiza, no acumula.** El identificador de la ficha
//      se deriva del origen, así que pasar el organizador dos veces deja el
//      mismo número de elementos.
import type { AlmacenLocal } from '@shared/database/tipos';
import type { TipoContenido } from '@shared/services/contenido/catalogo';
import { generarUuidDesde } from '@shared/services/crypto/aleatoriedad';

import {
  resumir,
  TEMAS,
  type Aportacion,
  type ElementoBiblioteca,
  type FuenteBiblioteca,
  type Origen,
  type Tema,
} from '../models/biblioteca';
import type {
  LecturaBiblioteca,
  RepositorioBiblioteca,
} from '../repositories/repositorioBiblioteca';
import { clasificar } from './clasificador';

/** Dónde vive cada original: a él lleva su ficha. */
export const TIPO_DEL_ORIGINAL = {
  diario: 'journal_entries',
  oracion: 'prayers',
  habito: 'habits',
  notaBiblica: 'bible_notes',
} as const satisfies Record<Origen, TipoContenido>;

/** De los que se hace ficha. De los otros dos, todavía ninguna. */
const SE_ORGANIZAN: readonly TipoContenido[] = [
  TIPO_DEL_ORIGINAL.diario,
  TIPO_DEL_ORIGINAL.oracion,
];

/** Los originales de los que se puede enseñar algo, y de qué son: ni borrados ni en el Arca. */
export async function originalesALaVista(
  almacen: AlmacenLocal,
): Promise<ReadonlyMap<string, string>> {
  const registros = await Promise.all(
    Object.values(TIPO_DEL_ORIGINAL).map((tipo) => almacen.listar(tipo)),
  );
  return new Map(
    registros
      .flat()
      .filter((registro) => registro.metadatos.is_ark_protected !== true)
      .map(({ id, tipoEntidad }) => [id, tipoEntidad]),
  );
}

export interface BibliotecaALaVista extends LecturaBiblioteca {
  /** Lo escrito que todavía no tiene su ficha. */
  readonly porOrganizar: number;
}

/**
 * Las fichas, menos las de lo que ya no está a la vista.
 *
 * Una ficha lleva el título y un resumen, y sigue guardada hasta que se vuelva a
 * organizar. Sin esto, lo que se guarda en el Arca se seguiría leyendo aquí.
 */
export async function listarBiblioteca(
  repositorio: RepositorioBiblioteca,
  aLaVista: ReadonlyMap<string, string>,
): Promise<BibliotecaALaVista> {
  const { elementos, ilegibles } = await repositorio.listar();
  const conFicha = new Set(elementos.map(({ origenId }) => origenId));
  return {
    elementos: elementos.filter(({ origenId }) => aLaVista.has(origenId)),
    ilegibles,
    porOrganizar: [...aLaVista].filter(
      ([id, tipo]) => (SE_ORGANIZAN as readonly string[]).includes(tipo) && !conFicha.has(id),
    ).length,
  };
}

export interface TemaConTextos {
  readonly tema: Tema;
  readonly cuantos: number;
}

/** De qué se ha escrito, y cuánto. Primero de lo que más; de lo que no hay nada, nada. */
export function temasConTextos(elementos: readonly ElementoBiblioteca[]): readonly TemaConTextos[] {
  return TEMAS.map((tema) => ({ tema, cuantos: filtrarPorTema(elementos, tema).length }))
    .filter(({ cuantos }) => cuantos > 0)
    .sort((a, b) => b.cuantos - a.cuantos);
}

/** Identificador estable de la ficha de un registro. */
export function identificadorDeFicha(origen: string, origenId: string): string {
  return generarUuidDesde(`biblioteca/${origen}/${origenId}`);
}

export interface ResumenOrganizacion {
  readonly registrados: number;
  readonly retirados: number;
}

/**
 * Pasa el organizador sobre todas las fuentes.
 *
 * Las fichas cuyo registro de origen ya no aparece se retiran: si alguien
 * borró una entrada del diario, su rastro en la Biblioteca tiene que
 * desaparecer también. Dejarlo sería una copia del contenido por la puerta de
 * atrás.
 */
export async function organizar(
  repositorio: RepositorioBiblioteca,
  fuentes: readonly FuenteBiblioteca[],
): Promise<ResumenOrganizacion> {
  const aportaciones: Aportacion[] = [];
  for (const fuente of fuentes) {
    aportaciones.push(...(await fuente.aportaciones()));
  }

  const vigentes = new Set<string>();
  for (const aportacion of aportaciones) {
    const id = identificadorDeFicha(aportacion.origen, aportacion.origenId);
    vigentes.add(id);

    await repositorio.registrar({
      id,
      origen: aportacion.origen,
      origenId: aportacion.origenId,
      ocurridoEn: aportacion.ocurridoEn,
      contenido: {
        titulo: aportacion.titulo.slice(0, 200),
        // Un resumen corto, no el texto: la Biblioteca organiza, no copia.
        resumen: resumir(aportacion.texto),
        temas: [...clasificar(`${aportacion.titulo} ${aportacion.texto}`)],
      },
    });
  }

  const { elementos } = await repositorio.listar();
  const huerfanos = elementos.filter((elemento) => !vigentes.has(elemento.id));
  for (const huerfano of huerfanos) {
    await repositorio.retirar(huerfano.id);
  }

  return { registrados: aportaciones.length, retirados: huerfanos.length };
}

/** Filtra por tema. Sin tema devuelve todo, en su orden cronológico. */
export function filtrarPorTema(
  elementos: readonly ElementoBiblioteca[],
  tema: Tema | null,
): readonly ElementoBiblioteca[] {
  if (tema === null) return elementos;
  return elementos.filter(({ temas }) => temas.includes(tema));
}
