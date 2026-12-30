// Lo que se guarda entero dentro de lo cifrado, sin ningún dato fuera.
//
// La base local no puede buscar en ello: para saber qué hay, hay que abrirlo todo. Por eso
// se guarda lo abierto de la vez anterior y solo se abre lo que haya cambiado, como en la
// agenda.
import type { z } from 'zod';

import { obtenerVigente } from '@shared/database/lecturaVigente';
import type { AlmacenLocal, ConMarca, MarcaDeVersion, RegistroLocal } from '@shared/database/tipos';
import { ErrorApp } from '@shared/errores/erroresApp';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';
import { descifrar } from '@shared/services/crypto/servicioCriptografia';
import type { ClaveContenido, SobreCifrado, VinculoRegistro } from '@shared/services/crypto/tipos';
import type { MotorSincronizacion } from '@shared/services/sync/motorSincronizacion';

import type { TipoContenido } from './catalogo';
import { cifrarConservando, sobreQueSeCorrige } from './conservar';
import { crearRespiro } from './respiro';

/** Lo que todos los repositorios de este tipo necesitan de la sesión. */
export interface DependenciasDeSesion {
  readonly motor: MotorSincronizacion;
  readonly almacen: AlmacenLocal;
  readonly usuarioId: string;
  readonly clave: () => ClaveContenido;
  readonly claveHash: () => Uint8Array;
}

export interface DependenciasRepositorioCifrado<C extends object> extends DependenciasDeSesion {
  readonly tipo: TipoContenido;
  readonly esquema: z.ZodType<C>;
}

export type Guardado<C> = C & {
  readonly id: string;
  readonly creadoEn: string;
  readonly actualizadoEn: string;
};

interface Abierto<C> {
  readonly huella: string;
  readonly guardado: Guardado<C>;
}

export interface Lectura<C> {
  readonly todos: readonly Guardado<C>[];
  /** Los que hay y no se pueden abrir. */
  readonly ilegibles: number;
  /** Para la próxima vez. */
  readonly abiertos: ReadonlyMap<string, Abierto<C>>;
}

const huellaDe = ({ sobre, actualizadoEn }: RegistroLocal): string =>
  `${sobre.nonce} ${actualizadoEn}`;

export function crearRepositorioCifrado<C extends object>(
  dependencias: DependenciasRepositorioCifrado<C>,
) {
  const { motor, almacen, usuarioId, tipo, esquema } = dependencias;

  const vinculo = (entidadId: string): VinculoRegistro => ({
    usuarioId,
    tipoEntidad: tipo,
    entidadId,
  });

  function abrirSobre(sobre: SobreCifrado, id: string, clave: ClaveContenido): C | null {
    try {
      return esquema.parse(JSON.parse(descifrar({ sobre, clave, vinculo: vinculo(id) })));
    } catch {
      // Ni cuál ni por qué: diría algo de lo que hay dentro (invariante 2).
      return null;
    }
  }

  function abrir(registro: RegistroLocal, clave: ClaveContenido): Guardado<C> | null {
    const { id, sobre, creadoEn, actualizadoEn } = registro;
    const contenido = abrirSobre(sobre, id, clave);
    return contenido === null ? null : { ...contenido, id, creadoEn, actualizadoEn };
  }

  async function leer(anterior?: Pick<Lectura<C>, 'abiertos'>): Promise<Lectura<C>> {
    // Fuera del intento de abrir: que falte la clave porque la aplicación se ha bloqueado
    // no dice que lo escrito no se pueda leer.
    const clave = dependencias.clave();
    const respirar = crearRespiro();
    const abiertos = new Map<string, Abierto<C>>();
    let ilegibles = 0;
    for (const registro of await almacen.listar(tipo)) {
      const huella = huellaDe(registro);
      const deAntes = anterior?.abiertos.get(registro.id);
      if (deAntes?.huella === huella) {
        abiertos.set(registro.id, deAntes);
        continue;
      }
      const guardado = abrir(registro, clave);
      if (guardado === null) ilegibles += 1;
      else abiertos.set(registro.id, { huella, guardado });
      await respirar();
    }
    return { todos: [...abiertos.values()].map(({ guardado }) => guardado), ilegibles, abiertos };
  }

  async function obtener(id: string): Promise<Guardado<C> | null> {
    const registro = await obtenerVigente(almacen, tipo, id);
    return registro === null ? null : abrir(registro, dependencias.clave());
  }

  /**
   * Lo que se está cambiando: lo que se leyó al abrir el formulario si se dice con `marca`,
   * y si no lo que hay ahora. `null` si no había nada.
   *
   * Lo que está y no se puede abrir no se cambia: se perdería sin saber qué era.
   */
  async function loQueSeCorrige(id: string, marca?: MarcaDeVersion): Promise<C | null> {
    const sobre = await sobreQueSeCorrige(almacen, tipo, id, marca);
    if (sobre === null) return null;
    const contenido = abrirSobre(sobre, id, dependencias.clave());
    if (contenido === null) {
      throw new ErrorApp({
        codigo: 'CONTENIDO_ILEGIBLE',
        categoria: 'cifrado',
        claveMensaje: 'contenido.ilegible',
        puedeReintentarse: false,
      });
    }
    return contenido;
  }

  /** Sin `id`, es nuevo. */
  async function guardar({
    id = generarUuid(),
    contenido,
    marca,
  }: ConMarca & {
    readonly id?: string;
    readonly contenido: C;
  }): Promise<Guardado<C>> {
    const clave = dependencias.clave();
    await loQueSeCorrige(id, marca);
    const registro = await motor.registrarCambioLocal({
      id,
      tipoEntidad: tipo,
      sobre: cifrarConservando({
        esquema,
        contenido,
        habia: await sobreQueSeCorrige(almacen, tipo, id, marca),
        clave,
        claveHash: dependencias.claveHash(),
        vinculo: vinculo(id),
      }),
      metadatos: {},
      marca,
    });
    const guardado = abrir(registro, clave);
    if (guardado === null) throw new Error('Lo recién guardado no se puede releer');
    return guardado;
  }

  async function eliminar(id: string): Promise<void> {
    await motor.registrarEliminacionLocal(tipo, id);
  }

  return { leer, obtener, loQueSeCorrige, guardar, eliminar };
}

export type RepositorioCifrado<C extends object> = ReturnType<typeof crearRepositorioCifrado<C>>;
