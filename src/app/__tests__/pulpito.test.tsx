// Predicar, con la aplicación entera y sin conexión: del «+» al púlpito, y qué pasa si el
// teléfono la cierra a mitad.
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import { act, screen, waitFor } from '@testing-library/react-native';
import * as AlmacenSeguro from 'expo-secure-store';
import { AccessibilityInfo } from 'react-native';

import es from '@shared/i18n/locales/es.json';
import { guardarCuentaLocal } from '@shared/services/auth/cuentaLocal';
import { bloquear, inicializarCuenta } from '@shared/services/keys/servicioClaves';
import { guardarAjustesBloqueo } from '@shared/services/seguridad/ajustesBloqueo';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { Arranque } from '../Arranque';
import { crear, enInicio, escribir, pulsar } from './laAppEntera';

const { comun, predicaciones } = es;
const { pulpito, despues, empezar } = predicaciones;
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

const MINUTO = 60_000;
const pasan = (minutos: number): void => {
  jest.setSystemTime(Date.now() + minutos * MINUTO);
};
/** Se abre de cero, como cuando el teléfono la había cerrado. */
const abrirLaApp = () => {
  bloquear();
  useEstadoSesion.setState({ fase: 'comprobando', usuario: null, dispositivoId: null });
  return renderizar(<Arranque />);
};

beforeEach(async () => {
  // Domingo, a las once de la mañana en Bogotá.
  fingirHoy('2027-01-10T16:00:00.000Z');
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
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const enElPulpito = () => screen.findByRole('button', { name: pulpito.indice });

it('se cierra a mitad, y al abrirla se sigue hablando donde se iba', async () => {
  const { unmount } = abrirLaApp();
  await enInicio();
  await crear('predicacion');
  await escribir(empezar.campo, 'Juan 3:16');
  await pulsar(empezar.accion);
  await pulsar(pulpito.darla.predicacion);
  await pulsar(pulpito.antes.empezar);
  await pulsar(pulpito.encendida.no);
  await enElPulpito();
  // Se guarda lo que se lleva, y el teléfono la cierra.
  await act(async () => void (await new Promise((listo) => setTimeout(listo, 100))));
  unmount();
  pasan(12);

  abrirLaApp();
  await enElPulpito();
  expect(await screen.findByText(/^12:0\d$/)).toBeOnTheScreen();
  await pulsar(comun.cerrar);
  await pulsar(pulpito.terminar.si.pulpito);
  // «¿Cómo fue?», con lo que duró ya puesto.
  expect(await screen.findByText(despues.duro_other.replace('{{count}}', '12'))).toBeOnTheScreen();
  await pulsar(despues.listo);
  await waitFor(() => expect(screen.queryByText(despues.titulo)).toBeNull());
  expect((await screen.findAllByText('Sobre Juan 3:16')).length).toBeGreaterThan(0);
});

it('sin haber dejado ninguna a medias, se abre en Inicio', async () => {
  abrirLaApp();
  await enInicio();
  await act(async () => void (await new Promise((listo) => setTimeout(listo, 100))));
  expect(screen.queryByRole('button', { name: pulpito.indice })).toBeNull();
});
