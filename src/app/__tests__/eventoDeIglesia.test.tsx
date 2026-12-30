// Un evento de la iglesia, con la aplicación entera: de la agenda se va a él y se vuelve, y sin
// conexión sigue estando a la vista.
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import { screen } from '@testing-library/react-native';
import * as AlmacenSeguro from 'expo-secure-store';

import es from '@shared/i18n/locales/es.json';
import { guardarCuentaLocal } from '@shared/services/auth/cuentaLocal';
import { bloquear, inicializarCuenta } from '@shared/services/keys/servicioClaves';
import { guardarAjustesBloqueo } from '@shared/services/seguridad/ajustesBloqueo';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { crearIglesiaEnMemoria, errorDeRed } from '@shared/testing/iglesiaEnMemoria';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { Arranque } from '../Arranque';
import { enInicio, estaEn, irA, pulsar } from './laAppEntera';

const { agenda, comun, iglesia: textos } = es;
const mockUsuario = { id: 'usuario-1', correo: 'ana@ejemplo.invalid' };

jest.mock('@shared/services/auth/servicioAutenticacion', () => ({
  sesionActual: async () => mockUsuario,
  comprobarSesion: async () => ({ tipo: 'sinRespuesta' }),
  tokenAcceso: async () => null,
  cerrarSesion: async () => undefined,
}));
jest.mock('@shared/services/supabase/rest', () => ({
  crearClienteRest: () => ({
    peticion: async () => {
      throw new Error('sin red');
    },
    comoError: () => new Error('fallo del servidor'),
  }),
}));

const mockIglesia = { deQuien: crearIglesiaEnMemoria(), hayRed: true, sinRed: errorDeRed };
jest.mock('@shared/services/supabase/repositorioIglesia', () => ({
  ...jest.requireActual<object>('@shared/services/supabase/repositorioIglesia'),
  crearRepositorioIglesia: () =>
    Object.fromEntries(
      Object.entries(mockIglesia.deQuien.para('usuario-1').iglesia).map(([que, hace]) => [
        que,
        async (...datos: unknown[]) => {
          if (!mockIglesia.hayRed) throw mockIglesia.sinRed();
          return (hace as (...datos: unknown[]) => unknown)(...datos);
        },
      ]),
    ),
}));

let mockBase: DatabaseSync;
jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: async () => ({
    execAsync: async (sql: string) =>
      mockBase.exec(sql.replace(/pragma journal_mode = WAL;?/i, '')),
    runAsync: async (sql: string, valores: SQLInputValue[] = []) =>
      mockBase.prepare(sql).run(...valores),
    getAllAsync: async (sql: string, valores: SQLInputValue[] = []) =>
      mockBase.prepare(sql).all(...valores),
    getFirstAsync: async (sql: string, valores: SQLInputValue[] = []) =>
      mockBase.prepare(sql).get(...valores) ?? null,
    closeAsync: async () => undefined,
  }),
}));

const abrirDesdeCero = (): void => {
  bloquear();
  useEstadoSesion.setState({ fase: 'comprobando', usuario: null, dispositivoId: null });
  renderizar(<Arranque />);
};

beforeEach(async () => {
  // Martes, a las diez de la mañana en Bogotá.
  fingirHoy('2026-12-29T15:00:00.000Z');
  (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen.clear();
  mockBase = new DatabaseSync(':memory:');
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('sin red'));
  await guardarAjustesBloqueo(mockUsuario.id, { pedirAlAbrir: false, segundosDeEspera: 0 });
  const material = await inicializarCuenta({ usuarioId: mockUsuario.id, llave: llaveDePrueba() });
  await guardarCuentaLocal({
    usuario: mockUsuario,
    dispositivoId: 'dispositivo-1',
    sobres: material.sobresClaves,
    sobrePorSubir: null,
    correoPorCambiar: null,
  });
  mockIglesia.hayRed = true;
  mockIglesia.deQuien = crearIglesiaEnMemoria();
  const { deQuien } = mockIglesia;
  deQuien.entra(mockUsuario.id, 'Ana');
  for (const [id, title] of [
    ['evento-1', 'Culto de oración'],
    ['evento-2', 'Vigilia de alabanza'],
  ] as const) {
    deQuien.datos.eventos.push({
      id,
      church_id: 'iglesia-1',
      title,
      description: null,
      location: 'Salón 2',
      starts_at: id === 'evento-1' ? '2026-12-30T00:00:00.000Z' : '2026-12-30T02:00:00.000Z',
      ends_at: null,
      capacity: null,
      registration_required: false,
      status: 'scheduled',
    });
  }
  abrirDesdeCero();
  await enInicio();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const elEvento = () => screen.findByRole('header', { name: textos.evento.titulo });

it('tocarlo en la agenda abre ese evento, en su iglesia, y volver regresa a la agenda', async () => {
  await irA('agenda');
  await pulsar(/Vigilia de alabanza/);
  expect(await elEvento()).toBeTruthy();
  expect(screen.getByText('Iglesia de prueba')).toBeTruthy();
  expect(screen.getByRole('button', { name: textos.eventos.ir })).toBeTruthy();

  await pulsar(comun.volver);
  await estaEn('agenda');
  // Otro día, otro evento: cada vez se abre el que se toca.
  await pulsar(/Culto de oración/);
  expect(await elEvento()).toBeTruthy();
  expect(screen.getAllByText('Culto de oración').length).toBeGreaterThan(0);
});

it('sin conexión siguen en la agenda, se dice que no están al día, y se abren', async () => {
  await irA('agenda');
  await screen.findByRole('button', { name: /Culto de oración/ });
  screen.unmount();

  mockIglesia.hayRed = false;
  abrirDesdeCero();
  await enInicio();
  await irA('agenda');
  expect(await screen.findByRole('button', { name: /Culto de oración/ })).toBeTruthy();
  expect(await screen.findByText(new RegExp(agenda.sinIglesia.slice(0, 40)))).toBeTruthy();

  await pulsar(/Culto de oración/);
  expect(await elEvento()).toBeTruthy();
  expect(await screen.findByText(new RegExp(textos.evento.deAntes.slice(0, 30)))).toBeTruthy();
});
