// Las personas, con la aplicación entera: desde su ficha se va a la oración y a la agenda, y
// siempre se vuelve a ella.
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import { screen } from '@testing-library/react-native';
import * as AlmacenSeguro from 'expo-secure-store';

import es from '@shared/i18n/locales/es.json';
import { guardarCuentaLocal } from '@shared/services/auth/cuentaLocal';
import { bloquear, inicializarCuenta } from '@shared/services/keys/servicioClaves';
import { guardarAjustesBloqueo } from '@shared/services/seguridad/ajustesBloqueo';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { simularBotonAtras } from '@shared/testing/botonAtras';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { Arranque } from '../Arranque';
import { abrir, crear, enInicio, escribir, estaEn, pulsar } from './laAppEntera';

const { comun, oracion, personas } = es;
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

let atras: ReturnType<typeof simularBotonAtras>;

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
  atras = simularBotonAtras();
  bloquear();
  useEstadoSesion.setState({ fase: 'comprobando', usuario: null, dispositivoId: null });
  renderizar(<Arranque />);
  await enInicio();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const enSuFicha = () => screen.findByRole('button', { name: personas.ficha.proponerCita });

it('se añade con el «+», y desde su ficha se pide por ella y se vuelve', async () => {
  await crear('persona');
  await escribir(personas.escribir.nombre, 'Rosa');
  await pulsar(comun.guardar);
  await estaEn('inicio');
  await abrir('personas');
  await pulsar('Rosa');
  await enSuFicha();

  await pulsar('Pedir por Rosa');
  await escribir(oracion.campoTitulo, 'Por su viaje');
  await pulsar(oracion.guardar);
  expect(await screen.findByRole('header', { name: '1 oración por Rosa' })).toBeTruthy();

  // Se abre en Oración, y al cerrarla se vuelve a la ficha.
  await pulsar('Por su viaje');
  expect(await screen.findByRole('button', { name: oracion.orarAhora })).toBeTruthy();
  await atras.pulsar();
  await enSuFicha();
  await atras.pulsar();
  expect(await screen.findByRole('button', { name: 'Rosa' })).toBeTruthy();
  await atras.pulsar();
  await enInicio();
});

it('de proponer una cita o anotar una charla, sin escribir nada, se vuelve a su ficha', async () => {
  await crear('persona');
  await escribir(personas.escribir.nombre, 'Rosa');
  await pulsar(comun.guardar);
  await abrir('personas');
  await pulsar('Rosa');
  for (const accion of [personas.ficha.proponerCita, personas.ficha.anotarCharla]) {
    await enSuFicha();
    await pulsar(accion);
    // Se escribe en la agenda, y no aquí.
    await esperarQueSeVaya(() => screen.queryByRole('button', { name: accion }));
    await atras.pulsar();
    await estaEn('inicio');
  }
  await enSuFicha();
});
