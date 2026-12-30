// Los borradores, cifrados y en este teléfono.
//
// Van con la clave de lo que acabarán siendo y atados a su formulario, como
// cualquier registro. Lo que no hacen es pasar por el motor: no se suben, no
// llegan a otro dispositivo y no salen en la copia para llevarse.
import { z } from 'zod';

import type { AlmacenLocal } from '@shared/database/tipos';
import { DOMINIO_POR_TIPO } from '@shared/services/contenido/catalogo';
import { cifrar, descifrar } from '@shared/services/crypto/servicioCriptografia';
import type {
  ClaveContenido,
  DominioCifrado,
  VinculoRegistro,
} from '@shared/services/crypto/tipos';

import {
  CLAVE_INTERNA,
  tieneBorrador,
  type ContenidoBorrador,
  type LecturaBorrador,
  type LugarDeBorrador,
  type Pendiente,
  type TipoConBorrador,
} from '../models/borrador';

const esquemaContenido = z.object({ partida: z.unknown(), valores: z.unknown() });

export interface DependenciasBorradores {
  readonly almacen: AlmacenLocal;
  readonly usuarioId: string;
  readonly claveDeDominio: (dominio: DominioCifrado) => ClaveContenido;
  readonly claveHash: () => Uint8Array;
}

// De uno en uno, y la misma cola para todos. Quien descarta lo que escribía y
// abre otro formulario enseguida se encontraría lo descartado si la lectura
// adelantara al borrado; y un guardado que llegara tarde lo resucitaría.
let cola: Promise<unknown> = Promise.resolve();

function porTurno<T>(accion: () => Promise<T>): Promise<T> {
  const resultado = cola.then(accion);
  cola = resultado.catch(() => undefined);
  return resultado;
}

export function crearRepositorioBorradores(dependencias: DependenciasBorradores) {
  const { almacen, usuarioId, claveDeDominio, claveHash } = dependencias;

  // El tipo lleva prefijo para que un borrador no valga como registro, ni al
  // revés, aunque alguien los cambiara de sitio dentro del archivo.
  const vinculo = (tipo: TipoConBorrador, clave: string): VinculoRegistro => ({
    usuarioId,
    tipoEntidad: `borrador:${tipo}`,
    entidadId: clave,
  });

  /** Lo que quedó a medias y se ofrece terminar, lo más reciente primero. */
  async function listar(): Promise<readonly Pendiente[]> {
    const borradores = await porTurno(() => almacen.listarBorradores());
    return borradores.flatMap(({ tipo, clave }) =>
      tieneBorrador(tipo) && tipo !== 'ai_messages' && !clave.startsWith(CLAVE_INTERNA)
        ? [{ tipo, clave }]
        : [],
    );
  }

  async function leer<V>(
    { tipo, clave }: LugarDeBorrador,
    esquema: z.ZodType<V>,
  ): Promise<LecturaBorrador<V>> {
    const guardado = await porTurno(() => almacen.obtenerBorrador(tipo, clave));
    if (guardado === null) return { contenido: null, ilegible: false };

    // Fuera del intento: que falte la clave porque la aplicación se ha
    // bloqueado no dice nada de lo que hay escrito.
    const claveContenido = claveDeDominio(DOMINIO_POR_TIPO[tipo]);
    try {
      const { partida, valores } = esquemaContenido.parse(
        JSON.parse(
          descifrar({
            sobre: guardado.sobre,
            clave: claveContenido,
            vinculo: vinculo(tipo, clave),
          }),
        ),
      );
      return {
        contenido: { partida: esquema.parse(partida), valores: esquema.parse(valores) },
        ilegible: false,
      };
    } catch {
      return { contenido: null, ilegible: true };
    }
  }

  async function guardar<V>(
    { tipo, clave }: LugarDeBorrador,
    contenido: ContenidoBorrador<V>,
  ): Promise<void> {
    // Se cierra antes de esperar turno: para entonces la aplicación puede
    // haberse bloqueado, y ya no habría con qué.
    const sobre = cifrar({
      contenido: JSON.stringify(contenido),
      clave: claveDeDominio(DOMINIO_POR_TIPO[tipo]),
      claveHash: claveHash(),
      vinculo: vinculo(tipo, clave),
    });
    const guardadoEn = new Date().toISOString();
    await porTurno(() => almacen.guardarBorrador({ tipo, clave, sobre, guardadoEn }));
  }

  async function quitar({ tipo, clave }: LugarDeBorrador): Promise<void> {
    await porTurno(() => almacen.quitarBorrador(tipo, clave));
  }

  return { listar, leer, guardar, quitar };
}

export type RepositorioBorradores = ReturnType<typeof crearRepositorioBorradores>;
