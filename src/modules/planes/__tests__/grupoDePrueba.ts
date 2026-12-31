// Varias personas de una iglesia, cada una con su teléfono, leyendo juntas. No es una suite.
import { restaurar } from '@modules/papelera/use-cases/papelera';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import { derivarParDeCompartir } from '@shared/services/crypto/comparticion';
import {
  crearClaveContenido,
  derivarClaves,
  generarClaveMaestra,
} from '@shared/services/crypto/servicioCriptografia';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { crearMotorSincronizacion } from '@shared/services/sync/motorSincronizacion';
import { crearIglesiaEnMemoria } from '@shared/testing/iglesiaEnMemoria';
import { crearLecturasEnMemoria } from '@shared/testing/lecturasEnMemoria';

import { crearRepositorioGrupoGuardado } from '../repositories/repositorioGrupoGuardado';
import { crearRepositorioSeguimiento } from '../repositories/repositorioSeguimiento';
import type { FuentesDelGrupo } from '../use-cases/lecturaEnGrupo';

/** Un miércoles. */
export const HOY = '2026-12-30';

/** El Olivo, con el grupo de los jueves. Marta la lidera. */
export function crearGente() {
  const iglesia = crearIglesiaEnMemoria();
  iglesia.entra('marta', 'Marta', 'leader');
  iglesia.entra('luis', 'Luis');
  iglesia.entra('ana', 'Ana');
  iglesia.entra('ines', null);
  iglesia.grupo('jueves', 'Los jueves en casa', 'luis', 'ana', 'ines');
  const lecturas = crearLecturasEnMemoria(iglesia);
  const maestras = new Map<string, Uint8Array>();

  const deQuien = (yo: string) => {
    const maestra = maestras.get(yo) ?? generarClaveMaestra();
    maestras.set(yo, maestra);
    return maestra;
  };
  /** El teléfono de esa persona: sus planes, y lo que recuerda del grupo. */
  const telefonoDe = (yo: string) => {
    const almacen = crearAlmacenEnMemoria();
    const derivadas = derivarClaves(deQuien(yo));
    const clave = crearClaveContenido('planes');
    const comun = {
      almacen,
      usuarioId: yo,
      clavePlanes: () => clave,
      claveHash: () => derivadas.claveHash,
    };
    const motor = crearMotorSincronizacion({
      almacen,
      remoto: crearServidorEnMemoria(),
      usuarioId: yo,
      dispositivoId: `telefono-de-${yo}`,
    });
    const fuentes = {
      grupo: lecturas.para(yo),
      iglesia: iglesia.para(yo).iglesia,
      seguimiento: crearRepositorioSeguimiento({ ...comun, motor }),
    } satisfies FuentesDelGrupo;
    return {
      yo,
      almacen,
      fuentes,
      guardado: crearRepositorioGrupoGuardado(comun),
      /** Saca un plan de la papelera, con sus días. */
      restaurar: (id: string) =>
        restaurar(
          { motor, almacen, usuarioId: yo, claveDeDominio: () => clave },
          { tipo: 'user_reading_plans', id },
        ),
      miPar: () => derivarParDeCompartir(deQuien(yo)),
    };
  };
  return {
    iglesia,
    lecturas,
    telefonoDe,
    /** Han abierto la aplicación, y se les puede sellar algo. */
    conClave: (...quienes: readonly string[]): void => {
      for (const quien of quienes) {
        iglesia.datos.claves.set(quien, derivarParDeCompartir(deQuien(quien)).publicaBase64);
      }
    },
  };
}

export type Gente = ReturnType<typeof crearGente>;
export type Telefono = ReturnType<Gente['telefonoDe']>;
