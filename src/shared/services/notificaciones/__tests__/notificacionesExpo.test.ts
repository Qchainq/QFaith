// La traducción a la biblioteca. Lo que se fija aquí son los tres sitios donde
// su forma de contar no es la de QFaith, y donde equivocarse no da ningún
// error: solo un aviso que suena otro día o un permiso que nunca se pide.
import * as Notificaciones from 'expo-notifications';
import { Platform } from 'react-native';

import { crearNotificacionesExpo } from '../notificacionesExpo';
import type { AvisoProgramable, Cadencia } from '../puertoNotificaciones';

jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 5 },
  SchedulableTriggerInputTypes: { DAILY: 'daily', WEEKLY: 'weekly', MONTHLY: 'monthly' },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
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
