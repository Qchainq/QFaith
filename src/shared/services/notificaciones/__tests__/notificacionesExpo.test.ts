// La traducción a la biblioteca. Lo que se fija aquí son los tres sitios donde
// su forma de contar no es la de QFaith, y donde equivocarse no da ningún
// error: solo un aviso que suena otro día o un permiso que nunca se pide.
import * as Notificaciones from 'expo-notifications';
import { Platform } from 'react-native';

import { crearNotificacionesExpo } from '../notificacionesExpo';
import type { AvisoProgramable, Cadencia } from '../puertoNotificaciones';

jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 5, HIGH: 6 },
  SchedulableTriggerInputTypes: {
    DAILY: 'daily',
    WEEKLY: 'weekly',
    MONTHLY: 'monthly',
    DATE: 'date',
  },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  cancelAllScheduledNotificationsAsync: jest.fn(),
  dismissAllNotificationsAsync: jest.fn(),
  getLastNotificationResponse: jest.fn(),
  clearLastNotificationResponse: jest.fn(),
  addNotificationResponseReceivedListener: jest.fn(),
}));
const sistema = jest.mocked(Notificaciones);

const AVISO: AvisoProgramable = {
  id: 'aviso-1',
  categoria: 'habito',
  claveTitulo: 'titulo',
  claveCuerpo: 'cuerpo',
  minutoDelDia: 8 * 60 + 5,
  cadencia: { tipo: 'diaria' },
  ruta: 'Habitos',
  entidadId: 'habito-1',
};

const puerto = crearNotificacionesExpo((clave) => `[${clave}]`);
const contesta = (status: string, canAskAgain: boolean) =>
  ({ status, canAskAgain }) as Notificaciones.NotificationPermissionsStatus;

beforeEach(() => jest.clearAllMocks());

describe('el permiso', () => {
  it.each([
    ['iPhone sin preguntar', 'undetermined', true, 'sinDecidir'],
    // Android 13 dice «denied» en un teléfono recién estrenado.
    ['Android sin preguntar', 'denied', true, 'sinDecidir'],
    ['ya dijo que no', 'denied', false, 'denegado'],
    ['ya dijo que sí', 'granted', true, 'concedido'],
  ])('%s', async (_caso, status, puedePreguntarse, esperado) => {
    sistema.getPermissionsAsync.mockResolvedValue(contesta(status, puedePreguntarse));

    expect(await puerto.permisoActual()).toBe(esperado);
  });

  it('en Android hay canal antes de preguntar, o no sale el diálogo', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    sistema.requestPermissionsAsync.mockImplementation(async () => {
      expect(sistema.setNotificationChannelAsync).toHaveBeenCalledWith('recordatorios', {
        name: '[notificaciones.canal]',
        importance: 5,
        enableVibrate: true,
      });
      return contesta('granted', true);
    });

    expect(await puerto.pedirPermiso()).toBe('concedido');
    jest.restoreAllMocks();
  });
});

describe('cuándo suena', () => {
  const HORA = { channelId: 'recordatorios', hour: 8, minute: 5 };

  it.each<[string, Cadencia, object]>([
    ['cada día', { tipo: 'diaria' }, { type: 'daily', ...HORA }],
    // Para la biblioteca la semana empieza en domingo, y el domingo es 1.
    ['cada lunes', { tipo: 'semanal', dia: 1 }, { type: 'weekly', weekday: 2, ...HORA }],
    ['cada sábado', { tipo: 'semanal', dia: 6 }, { type: 'weekly', weekday: 7, ...HORA }],
    ['cada domingo', { tipo: 'semanal', dia: 7 }, { type: 'weekly', weekday: 1, ...HORA }],
    ['cada día 15', { tipo: 'mensual', dia: 15 }, { type: 'monthly', day: 15, ...HORA }],
    [
      'un solo día, a esa hora de aquí',
      { tipo: 'unica', fecha: '2026-09-05' },
      // En Bogotá son las ocho y cinco.
      { type: 'date', date: new Date('2026-09-05T13:05:00.000Z'), channelId: 'recordatorios' },
    ],
  ])('%s', async (_caso, cadencia, trigger) => {
    await puerto.programar({ ...AVISO, cadencia });

    expect(sistema.scheduleNotificationAsync).toHaveBeenCalledWith({
      identifier: 'aviso-1',
      content: {
        title: '[titulo]',
        body: '[cuerpo]',
        data: { ruta: 'Habitos', entidadId: 'habito-1', categoria: 'habito' },
      },
      trigger,
    });
  });
});

it('las citas van en su propio canal, que asoma en lo alto de la pantalla', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  await puerto.programar({
    ...AVISO,
    categoria: 'agenda',
    ruta: 'Agenda',
    cadencia: { tipo: 'unica', fecha: '2026-09-05' },
  });

  expect(sistema.setNotificationChannelAsync).toHaveBeenCalledWith('agenda', {
    name: '[notificaciones.canalDeAgenda]',
    importance: 6,
    enableVibrate: true,
  });
  expect(sistema.scheduleNotificationAsync).toHaveBeenCalledWith(
    expect.objectContaining({ trigger: expect.objectContaining({ channelId: 'agenda' }) }),
  );
  jest.restoreAllMocks();
});

describe('con la aplicación abierta', () => {
  const alLlegar = (data: unknown) => {
    crearNotificacionesExpo((clave) => clave);
    const quien = sistema.setNotificationHandler.mock.lastCall?.[0];
    return quien?.handleNotification({
      request: { content: { data } },
    } as Notificaciones.Notification);
  };
  const DE_LA_AGENDA = {
    ruta: 'Agenda',
    entidadId: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
    categoria: 'agenda',
    dia: '2026-09-05',
  };

  it('el de una cita suena: en Android, el que no suena tampoco asoma', async () => {
    expect(await alLlegar(DE_LA_AGENDA)).toMatchObject({
      shouldShowBanner: true,
      shouldPlaySound: true,
    });
  });

  it.each([
    ['el de un hábito', { ...DE_LA_AGENDA, ruta: 'Habitos', categoria: 'habito' }],
    ['uno que no se entiende', { categoria: 'agenda' }],
    ['uno sin nada', undefined],
  ])('%s se enseña sin interrumpir', async (_caso, data) => {
    expect(await alLlegar(data)).toMatchObject({ shouldShowBanner: true, shouldPlaySound: false });
  });
});

describe('al salir', () => {
  it('retira lo que iba a sonar y también lo que ya está en la pantalla bloqueada', async () => {
    await puerto.cancelarTodos();

    expect(sistema.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1);
    expect(sistema.dismissAllNotificationsAsync).toHaveBeenCalledTimes(1);
  });

  it('si una de las dos cosas falla, la otra se hace igual', async () => {
    sistema.cancelAllScheduledNotificationsAsync.mockRejectedValueOnce(new Error('no se puede'));

    await expect(puerto.cancelarTodos()).rejects.toThrow();
    expect(sistema.dismissAllNotificationsAsync).toHaveBeenCalledTimes(1);
  });
});

describe('al tocar un aviso', () => {
  const TOCADO = {
    ruta: 'Habitos',
    entidadId: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
    categoria: 'habito',
  };
  const respuesta = (data: unknown) =>
    ({ notification: { request: { content: { data } } } }) as Notificaciones.NotificationResponse;
  const dejarDeEscuchar = jest.fn();
  const oyente = jest.fn();
  const tocarAbierta = (data: unknown) =>
    sistema.addNotificationResponseReceivedListener.mock.calls[0]?.[0](respuesta(data));

  beforeEach(() => {
    sistema.getLastNotificationResponse.mockReturnValue(null);
    sistema.addNotificationResponseReceivedListener.mockReturnValue({ remove: dejarDeEscuchar });
  });

  it('se cuenta con la aplicación abierta, y se puede dejar de escuchar', () => {
    const parar = puerto.alTocar(oyente);
    expect(oyente).not.toHaveBeenCalled();

    tocarAbierta(TOCADO);
    expect(oyente).toHaveBeenCalledWith(TOCADO);

    expect(dejarDeEscuchar).not.toHaveBeenCalled();
    parar();
    expect(dejarDeEscuchar).toHaveBeenCalled();
  });

  it('se cuenta el que abrió la aplicación, y no se repite al volver a abrirla', () => {
    sistema.getLastNotificationResponse.mockReturnValue(respuesta(TOCADO));

    puerto.alTocar(oyente);

    expect(oyente).toHaveBeenCalledTimes(1);
    expect(oyente).toHaveBeenCalledWith(TOCADO);
    expect(sistema.clearLastNotificationResponse).toHaveBeenCalled();
  });

  it('el que se toca con ella abierta tampoco se repite', () => {
    puerto.alTocar(oyente);
    tocarAbierta(TOCADO);

    expect(sistema.clearLastNotificationResponse).toHaveBeenCalled();
  });

  it('si el teléfono no sabe decir cuál la abrió, se sigue escuchando', () => {
    sistema.getLastNotificationResponse.mockImplementation(() => {
      throw new Error('no disponible');
    });

    puerto.alTocar(oyente);
    tocarAbierta(TOCADO);

    expect(oyente).toHaveBeenCalledWith(TOCADO);
  });

  it('lo que no se entiende no lleva a ningún sitio', () => {
    puerto.alTocar(oyente);
    tocarAbierta({ ...TOCADO, ruta: 'Administracion' });
    tocarAbierta(undefined);

    expect(oyente).not.toHaveBeenCalled();
  });
});
