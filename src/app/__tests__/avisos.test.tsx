// Tocar un recordatorio lleva a lo suyo, con la aplicación entera.
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import { act, fireEvent, screen } from '@testing-library/react-native';
import * as AlmacenSeguro from 'expo-secure-store';

import es from '@shared/i18n/locales/es.json';
import { guardarCuentaLocal } from '@shared/services/auth/cuentaLocal';
import { bloquear, inicializarCuenta } from '@shared/services/keys/servicioClaves';
import type { AvisoTocado } from '@shared/services/notificaciones/aperturaDeNotificacion';
import type { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import { guardarAjustesBloqueo } from '@shared/services/seguridad/ajustesBloqueo';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { Arranque } from '../Arranque';

const { agenda, inicio, notificaciones, oracion, sermones } = es;
const mockUsuario = { id: 'usuario-1', correo: 'ana@ejemplo.invalid' };

jest.mock('@shared/services/auth/servicioAutenticacion', () => ({
  sesionActual: async () => mockUsuario,
  comprobarSesion: async () => ({ tipo: 'sinRespuesta' }),
  tokenAcceso: async () => null,
  cerrarSesion: async () => undefined,
}));

// Se crea al importar la aplicación, antes que nada de lo que hay aquí.
jest.mock('@shared/services/notificaciones/notificacionesExpo', () => {
  const telefono = jest
    .requireActual<typeof import('@shared/services/notificaciones/__tests__/puertoDePrueba')>(
      '@shared/services/notificaciones/__tests__/puertoDePrueba',
    )
    .puertoDePrueba();
  return { crearNotificacionesExpo: () => telefono.puerto, telefono };
});
const { telefono } = jest.requireMock<{
  readonly telefono: ReturnType<typeof puertoDePrueba>;
}>('@shared/services/notificaciones/notificacionesExpo');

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

beforeEach(async () => {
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
  bloquear();
  useEstadoSesion.setState({ fase: 'comprobando', usuario: null, dispositivoId: null });
  renderizar(<Arranque />);
  await enInicio();
});
afterEach(() => jest.restoreAllMocks());

const enInicio = () => screen.findByRole('button', { name: inicio.buscar });
const pulsar = async (nombre: string | RegExp): Promise<void> => {
  const uno = (await screen.findAllByRole('button', { name: nombre })).at(-1)!;
  await act(async () => void fireEvent.press(uno));
};
const escribir = async (etiqueta: string, texto: string): Promise<void> => {
  const campo = await screen.findByLabelText(etiqueta);
  await act(async () => void fireEvent.changeText(campo, texto));
};
const tocar = (tocado: AvisoTocado): Promise<void> => act(async () => telefono.tocar(tocado));
const guardado = (tipo: string): string =>
  (mockBase.prepare('select id from registros where tipo_entidad = ?').get(tipo) as { id: string })
    .id;

it('el de una oración abre esa oración, esté donde esté la persona', async () => {
  await act(async () => void fireEvent.press(screen.getByRole('button', { name: /^Oración/ })));
  await pulsar(oracion.nueva);
  await escribir(oracion.campoTitulo, 'Por el viaje');
  await pulsar('Guardar');
  await screen.findByRole('button', { name: 'Por el viaje' });
  await act(async () => void fireEvent.press(screen.getByRole('button', { name: /^Inicio/ })));

  await tocar({ ruta: 'Oracion', categoria: 'oracion', entidadId: guardado('prayers') });

  expect((await screen.findByLabelText(oracion.campoTitulo)).props.value).toBe('Por el viaje');
});

it('el de lo que alguien se propuso abre justo eso, y al volver se está en Sermones', async () => {
  await pulsar(new RegExp(`^${sermones.titulo}`));
  await pulsar(sermones.acciones.nueva);
  await escribir(sermones.acciones.campoTexto, 'Llamar a mi hermano');
  await pulsar('Guardar');
  await screen.findByText('Llamar a mi hermano');
  await pulsar('Volver');
  await enInicio();

  await tocar({
    ruta: 'Sermones',
    categoria: 'sermon',
    entidadId: guardado('sermon_actions'),
  });

  expect(await screen.findByDisplayValue('Llamar a mi hermano')).toBeTruthy();
  await pulsar('Volver');
  expect(await screen.findByRole('button', { name: sermones.acciones.nueva })).toBeTruthy();
});

it('el de una cita la abre en su próxima vez, y al volver se está en la agenda', async () => {
  await pulsar(agenda.apuntar);
  await escribir(agenda.escribir.frase, 'Café con Marta mañana a las 5');
  await pulsar('Guardar');
  await enInicio();

  await tocar({ ruta: 'Agenda', categoria: 'agenda', entidadId: guardado('agenda_items') });

  expect(await screen.findByRole('button', { name: agenda.detalle.editar })).toBeTruthy();
  expect(screen.getAllByText('Café con Marta').length).toBeGreaterThan(0);
  await pulsar('Volver');
  expect(await screen.findByRole('tab', { name: agenda.vistas.semana })).toBeTruthy();
});

it('si ya no existe, lo dice sin contar qué era', async () => {
  await tocar({ ruta: 'Oracion', categoria: 'oracion', entidadId: 'borrada' });
  expect(await screen.findByText(notificaciones.apertura.noExiste)).toBeTruthy();
  expect(screen.queryByLabelText(oracion.campoTitulo)).toBeNull();
});
