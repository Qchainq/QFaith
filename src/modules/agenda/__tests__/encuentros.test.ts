// Lo de cada vez que se ven: que sea una sola cosa en todos los teléfonos, y que por fuera no
// se sepa de qué día es.
import { CLAVE_NUEVO } from '@modules/borradores/models/borrador';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import { generarUuidDesde } from '@shared/services/crypto/aleatoriedad';
import {
  crearClaveContenido,
  derivarClaves,
  generarClaveMaestra,
} from '@shared/services/crypto/servicioCriptografia';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { crearMotorSincronizacion } from '@shared/services/sync/motorSincronizacion';

import {
  CHARLA_NUEVA,
  claveDeAcuerdo,
  claveDeEncuentro,
  claveDeFormulario,
  leerClaveDeEncuentro,
  leerQueSeEscribe,
} from '../models/clave';
import { puntosPorTratar, type ContenidoEncuentro } from '../models/encuentro';
import { crearRepositorioEncuentros } from '../repositories/repositorioEncuentros';

const CUAL = { apunteId: '7f1c0c5e-1111-4222-8333-444455556666', dia: '2027-01-05' };
const ENCUENTRO: ContenidoEncuentro = {
  ...CUAL,
  titulo: 'Reunión de líderes',
  personas: ['Julián', 'Marta'],
  puntos: [
    { id: 'p1', texto: 'Presupuesto del salón', hecho: true },
    { id: 'p2', texto: 'Retiro de marzo', hecho: false },
  ],
  notas: 'Marta pide el presupuesto.',
};

const telefono = (claveMaestra = generarClaveMaestra()) => {
  const almacen = crearAlmacenEnMemoria();
  const { claveHash } = derivarClaves(claveMaestra);
  const clave = crearClaveContenido('agenda');
  return {
    almacen,
    repositorio: crearRepositorioEncuentros({
      almacen,
      usuarioId: 'usuario-1',
      motor: crearMotorSincronizacion({
        almacen,
        remoto: crearServidorEnMemoria(),
        usuarioId: 'usuario-1',
        dispositivoId: 'uno',
      }),
      clave: () => clave,
      claveHash: () => claveHash,
    }),
  };
};

it('el de una vez es el mismo en todos sus teléfonos', () => {
  const maestra = generarClaveMaestra();
  const id = telefono(maestra).repositorio.idDeLaVez(CUAL);
  expect(telefono(maestra).repositorio.idDeLaVez(CUAL)).toBe(id);
  expect(telefono(maestra).repositorio.idDeLaVez({ ...CUAL, dia: '2027-01-12' })).not.toBe(id);
});

it('quien solo tiene el servidor no puede averiguar de qué día es', () => {
  // Conoce el identificador de la cita y puede probar todos los días del año.
  const id = telefono().repositorio.idDeLaVez(CUAL);
  expect(id).not.toBe(telefono().repositorio.idDeLaVez(CUAL));
  expect(id).not.toBe(generarUuidDesde(`encuentro/${CUAL.apunteId}/${CUAL.dia}`));
});

it('se guarda entero, y fuera no se ve ni el día ni con quién', async () => {
  const { almacen, repositorio } = telefono();
  const id = repositorio.idDeLaVez(CUAL);
  await repositorio.guardar({ id, contenido: ENCUENTRO });
  expect(await repositorio.obtener(id)).toMatchObject(ENCUENTRO);
  expect(JSON.stringify(await almacen.obtener('encounters', id))).not.toMatch(
    /2027-01-05|Marta|Reunión|7f1c0c5e/,
  );
  expect(puntosPorTratar(ENCUENTRO)).toBe(1);
});

it('desde fuera de la agenda se nombra aparte de los apuntes', () => {
  expect(leerClaveDeEncuentro(claveDeEncuentro('abc'))).toBe('abc');
  expect(leerClaveDeEncuentro(CHARLA_NUEVA)).toBe(CLAVE_NUEVO);
  expect(leerClaveDeEncuentro(CUAL.apunteId)).toBeNull();
});

it('cada formulario suyo dice qué se escribe, y de cuál', () => {
  const vez = claveDeFormulario({ id: CUAL.apunteId, dia: CUAL.dia });
  expect(leerQueSeEscribe(vez)).toEqual({ que: 'notas', cual: vez });
  expect(leerQueSeEscribe(claveDeAcuerdo(vez))).toEqual({ que: 'acuerdo', cual: vez });
  expect(leerQueSeEscribe(claveDeAcuerdo('abc'))).toEqual({ que: 'acuerdo', cual: 'abc' });
  expect(leerQueSeEscribe('abc')).toEqual({ que: 'charla', cual: 'abc' });
  expect(leerQueSeEscribe(CLAVE_NUEVO)).toEqual({ que: 'charla', cual: CLAVE_NUEVO });
});
