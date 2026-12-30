// Tocar un recordatorio lleva a lo suyo, con la aplicación entera.
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import { act, screen } from '@testing-library/react-native';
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
import { abrir, crear, enInicio, escribir, estaEn, pulsar } from './laAppEntera';

const { agenda, comun, notificaciones, oracion, perfil, sermones } = es;
/** Casi todo pasa sin red. La iglesia no se puede empezar sin ella. */
let mockLlaveDeLaRed: string | null = null;
const mockUsuario = { id: 'usuario-1', correo: 'ana@ejemplo.invalid' };

jest.mock('@shared/services/auth/servicioAutenticacion', () => ({
  sesionActual: async () => mockUsuario,
  comprobarSesion: async () => ({ tipo: 'sinRespuesta' }),
  tokenAcceso: async () => mockLlaveDeLaRed,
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
afterEach(() => {
  mockLlaveDeLaRed = null;
  jest.restoreAllMocks();
});

const tocar = (tocado: AvisoTocado): Promise<void> => act(async () => telefono.tocar(tocado));
const guardado = (tipo: string): string =>
  (mockBase.prepare('select id from registros where tipo_entidad = ?').get(tipo) as { id: string })
    .id;

it('el de una oración abre esa oración, esté donde esté la persona', async () => {
  await crear('peticion');
  await escribir(oracion.campoTitulo, 'Por el viaje');
  await pulsar(comun.guardar);
  await enInicio();

  await tocar({ ruta: 'Oracion', categoria: 'oracion', entidadId: guardado('prayers') });

  await estaEn('oracion');
  expect(await screen.findByRole('button', { name: oracion.marcarRespondida })).toBeTruthy();
  expect(screen.getByText('Por el viaje')).toBeTruthy();
});

it('el de lo que alguien se propuso abre justo eso, y al volver se está en Sermones', async () => {
  await abrir('sermones');
  await pulsar(sermones.acciones.nueva);
  await escribir(sermones.acciones.campoTexto, 'Llamar a mi hermano');
  await pulsar(comun.guardar);
  await screen.findByText('Llamar a mi hermano');
  await pulsar(comun.volver);
  await enInicio();

  await tocar({
    ruta: 'Sermones',
    categoria: 'sermon',
    entidadId: guardado('sermon_actions'),
  });

  expect(await screen.findByDisplayValue('Llamar a mi hermano')).toBeTruthy();
  await pulsar(comun.cerrar);
  expect(await screen.findByRole('button', { name: sermones.acciones.nueva })).toBeTruthy();
});

it('el de una cita la abre en su próxima vez, y al volver se está en la agenda', async () => {
  await crear('agenda');
  await escribir(agenda.escribir.frase, 'Café con Marta mañana a las 5');
  await pulsar(comun.guardar);
  await enInicio();

  await tocar({ ruta: 'Agenda', categoria: 'agenda', entidadId: guardado('agenda_items') });

  expect(await screen.findByRole('button', { name: agenda.detalle.editar })).toBeTruthy();
  expect(screen.getAllByText('Café con Marta').length).toBeGreaterThan(0);
  await pulsar(comun.volver);
  expect(await screen.findByRole('tab', { name: agenda.vistas.semana })).toBeTruthy();
});

it('el de un evento lo abre encima de lo que se escribía, que sigue ahí al volver', async () => {
  const { puertas, crear: nueva, evento } = es.iglesia;
  mockLlaveDeLaRed = 'de-prueba';
  jest.mocked(fetch).mockImplementation(async () => Response.json([]));
  await abrir('iglesia');
  await pulsar(new RegExp(`^${puertas.crear.titulo}`));
  await escribir(nueva.nombre, 'Iglesia del Olivo');

  // En ninguna iglesia lo tienen; lo que importa es que se busca ese.
  await tocar({ ruta: 'Iglesia', categoria: 'iglesia', entidadId: 'evento-1' });
  expect(await screen.findByText(evento.noEsta)).toBeTruthy();

  await pulsar(comun.volver);
  await pulsar(comun.volver);
  expect(await screen.findByDisplayValue('Iglesia del Olivo')).toBeTruthy();
});

it('el de seguridad lleva a la cuenta, y al volver se está en Inicio', async () => {
  await tocar({ ruta: 'Perfil', categoria: 'seguridad', entidadId: 'aviso-1' });
  expect(await screen.findByRole('button', { name: perfil.cuenta.titulo })).toBeTruthy();
  await pulsar(comun.volver);
  await enInicio();
});

it('si ya no existe, lo dice sin contar qué era', async () => {
  await tocar({ ruta: 'Oracion', categoria: 'oracion', entidadId: 'borrada' });
  expect(await screen.findByText(notificaciones.apertura.noExiste)).toBeTruthy();
  expect(screen.queryByRole('button', { name: oracion.marcarRespondida })).toBeNull();
});
