// Una agenda de verdad, con su cifrado y su motor, sin teléfono ni servidor.
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import {
  crearClaveContenido,
  derivarClaves,
  generarClaveMaestra,
} from '@shared/services/crypto/servicioCriptografia';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { crearMotorSincronizacion } from '@shared/services/sync/motorSincronizacion';

import { SIN_ORGANIZAR, type BorradorApunte, type LoDeOrganizar } from '../models/apunte';
import { crearRepositorioAgenda } from '../repositories/repositorioAgenda';

const USUARIO = 'usuario-1';

export function montarAgenda() {
  const servidor = crearServidorEnMemoria();
  const { claveHash } = derivarClaves(generarClaveMaestra());
  const clave = crearClaveContenido('agenda');
  const claveAgenda = jest.fn(() => clave);

  const enUnTelefono = (dispositivoId: string) => {
    const almacen = crearAlmacenEnMemoria();
    const motor = crearMotorSincronizacion({
      almacen,
      remoto: servidor,
      usuarioId: USUARIO,
      dispositivoId,
    });
    const repositorio = crearRepositorioAgenda({
      motor,
      almacen,
      usuarioId: USUARIO,
      claveAgenda,
      claveHash: () => claveHash,
    });
    return { almacen, motor, repositorio };
  };
  return { servidor, claveAgenda, enUnTelefono, ...enUnTelefono('dispositivo-1') };
}

export const CITA: BorradorApunte & LoDeOrganizar = {
  ...SIN_ORGANIZAR,
  clase: 'cita',
  titulo: 'Café con Marta',
  fecha: '2026-12-30',
  hora: '17:00',
  fechaFin: null,
  horaFin: null,
  lugar: '',
  personas: [],
  notas: '',
  aviso: null,
  repeticion: null,
  acuerdoDe: '',
  encargadaA: '',
};

export const TAREA: BorradorApunte & LoDeOrganizar = {
  ...CITA,
  clase: 'tarea',
  titulo: 'Reservar el salón',
  fecha: null,
  hora: null,
};

export const CADA_SEMANA = {
  cada: 'semana',
  intervalo: 1,
  dias: [],
  orden: null,
  hasta: null,
} as const satisfies BorradorApunte['repeticion'];
