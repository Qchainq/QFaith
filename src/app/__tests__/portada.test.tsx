// La portada, con la aplicación entera y sin conexión: lo que se hace enciende la semana, y
// desde ella se llega a cada sitio y se vuelve.
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import { screen, waitFor } from '@testing-library/react-native';
import * as AlmacenSeguro from 'expo-secure-store';
import { AccessibilityInfo } from 'react-native';

import es from '@shared/i18n/locales/es.json';
import { guardarCuentaLocal } from '@shared/services/auth/cuentaLocal';
import { bloquear, inicializarCuenta } from '@shared/services/keys/servicioClaves';
import { guardarAjustesBloqueo } from '@shared/services/seguridad/ajustesBloqueo';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { simularBotonAtras } from '@shared/testing/botonAtras';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { Arranque } from '../Arranque';
import { crear, enInicio, escribir, pulsar } from './laAppEntera';

const { comun, diario, metas, progreso } = es;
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
  // Sin transiciones: aquí se mira a dónde se llega, no cómo.
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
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

const titulo = (name: string | RegExp) => screen.findByRole('header', { name });
const volverAInicio = async () => {
  await atras.pulsar();
  await enInicio();
};

it('la primera vez invita, y una idea abre la meta ya puesta', async () => {
  expect(await titulo(metas.invita.titulo)).toBeTruthy();
  expect(screen.queryByText(/^Tu semana/)).toBeNull();
  await pulsar('Meta: Leer la Biblia');
  expect(await screen.findByText('Leer la Biblia 4 días por semana')).toBeTruthy();
  await pulsar(metas.escribir.guardar);

  // Guardada, se vuelve a la portada, y ya está en ella sin que falte nada.
  await enInicio();
  await waitFor(() => expect(screen.queryByText(metas.invita.titulo)).toBeNull());
  await pulsar(/^Leer la Biblia 4 días por semana/);
  await volverAInicio();
});

it('lo que se hace enciende la semana, y desde ella se llega a todo y se vuelve', async () => {
  await crear('diario');
  await escribir(diario.campoTitulo, 'Un día largo');
  await pulsar(comun.guardar);
  // Desde el «+», al guardar se vuelve a donde se estaba.
  await enInicio();

  await pulsar('Tu semana: 1 día con algo tuyo, hoy');
  expect(await titulo(progreso.titulo)).toBeTruthy();
  await volverAInicio();

  await pulsar('1 en tu diario en los últimos siete días');
  expect(await titulo(diario.titulo)).toBeTruthy();
  await volverAInicio();

  await pulsar(new RegExp(`^${metas.ponerUna.titulo}`));
  expect(await titulo(metas.escribir.nueva)).toBeTruthy();
  await volverAInicio();
});
