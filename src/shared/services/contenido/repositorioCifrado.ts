// Lo que se guarda entero dentro de lo cifrado, sin ningún dato fuera.
//
// La base local no puede buscar en ello: para saber qué hay, hay que abrirlo todo. Por eso
// se guarda lo abierto de la vez anterior y solo se abre lo que haya cambiado, como en la
// agenda.
import { z } from 'zod';

import { obtenerVigente } from '@shared/database/lecturaVigente';
import type { AlmacenLocal, RegistroLocal } from '@shared/database/tipos';
import { ErrorApp } from '@shared/errores/erroresApp';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';
import { cifrar, descifrar } from '@shared/services/crypto/servicioCriptografia';
import type { ClaveContenido, VinculoRegistro } from '@shared/services/crypto/tipos';
import type { MotorSincronizacion } from '@shared/services/sync/motorSincronizacion';

import type { TipoContenido } from './catalogo';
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

const esquemaCrudo = z.record(z.string(), z.unknown());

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

  /** `crudo`, tal como estaba escrito: puede llevar algo que esta versión no conoce. */
  function abrir(
    registro: RegistroLocal,
    clave: ClaveContenido,
  ): { readonly guardado: Guardado<C>; readonly crudo: object } | null {
    try {
      const crudo = esquemaCrudo.parse(
        JSON.parse(descifrar({ sobre: registro.sobre, clave, vinculo: vinculo(registro.id) })),
      );
      return {
        crudo,
        guardado: {
          ...esquema.parse(crudo),
          id: registro.id,
          creadoEn: registro.creadoEn,
          actualizadoEn: registro.actualizadoEn,
        },
      };
    } catch {
      // Ni cuál ni por qué: diría algo de lo que hay dentro (invariante 2).
      return null;
    }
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
      const abierto = abrir(registro, clave);
      if (abierto === null) ilegibles += 1;
      else abiertos.set(registro.id, { huella, guardado: abierto.guardado });
      await respirar();
    }
    return { todos: [...abiertos.values()].map(({ guardado }) => guardado), ilegibles, abiertos };
  }

  async function obtener(id: string): Promise<Guardado<C> | null> {
    const registro = await obtenerVigente(almacen, tipo, id);
    return registro === null ? null : (abrir(registro, dependencias.clave())?.guardado ?? null);
  }

  /** Sin `id`, es nuevo. Lo que está y no se puede abrir no se sustituye. */
  async function guardar({
    id = generarUuid(),
    contenido,
  }: {
    readonly id?: string;
    readonly contenido: C;
  }): Promise<Guardado<C>> {
    const clave = dependencias.clave();
    const previo = await obtenerVigente(almacen, tipo, id);
    const deAntes = previo === null ? null : abrir(previo, clave);
    if (previo !== null && deAntes === null) {
      throw new ErrorApp({
        codigo: 'CONTENIDO_ILEGIBLE',
        categoria: 'cifrado',
        claveMensaje: 'contenido.ilegible',
        puedeReintentarse: false,
      });
    }
    const registro = await motor.registrarCambioLocal({
      id,
      tipoEntidad: tipo,
      sobre: cifrar({
        // Lo que haya puesto una versión más nueva sigue ahí: solo se cambia lo que se conoce.
        contenido: JSON.stringify({ ...deAntes?.crudo, ...esquema.parse(contenido) }),
        clave,
        claveHash: dependencias.claveHash(),
        vinculo: vinculo(id),
      }),
      metadatos: {},
    });
    const abierto = abrir(registro, clave);
    if (abierto === null) throw new Error('Lo recién guardado no se puede releer');
    return abierto.guardado;
  }

  async function eliminar(id: string): Promise<void> {
    await motor.registrarEliminacionLocal(tipo, id);
  }

  return { leer, obtener, guardar, eliminar };
}

export type RepositorioCifrado<C extends object> = ReturnType<typeof crearRepositorioCifrado<C>>;
