// Los eventos de la última vez: se guardan cifrados en este teléfono, y a nadie se le dice a
// qué iglesia se va.
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import {
  crearClaveContenido,
  derivarClaves,
  generarClaveMaestra,
} from '@shared/services/crypto/servicioCriptografia';
import type { ClaveContenido } from '@shared/services/crypto/tipos';

import type { Evento } from '../models/iglesia';
import {
  crearRepositorioEventosGuardados,
  TIPO_EVENTOS_GUARDADOS,
  type EventosDeUna,
} from '../repositories/repositorioEventosGuardados';

const VIGILIA: Evento = {
  id: 'e1',
  iglesiaId: 'olivo',
  grupo: { id: 'g1', nombre: 'Jóvenes' },
  titulo: 'Vigilia de oración',
  descripcion: null,
  lugar: 'Salón 2',
  comienzaEn: '2026-09-01T19:00:00.000Z',
  terminaEn: null,
  aforo: 20,
  plazasLibres: 3,
  requiereInscripcion: true,
  estado: 'scheduled',
  inscrito: true,
};
const TODOS: readonly EventosDeUna[] = [{ iglesiaId: 'olivo', eventos: [VIGILIA] }];

const { claveHash } = derivarClaves(generarClaveMaestra());
const CLAVE = crearClaveContenido('agenda');
const deLaCuenta = (
  almacen = crearAlmacenEnMemoria(),
  { usuarioId = 'marta', clave = CLAVE }: { usuarioId?: string; clave?: ClaveContenido } = {},
) => ({
  almacen,
  guardados: crearRepositorioEventosGuardados({
    almacen,
    usuarioId,
    claveAgenda: () => clave,
    claveHash: () => claveHash,
  }),
});

it('se leen como se guardaron, y no haberlo sabido nunca no es que no haya', async () => {
  const { guardados } = deLaCuenta();
  expect(await guardados.leer()).toBeNull();
  await guardados.guardar(TODOS);
  expect(await guardados.leer()).toEqual(TODOS);
});

it('los de una iglesia de la que se ha salido se olvidan', async () => {
  const { guardados } = deLaCuenta();
  await guardados.guardar(TODOS);
  await guardados.guardar([]);
  expect(await guardados.leer()).toEqual([]);
});

it('en claro no se ve a qué iglesia se va, ni qué hay, ni cuándo se miró', async () => {
  const { almacen, guardados } = deLaCuenta();
  await guardados.guardar(TODOS);
  const guardado = await almacen.listarDescargas(TIPO_EVENTOS_GUARDADOS);
  expect(guardado).toHaveLength(1);
  for (const suyo of ['olivo', 'Vigilia', 'Jóvenes', '2026-09-01']) {
    expect(JSON.stringify(guardado)).not.toContain(suyo);
  }
  expect(guardado[0]?.descargadoEn).toBe('');
});

it('lo de otra cuenta, o con otra clave, no se abre', async () => {
  const { almacen, guardados } = deLaCuenta();
  await guardados.guardar(TODOS);
  expect(await deLaCuenta(almacen, { usuarioId: 'ana' }).guardados.leer()).toBeNull();
  const otraClave = crearClaveContenido('agenda');
  expect(await deLaCuenta(almacen, { clave: otraClave }).guardados.leer()).toBeNull();
});

it('con la aplicación bloqueada no se dice que no se sepa', async () => {
  const { almacen, guardados } = deLaCuenta();
  await guardados.guardar(TODOS);
  const bloqueado = crearRepositorioEventosGuardados({
    almacen,
    usuarioId: 'marta',
    claveAgenda: () => {
      throw new Error('bloqueado');
    },
    claveHash: () => claveHash,
  });
  await expect(bloqueado.leer()).rejects.toThrow('bloqueado');
  // Guardar falla como promesa: lanzado a secas, tumbaba Inicio y la Agenda.
  await expect(bloqueado.guardar(TODOS)).rejects.toThrow('bloqueado');
});
