// Dos personas con su cuenta, cada una con sus claves y sus teléfonos, y lo que hay entre las
// dos en el servidor. No es una suite.
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import type { AlmacenLocal } from '@shared/database/tipos';
import type { LlaveDeContenido } from '@shared/services/contenido/abrirContenido';
import { derivarParDeCompartir } from '@shared/services/crypto/comparticion';
import {
  cifrar,
  crearClaveContenido,
  derivarClaves,
  descifrar,
  generarClaveMaestra,
} from '@shared/services/crypto/servicioCriptografia';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { crearMotorSincronizacion } from '@shared/services/sync/motorSincronizacion';
import {
  crearAcompanamientosEnMemoria,
  type AcompanamientosEnMemoria,
} from '@shared/testing/acompanamientosEnMemoria';

import type { ConIdentidad } from '../models/registros';
import {
  crearRepositorioRegistros,
  TIPO_ACOMPANAMIENTO,
} from '../repositories/repositorioRegistros';
import { ponerAlDiaEntreDos, type AlDia, type FuentesEntreDos } from '../use-cases/entreDos';
import type { LoDeLaAgenda } from '../use-cases/hojas';
import { juntarAcompanamientosDeOtroTelefono } from '../use-cases/juntar';
import { traerLoUltimo } from '../use-cases/loUltimo';
import { reunirAcompanamientos } from '../use-cases/reunir';

/** Un martes. */
export const HOY = '2026-12-29';
export const AHORA = new Date('2026-12-29T14:41:00.000Z');
export const MARTA = 'ficha-de-marta';
export const JUAN = 'ficha-de-juan';
export const SIN_AGENDA: LoDeLaAgenda = { proxima: null, encargos: [] };

/** Una cuenta. Todos sus teléfonos se ponen de acuerdo en su propio servidor. */
export function crearCuenta(entreDos: AcompanamientosEnMemoria, usuarioId: string) {
  const maestra = generarClaveMaestra();
  const { claveHash } = derivarClaves(maestra);
  const clave = crearClaveContenido('agenda');
  const suyo = crearServidorEnMemoria();
  const miPar = () => derivarParDeCompartir(maestra);
  entreDos.datos.claves.set(usuarioId, miPar().publicaBase64);

  function telefono(nombre = 'telefono', almacen: AlmacenLocal = crearAlmacenEnMemoria()) {
    const motor = crearMotorSincronizacion({
      almacen,
      remoto: suyo,
      usuarioId,
      dispositivoId: `${nombre} de ${usuarioId}`,
    });
    const deSesion = {
      motor,
      almacen,
      usuarioId,
      clave: () => clave,
      claveHash: () => claveHash,
    };
    const registros = crearRepositorioRegistros(deSesion);
    const olvidados: string[] = [];
    const fuentes: FuentesEntreDos = {
      registros,
      ...entreDos.para(usuarioId),
      subir: () => traerLoUltimo(deSesion),
      olvidarLoVisto: async (id) => void olvidados.push(id),
    };
    const llave: LlaveDeContenido = { usuarioId, claveDeDominio: () => clave };
    const vinculoDelSobre = (id: string) => ({
      usuarioId,
      tipoEntidad: TIPO_ACOMPANAMIENTO,
      entidadId: id,
    });
    return {
      ...deSesion,
      ...llave,
      registros,
      fuentes,
      olvidados,
      leer: async () => (await registros.leer()).todos,
      lo: async (personaId = MARTA) =>
        reunirAcompanamientos((await registros.leer()).todos).de(personaId),
      mio: async () => {
        const [mio] = reunirAcompanamientos((await registros.leer()).todos).mios;
        if (mio === undefined) throw new Error('No hay ningún proceso propio');
        return mio;
      },
      /** Una vuelta. Con otras fuentes, para que algo tarde o falle. */
      alDia: (mas: Partial<AlDia> = {}, con: FuentesEntreDos = fuentes) =>
        ponerAlDiaEntreDos(con, {
          usuarioId,
          miPar,
          claveHash: () => claveHash,
          agendaDe: () => SIN_AGENDA,
          hoy: HOY,
          puedoPublicar: () => true,
          traerLoUltimo: async () => (await traerLoUltimo(deSesion)).esLoLeido,
          ...mas,
        }),
      /** Una ronda: sube, baja y junta lo que se pueda, como la de verdad. */
      sincronizar: async (): Promise<number> => {
        await motor.sincronizar();
        const juntados = await juntarAcompanamientosDeOtroTelefono(deSesion);
        await motor.sincronizar();
        return juntados;
      },
      /** Lo que hay dentro de un registro, tal cual está, sin pasar por ningún esquema. */
      crudo: async (id: string): Promise<Record<string, unknown>> => {
        const registro = await almacen.obtener(TIPO_ACOMPANAMIENTO, id);
        if (registro === null) throw new Error('No está');
        const vinculo = vinculoDelSobre(id);
        return JSON.parse(descifrar({ sobre: registro.sobre, clave, vinculo })) as Record<
          string,
          unknown
        >;
      },
      /** Como lo dejaría otra versión de la aplicación: lo que sea. */
      ponerCrudo: (id: string, contenido: object) =>
        motor.registrarCambioLocal({
          id,
          tipoEntidad: TIPO_ACOMPANAMIENTO,
          sobre: cifrar({
            contenido: JSON.stringify(contenido),
            clave,
            claveHash,
            vinculo: vinculoDelSobre(id),
          }),
          metadatos: {},
        }),
      /** Hay algo que no se puede abrir. */
      ponerIlegible: async (): Promise<void> => {
        await motor.registrarCambioLocal({
          id: '99999999-9999-4999-8999-999999999999',
          tipoEntidad: TIPO_ACOMPANAMIENTO,
          sobre: {
            encryptedPayload: 'no se abre',
            encryptionVersion: 1,
            keyId: 'otra',
            nonce: 'n',
            contentHash: 'h',
          },
          metadatos: {},
        });
      },
    };
  }
  return { usuarioId, miPar, servidor: suyo, telefono };
}

export type Telefono = ReturnType<ReturnType<typeof crearCuenta>['telefono']>;

/** Elisa acompaña y Marta es acompañada. Todavía no hay nada entre ellas. */
export function crearLasDos() {
  const entreDos = crearAcompanamientosEnMemoria();
  return { entreDos, elisa: crearCuenta(entreDos, 'elisa'), marta: crearCuenta(entreDos, 'marta') };
}

/** Lo guarda en su sitio, el mismo en todos los teléfonos. */
export const guardarTal = (telefono: Telefono, contenido: ConIdentidad) =>
  telefono.registros.guardar({ id: telefono.registros.idDe(contenido), contenido, marca: null });
