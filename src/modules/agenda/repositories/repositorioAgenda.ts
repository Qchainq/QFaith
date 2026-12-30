// Repositorio de la agenda.
//
// La base local no puede decir qué hay un día concreto: el día va cifrado. Hay que abrirlo
// todo, y la agenda se mira a cada momento. Por eso se guarda lo abierto de la vez anterior
// y solo se abre lo que haya cambiado.
import type { AlmacenLocal, ConMarca, RegistroLocal } from '@shared/database/tipos';
import { obtenerVigente } from '@shared/database/lecturaVigente';
import { cifrarConservando, sobreQueSeCorrige } from '@shared/services/contenido/conservar';
import { crearRespiro } from '@shared/services/contenido/respiro';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';
import { descifrar } from '@shared/services/crypto/servicioCriptografia';
import type { ClaveContenido, VinculoRegistro } from '@shared/services/crypto/tipos';
import type { MotorSincronizacion } from '@shared/services/sync/motorSincronizacion';

import { esquemaContenidoApunte, type Apunte, type ContenidoApunte } from '../models/apunte';

export const TIPO_AGENDA = 'agenda_items';

export interface DependenciasRepositorioAgenda {
  readonly motor: MotorSincronizacion;
  readonly almacen: AlmacenLocal;
  readonly usuarioId: string;
  readonly claveAgenda: () => ClaveContenido;
  readonly claveHash: () => Uint8Array;
}

interface Abierto {
  readonly huella: string;
  readonly apunte: Apunte;
}

export interface LecturaAgenda {
  readonly apuntes: readonly Apunte[];
  /** Los que hay y no se pueden abrir. */
  readonly ilegibles: number;
  /** Para la próxima vez. */
  readonly abiertos: ReadonlyMap<string, Abierto>;
}

/** Lo que se guarda de un apunte. Sin `id`, es nuevo. */
export interface ApunteAGuardar extends ConMarca {
  readonly id?: string;
  readonly contenido: ContenidoApunte;
  readonly completadaEn: string | null;
}

/** Marcarla no la vuelve a cifrar: solo cambia lo que va fuera del sobre. */
const huellaDe = ({ sobre, metadatos, actualizadoEn }: RegistroLocal): string =>
  [sobre.nonce, actualizadoEn, metadatos.completed_at].join(' ');

export function crearRepositorioAgenda(dependencias: DependenciasRepositorioAgenda) {
  const { motor, almacen, usuarioId } = dependencias;

  const vinculo = (entidadId: string): VinculoRegistro => ({
    usuarioId,
    tipoEntidad: TIPO_AGENDA,
    entidadId,
  });

  function aApunte(registro: RegistroLocal): Apunte | null {
    try {
      const contenido = esquemaContenidoApunte.parse(
        JSON.parse(
          descifrar({
            sobre: registro.sobre,
            clave: dependencias.claveAgenda(),
            vinculo: vinculo(registro.id),
          }),
        ),
      );
      const { completed_at: completadaEn } = registro.metadatos;
      return {
        id: registro.id,
        ...contenido,
        completadaEn: typeof completadaEn === 'string' ? completadaEn : null,
        creadoEn: registro.creadoEn,
        actualizadoEn: registro.actualizadoEn,
      };
    } catch {
      // Ni cuál ni por qué: diría cuánto tiene alguien en la agenda (invariante 2).
      return null;
    }
  }

  async function leer(anterior?: Pick<LecturaAgenda, 'abiertos'>): Promise<LecturaAgenda> {
    const respirar = crearRespiro();
    const abiertos = new Map<string, Abierto>();
    let ilegibles = 0;
    for (const registro of await almacen.listar(TIPO_AGENDA)) {
      const huella = huellaDe(registro);
      const deAntes = anterior?.abiertos.get(registro.id);
      if (deAntes?.huella === huella) {
        abiertos.set(registro.id, deAntes);
        continue;
      }
      const apunte = aApunte(registro);
      if (apunte === null) ilegibles += 1;
      else abiertos.set(registro.id, { huella, apunte });
      await respirar();
    }
    return { apuntes: [...abiertos.values()].map(({ apunte }) => apunte), ilegibles, abiertos };
  }

  async function obtener(id: string): Promise<Apunte | null> {
    const registro = await obtenerVigente(almacen, TIPO_AGENDA, id);
    return registro === null ? null : aApunte(registro);
  }

  async function guardar({
    id = generarUuid(),
    contenido,
    completadaEn,
    marca,
  }: ApunteAGuardar): Promise<Apunte> {
    const registro = await motor.registrarCambioLocal({
      id,
      tipoEntidad: TIPO_AGENDA,
      sobre: cifrarConservando({
        esquema: esquemaContenidoApunte,
        contenido,
        loQueNadieEscribe: ['vieneDe'],
        habia: await sobreQueSeCorrige(almacen, TIPO_AGENDA, id, marca),
        clave: dependencias.claveAgenda(),
        claveHash: dependencias.claveHash(),
        vinculo: vinculo(id),
      }),
      metadatos: { completed_at: completadaEn },
      marca,
    });
    const guardado = aApunte(registro);
    if (guardado === null) throw new Error('El apunte recién guardado no se puede releer');
    return guardado;
  }

  /**
   * Marca o desmarca una tarea sin volver a cifrarla: si a la vez se corrige en otro
   * teléfono, valen las dos cosas.
   */
  async function marcar(id: string, completadaEn: string | null): Promise<Apunte | null> {
    const registro = await obtenerVigente(almacen, TIPO_AGENDA, id);
    if (registro === null) return null;
    return aApunte(
      await motor.registrarCambioLocal({
        id,
        tipoEntidad: TIPO_AGENDA,
        sobre: registro.sobre,
        metadatos: { ...registro.metadatos, completed_at: completadaEn },
      }),
    );
  }

  async function eliminar(id: string): Promise<void> {
    await motor.registrarEliminacionLocal(TIPO_AGENDA, id);
  }

  /** La saca de la papelera, tal como se fue. */
  async function restaurar(id: string): Promise<void> {
    await motor.registrarRestauracionLocal(TIPO_AGENDA, id);
  }

  return { leer, obtener, guardar, marcar, eliminar, restaurar };
}

export type RepositorioAgenda = ReturnType<typeof crearRepositorioAgenda>;
