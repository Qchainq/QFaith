// El diario y los borradores de verdad, por debajo de la pantalla, para dejar cosas puestas y
// mirar lo que ha quedado.
import { cuenta, USUARIO } from '@modules/biblia/__tests__/pestanaBiblia';
import {
  crearRepositorioBorradores,
  type RepositorioBorradores,
} from '@modules/borradores/repositories/repositorioBorradores';
import type { BorradorEntrada, EntradaDiario } from '@modules/diario/models/entradaDiario';
import {
  crearRepositorioDiario,
  TIPO_ENTIDAD,
  type RepositorioDiario,
} from '@modules/diario/repositories/repositorioDiario';
import { leerMarca } from '@shared/database/lecturaVigente';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import { claveDeReflexion, type QueReflexion } from '../models/clave';

export const HOY = '2026-12-31';
export const JUAN = { libro: 'JHN', capitulo: 3, versiculoInicio: 2, versiculoFin: 4 } as const;
export const DE_JUAN: QueReflexion = { de: 'pasaje', pasaje: JUAN };
export const DE_LA_SEMANA: QueReflexion = { de: 'semana' };

export const elDiario = (): RepositorioDiario =>
  crearRepositorioDiario({
    motor: cuenta.sincronizacion.motor,
    almacen: cuenta.sincronizacion.almacen,
    usuarioId: USUARIO,
    claveDiario: () => claveDeDominio('diario'),
    claveHash: () => clavesDerivadas().claveHash,
  });

export const losBorradores = (): RepositorioBorradores =>
  crearRepositorioBorradores({
    almacen: cuenta.sincronizacion.almacen,
    usuarioId: USUARIO,
    claveDeDominio,
    claveHash: () => clavesDerivadas().claveHash,
  });

export const lugarDe = (que: QueReflexion) =>
  ({ tipo: TIPO_ENTIDAD, clave: claveDeReflexion(que) }) as const;

export const marcaDe = (id: string) => leerMarca(cuenta.sincronizacion.almacen, TIPO_ENTIDAD, id);

/** Todo lo que hay en el diario, y que se deja leer. */
export async function lasEntradas(): Promise<readonly EntradaDiario[]> {
  const { entradas } = await elDiario().listar();
  return entradas.flatMap((una) => (una.cerrada === true ? [] : [una]));
}

/** Una ya escrita. Si no se dice otra cosa, de hoy y sobre Juan. */
export const unaEntrada = (cambio: Partial<BorradorEntrada> = {}): Promise<EntradaDiario> =>
  elDiario().guardar({
    titulo: 'Reflexión sobre Juan 3:2-4',
    cuerpo: '¿Qué me enseña?\nQue se puede preguntar de noche.',
    etiquetas: [],
    tipo: 'reflection',
    fecha: HOY,
    reflexion: DE_JUAN,
    ...cambio,
  });
