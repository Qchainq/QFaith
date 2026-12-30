// Dónde se guardan las predicaciones, las enseñanzas y las ilustraciones sueltas.
//
// Las tres van a la misma tabla. Fuera del sobre no se dice cuál es cada una: quien no puede
// leerlo no tiene por qué saber cuántas historias guarda nadie.
import { leerMarca } from '@shared/database/lecturaVigente';
import type { ConMarca, MarcaDeVersion } from '@shared/database/tipos';
import { cifrarConservando, sobreQueSeCorrige } from '@shared/services/contenido/conservar';
import { CLASE_ILUSTRACION } from '@shared/services/contenido/predicacion';
import {
  crearRepositorioCifrado,
  type DependenciasDeSesion,
  type Guardado,
  type Lectura,
} from '@shared/services/contenido/repositorioCifrado';

import {
  esquemaDeTeachings,
  tallerVacio,
  type ContenidoDeTeachings,
  type ContenidoIlustracion,
  type ContenidoPredicacion,
  type Ilustracion,
  type Predicacion,
  type PredicacionPorGuardar,
} from '../models/predicacion';

export const TIPO_PREDICACION = 'teachings';

export interface LecturaDePredicaciones {
  /** Las predicaciones y las enseñanzas. */
  readonly todos: readonly Predicacion[];
  readonly ilustraciones: readonly Ilustracion[];
  /** Los que hay y no se pueden abrir, sean de lo que sean. */
  readonly ilegibles: number;
  /** Para la próxima vez. */
  readonly abiertos: Lectura<ContenidoDeTeachings>['abiertos'];
}

type Abierta = Guardado<ContenidoDeTeachings>;
const esIlustracion = <T extends { readonly clase: string }>(
  una: T,
): una is Extract<T, { readonly clase: typeof CLASE_ILUSTRACION }> =>
  una.clase === CLASE_ILUSTRACION;

// Leer, cambiar y volver a guardar, de uno en uno y para todo el que lo pida: la parada en
// la que se escribe, un paso marcado desde la agenda y lo que se junta de otro teléfono. Sin
// turno, dos leerían lo mismo y el segundo se llevaría lo del primero.
let cola: Promise<unknown> = Promise.resolve();

export function crearRepositorioPredicaciones(dependencias: DependenciasDeSesion) {
  const { almacen, usuarioId } = dependencias;
  const cifrado = crearRepositorioCifrado<ContenidoDeTeachings>({
    ...dependencias,
    tipo: TIPO_PREDICACION,
    esquema: esquemaDeTeachings,
  });

  const comoPredicacion = (una: Abierta | null): Predicacion | null =>
    una === null || esIlustracion(una) ? null : una;

  async function leer(
    anterior?: Pick<LecturaDePredicaciones, 'abiertos'>,
  ): Promise<LecturaDePredicaciones> {
    const { todos, ilegibles, abiertos } = await cifrado.leer(anterior);
    return {
      todos: todos.filter((una): una is Predicacion => !esIlustracion(una)),
      ilustraciones: todos.filter(esIlustracion),
      ilegibles,
      abiertos,
    };
  }

  /** `null` si no está, no se abre o es una ilustración suelta. */
  const obtener = async (id: string): Promise<Predicacion | null> =>
    comoPredicacion(await cifrado.obtener(id));

  async function obtenerIlustracion(id: string): Promise<Ilustracion | null> {
    const una = await cifrado.obtener(id);
    return una !== null && esIlustracion(una) ? una : null;
  }

  /**
   * Lo que hay ahora y su marca, para cambiar algo de ello, o `null` si no está. Lanza si
   * está y no se puede abrir.
   */
  async function loVigente(
    id: string,
  ): Promise<{ readonly contenido: ContenidoPredicacion; readonly marca: MarcaDeVersion } | null> {
    // La marca antes: si algo cambia entre las dos lecturas, sobra una pregunta.
    const marca = await leerMarca(almacen, TIPO_PREDICACION, id);
    const contenido = await cifrado.loQueSeCorrige(id, marca);
    return contenido === null || esIlustracion(contenido) ? null : { contenido, marca };
  }

  /** Lo que se leyó al abrir un formulario. */
  async function loQueSeLeyo(
    id: string,
    marca: MarcaDeVersion,
  ): Promise<ContenidoPredicacion | null> {
    const contenido = await cifrado.loQueSeCorrige(id, marca);
    return contenido === null || esIlustracion(contenido) ? null : contenido;
  }

  /**
   * Sin `id`, es nueva.
   *
   * Lo que no se nombra se queda como estuviera: el formulario no sabe nada del taller, y no
   * decir nada de los bloques no es quitarlos.
   */
  async function guardar({
    id,
    contenido,
    marca,
  }: ConMarca & {
    readonly id?: string;
    readonly contenido: PredicacionPorGuardar;
  }): Promise<Predicacion> {
    const habia = id === undefined ? null : await cifrado.loQueSeCorrige(id, marca);
    const guardada = await cifrado.guardar({
      ...(id === undefined ? {} : { id }),
      contenido: {
        ...tallerVacio(),
        ...(habia === null || esIlustracion(habia) ? {} : habia),
        ...contenido,
      },
      marca,
    });
    return exigir(comoPredicacion(guardada));
  }

  /**
   * Guarda `contenido` cuando lo que hay dice otra cosa de lo mismo, sin pisar ninguna.
   *
   * `sobre` es lo último que las dos tuvieron en común. El motor ve que las dos salen de ahí
   * y han cambiado, guarda ambas y pregunta: es lo que hace entre dos teléfonos.
   */
  async function guardarLasDos({
    id,
    contenido,
    sobre,
  }: {
    readonly id: string;
    readonly contenido: ContenidoPredicacion;
    readonly sobre: ContenidoPredicacion;
  }): Promise<Predicacion> {
    const comun = cifrarConservando<ContenidoDeTeachings>({
      esquema: esquemaDeTeachings,
      contenido: sobre,
      habia: await sobreQueSeCorrige(almacen, TIPO_PREDICACION, id),
      clave: dependencias.clave(),
      claveHash: dependencias.claveHash(),
      vinculo: { usuarioId, tipoEntidad: TIPO_PREDICACION, entidadId: id },
    });
    return guardar({ id, contenido, marca: { sobre: comun, metadatos: {}, eliminadoEn: null } });
  }

  async function guardarIlustracion({
    id,
    contenido,
    marca,
  }: ConMarca & {
    readonly id?: string;
    readonly contenido: ContenidoIlustracion;
  }): Promise<Ilustracion> {
    const guardada = await cifrado.guardar({
      ...(id === undefined ? {} : { id }),
      contenido,
      marca,
    });
    return exigir(esIlustracion(guardada) ? guardada : null);
  }

  /** Espera a que acabe quien esté cambiando algo, y no deja entrar a otro hasta acabar. */
  function porTurno<T>(tarea: () => Promise<T>): Promise<T> {
    const resultado = cola.then(tarea);
    cola = resultado.catch(() => undefined);
    return resultado;
  }

  return {
    leer,
    obtener,
    obtenerIlustracion,
    loVigente,
    loQueSeLeyo,
    guardar,
    guardarLasDos,
    guardarIlustracion,
    eliminar: cifrado.eliminar,
    porTurno,
  };
}

function exigir<T>(guardada: T | null): T {
  if (guardada === null) throw new Error('Lo recién guardado no es lo que se guardó');
  return guardada;
}

export type RepositorioPredicaciones = ReturnType<typeof crearRepositorioPredicaciones>;
