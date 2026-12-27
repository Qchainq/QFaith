// Abrir la aplicación sin cobertura, de punta a punta.
//
// Aquí solo es falso lo que está al otro lado del cable: el servidor y el SDK
// que le habla, que contestan lo que contestan de verdad cuando no hay red. El
// resto es lo que lleva la aplicación, incluida una base local que sobrevive a
// cerrarla, porque sin eso no se estaría probando un arranque.
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import { QueryClient } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as AlmacenSeguro from 'expo-secure-store';

import { DOMINIOS_CIFRADO } from '@shared/services/crypto/tipos';
import {
  bloquear,
  claveDeDominio,
  inicializarCuenta,
  type SobreClavePersistido,
} from '@shared/services/keys/servicioClaves';
import { guardarAjustesBloqueo } from '@shared/services/seguridad/ajustesBloqueo';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { renderizar } from '@shared/testing/renderizar';

import { Arranque } from '../Arranque';

const mockUsuario = { id: '11111111-1111-4111-8111-111111111111', email: 'ana@ejemplo.invalid' };
type FilaSobre = Readonly<Record<string, unknown>>;

const mockServidor: {
  red: boolean;
  sesion: 'vigente' | 'cerrada';
  guardada: boolean;
  sobres: FilaSobre[];
  /** Lo que se haya cambiado de los ajustes de partida. */
  ajustes: Record<string, unknown>;
  eliminacion: 'ninguna' | 'pedida' | 'ejecutada';
} = {
  red: true,
  sesion: 'vigente',
  guardada: true,
  sobres: [],
  ajustes: {},
  eliminacion: 'ninguna',
};

jest.mock('@shared/services/supabase/clienteSupabase', () => ({
  claveDeSesion: () => 'sesion',
  clienteSupabase: () => ({
    auth: {
      // Con el token caducado, que es lo normal horas después: sin red el SDK
      // dice que no hay sesión, y solo el error distingue un caso del otro.
      getSession: async () => {
        if (!mockServidor.guardada) return { data: { session: null }, error: null };
        if (!mockServidor.red) return { data: { session: null }, error: { status: 0 } };
        if (mockServidor.sesion === 'cerrada') {
          return { data: { session: null }, error: { status: 400 } };
        }
        return { data: { session: { access_token: 't', user: mockUsuario } }, error: null };
      },
      signOut: async () => {
        if (!mockServidor.red) return { error: { status: 0 } };
        mockServidor.guardada = false;
        return { error: null };
      },
    },
  }),
}));

// La misma base cada vez que se abre, como el archivo de un teléfono.
let mockBase: DatabaseSync | undefined;
const mockAbrirBase = async () => {
  const base = (mockBase ??= new DatabaseSync(':memory:'));
  return {
    execAsync: async (sql: string) => base.exec(sql.replace(/pragma journal_mode = WAL;?/i, '')),
    runAsync: async (sql: string, valores: SQLInputValue[] = []) =>
      base.prepare(sql).run(...valores),
    getAllAsync: async (sql: string, valores: SQLInputValue[] = []) =>
      base.prepare(sql).all(...valores),
    getFirstAsync: async (sql: string, valores: SQLInputValue[] = []) =>
      base.prepare(sql).get(...valores) ?? null,
    closeAsync: async () => undefined,
  };
};
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: () => mockAbrirBase() }));

// El sistema de avisos no existe fuera de un teléfono. Como el de verdad,
// recuerda lo programado y el permiso aunque la aplicación se cierre.
const mockAvisos = {
  permiso: 'undetermined',
  preguntas: 0,
  programados: new Map<string, { readonly identifier: string; readonly trigger: unknown }>(),
};
jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 5 },
  SchedulableTriggerInputTypes: { DAILY: 'daily', WEEKLY: 'weekly', MONTHLY: 'monthly' },
  setNotificationHandler: () => undefined,
  setNotificationChannelAsync: async () => null,
  getPermissionsAsync: async () => ({ status: mockAvisos.permiso, canAskAgain: true }),
  requestPermissionsAsync: async () => {
    mockAvisos.preguntas += 1;
    mockAvisos.permiso = 'granted';
    return { status: 'granted', canAskAgain: true };
  },
  scheduleNotificationAsync: async (aviso: { identifier: string; trigger: unknown }) => {
    mockAvisos.programados.set(aviso.identifier, aviso);
  },
  cancelScheduledNotificationAsync: async (id: string) => {
    mockAvisos.programados.delete(id);
  },
  getAllScheduledNotificationsAsync: async () => [...mockAvisos.programados.values()],
  cancelAllScheduledNotificationsAsync: async () => mockAvisos.programados.clear(),
}));

// La carpeta que elegiría la persona en el selector del sistema.
const mockCarpeta = new Map<string, string>();
jest.mock('expo-file-system', () => {
  class File {
    readonly uri: string;
    constructor(...partes: (string | { uri: string })[]) {
      this.uri = partes.map((parte) => (typeof parte === 'string' ? parte : parte.uri)).join('/');
    }
    get exists() {
      return mockCarpeta.has(this.uri);
    }
    write = (contenido: string) => void mockCarpeta.set(this.uri, contenido);
  }
  class Directory {
    readonly exists = true;
    list = () => [];
    readonly uri: string;
    constructor(uri: string) {
      this.uri = uri;
    }
    static pickDirectoryAsync = async () => new Directory('file:///elegida');
    createFile = (nombre: string) => new File(this.uri, nombre);
  }
  return { Directory, File, Paths: { document: 'file:///documentos' } };
});

const AJUSTES = {
  user_id: mockUsuario.id,
  theme: 'sistema',
  font_scale: 1,
  notifications_enabled: false,
  analytics_enabled: false,
  biometric_lock_enabled: false,
  auto_lock_seconds: 0,
  cloud_backup_enabled: true,
  wifi_only_downloads: false,
  notification_detail: 'discreta',
  quiet_from_minute: 1320,
  quiet_to_minute: 420,
  max_spiritual_per_day: 3,
  max_summaries_per_day: 1,
  max_promotional_per_week: 1,
  promotional_consent: false,
};

function comoFila(sobre: SobreClavePersistido): FilaSobre {
  return {
    key_id: sobre.keyId,
    encrypted_key: JSON.stringify({
      d: sobre.dominio,
      n: sobre.nonceBase64,
      k: sobre.envoltorioBase64,
    }),
    encryption_method: sobre.encryptionMethod,
    key_version: sobre.keyVersion,
  };
}

const SOLICITUD = {
  id: '50110000-0000-4000-8000-000000000001',
  requested_at: new Date().toISOString(),
  scheduled_for: new Date(Date.now() + 30 * 86_400_000).toISOString(),
  status: 'pendiente',
};

const servidor: typeof fetch = async (entrada, opciones) => {
  if (!mockServidor.red) throw new TypeError('Network request failed');
  const ruta = String(entrada).split('/rest/v1/')[1] ?? '';
  const responder = (filas: unknown) =>
    ({ status: 200, text: async () => JSON.stringify(filas) }) as Response;

  if (ruta.startsWith('devices')) {
    // Una cuenta borrada no puede tener dispositivos: falla la clave foránea.
    if (mockServidor.eliminacion === 'ejecutada') {
      return { status: 409, text: async () => '{"code":"23503"}' } as Response;
    }
    return responder([{ id: 'dispositivo-1' }]);
  }
  if (ruta.startsWith('user_settings')) {
    if (opciones?.method === 'POST') {
      Object.assign(mockServidor.ajustes, JSON.parse(String(opciones.body)));
    }
    return responder([{ ...AJUSTES, ...mockServidor.ajustes }]);
  }
  if (ruta.startsWith('account_deletion_requests')) {
    if (opciones?.method === 'POST') mockServidor.eliminacion = 'pedida';
    return responder(mockServidor.eliminacion === 'pedida' ? [SOLICITUD] : []);
  }
  if (ruta.startsWith('rpc/fn_eliminaciones_completadas')) {
    return responder(mockServidor.eliminacion === 'ejecutada' ? [SOLICITUD.id] : []);
  }
  if (ruta.startsWith('user_key_envelopes')) {
    if (opciones?.method !== 'POST') return responder(mockServidor.sobres);
    mockServidor.sobres.push(...(JSON.parse(String(opciones.body)) as FilaSobre[]));
  }
  return responder([]);
};

async function crearCuentaEnElServidor(): Promise<readonly SobreClavePersistido[]> {
  const { sobresClaves } = await inicializarCuenta({
    usuarioId: mockUsuario.id,
    ajustesKdf: { algoritmo: 'argon2id', memoriaKiB: 256, iteraciones: 1, paralelismo: 1 },
  });
  mockServidor.sobres = sobresClaves.map(comoFila);
  return sobresClaves;
}

/** Como si el proceso acabara de empezar: nada en memoria. */
function abrirDesdeCero(): { cerrar: () => void } {
  bloquear();
  useEstadoSesion.setState({
    fase: 'comprobando',
    usuario: null,
    dispositivoId: null,
    fraseRecuperacionPendiente: null,
  });
  const { unmount } = renderizar(<Arranque />);
  return { cerrar: () => unmount() };
}

const inicio = () => screen.findByRole('button', { name: 'Diario espiritual' });

async function escribirEnElDiario(titulo: string): Promise<void> {
  fireEvent.press(await screen.findByRole('button', { name: 'Nueva entrada' }));
  fireEvent.changeText(await screen.findByLabelText('Título'), titulo);
  fireEvent.changeText(screen.getByLabelText(/Qué quieres recordar/), 'Hoy he dado gracias');
  fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
  await screen.findByText(new RegExp(titulo));
}

beforeEach(async () => {
  (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen.clear();
  mockBase = undefined;
  Object.assign(mockServidor, {
    red: true,
    sesion: 'vigente',
    guardada: true,
    sobres: [],
    ajustes: {},
    eliminacion: 'ninguna',
  });
  Object.assign(mockAvisos, { permiso: 'undetermined', preguntas: 0 });
  mockAvisos.programados.clear();
  mockCarpeta.clear();
  jest.spyOn(globalThis, 'fetch').mockImplementation(servidor);
  await guardarAjustesBloqueo(mockUsuario.id, { pedirAlAbrir: false, segundosDeEspera: 0 });
  await crearCuentaEnElServidor();
});

afterEach(() => jest.restoreAllMocks());

it('abre en modo avión, deja leer lo de antes y escribir algo nuevo', async () => {
  const primera = abrirDesdeCero();
  fireEvent.press(await inicio());
  await escribirEnElDiario('Con cobertura');
  primera.cerrar();

  mockServidor.red = false;
  const segunda = abrirDesdeCero();
  fireEvent.press(await inicio());
  expect(await screen.findByText(/Con cobertura/)).toBeTruthy();
  await escribirEnElDiario('En el metro');
  segunda.cerrar();

  // Y otra vez, aún sin red: también lo escrito sin red sigue ahí.
  abrirDesdeCero();
  fireEvent.press(await inicio());
  expect(await screen.findByText(/En el metro/)).toBeTruthy();
  expect(screen.getByText(/Con cobertura/)).toBeTruthy();
});

it('la clave de un módulo nuevo es la misma al volver a abrir', async () => {
  // Una cuenta de antes de que existieran los planes. La clave se creaba en
  // cada arranque y nunca llegaba al servidor: lo escrito se perdía.
  mockServidor.sobres = mockServidor.sobres.filter(
    (fila) => !String(fila.encrypted_key).includes('"planes"'),
  );
  const primera = abrirDesdeCero();
  await inicio();
  const estrenada = claveDeDominio('planes').keyId;
  expect(mockServidor.sobres.map((fila) => fila.key_id)).toContain(estrenada);
  expect(mockServidor.sobres).toHaveLength(DOMINIOS_CIFRADO.length);
  primera.cerrar();

  mockServidor.red = false;
  abrirDesdeCero();
  await inicio();
  expect(claveDeDominio('planes').keyId).toBe(estrenada);
});

it('si cerraron la sesión desde otro sitio, sale en cuanto el servidor lo dice', async () => {
  const primera = abrirDesdeCero();
  await inicio();
  primera.cerrar();

  mockServidor.sesion = 'cerrada';
  abrirDesdeCero();

  expect(await screen.findByText(/Tu sesión ha caducado/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Diario espiritual' })).toBeNull();
});

it('quien cierra sesión sin red no vuelve a entrar al abrir', async () => {
  const primera = abrirDesdeCero();
  await inicio();
  primera.cerrar();

  mockServidor.red = false;
  await guardarAjustesBloqueo(mockUsuario.id, { pedirAlAbrir: true, segundosDeEspera: 0 });
  const segunda = abrirDesdeCero();
  fireEvent.press(await screen.findByRole('button', { name: 'Cerrar sesión' }));
  await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('sinSesion'));
  // La salida sigue por detrás; hay que dejarla terminar.
  await act(async () => new Promise((resolver) => setTimeout(resolver, 50)));
  segunda.cerrar();

  abrirDesdeCero();
  await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('onboarding'));
  expect(screen.queryByRole('button', { name: 'Diario espiritual' })).toBeNull();
});

it('un recordatorio se pone, se cambia sin red y desaparece al salir', async () => {
  const cuando = () => [...mockAvisos.programados.values()].map(({ trigger }) => trigger);
  const cadaDia = (hour: number) => [expect.objectContaining({ type: 'daily', hour, minute: 0 })];
  const guardar = () => fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

  // La cuenta tiene los avisos apagados: se encienden desde el formulario.
  const primera = abrirDesdeCero();
  fireEvent.press(await screen.findByRole('button', { name: 'Hábitos' }));
  fireEvent.press(await screen.findByRole('button', { name: 'Nuevo hábito' }));
  fireEvent.changeText(screen.getByLabelText(/Qué quieres cultivar/), 'Leer');
  fireEvent(screen.getByLabelText('Recordármelo'), 'valueChange', true);
  fireEvent.press(await screen.findByRole('button', { name: 'Encender los avisos' }));
  await screen.findByText(/el teléfono te pedirá permiso/);
  guardar();
  await waitFor(() => expect(cuando()).toEqual(cadaDia(8)));
  expect(mockAvisos.preguntas).toBe(1);
  primera.cerrar();

  mockServidor.red = false;
  abrirDesdeCero();
  fireEvent.press(await screen.findByRole('button', { name: 'Hábitos' }));
  fireEvent.press(await screen.findByRole('button', { name: 'Leer' }));
  expect(cuando()).toEqual(cadaDia(8));
  fireEvent.changeText(await screen.findByLabelText('¿A qué hora?'), '21');
  guardar();
  await waitFor(() => expect(cuando()).toEqual(cadaDia(21)));

  fireEvent.press(await screen.findByRole('button', { name: /^Perfil/ }));
  fireEvent.press(await screen.findByRole('button', { name: 'Cerrar sesión' }));
  await waitFor(() => expect(cuando()).toEqual([]));
});

it('se puede llevar su contenido sin red, del perfil al archivo, y volver', async () => {
  const primera = abrirDesdeCero();
  fireEvent.press(await inicio());
  await escribirEnElDiario('Lo que me llevo');
  primera.cerrar();

  mockServidor.red = false;
  abrirDesdeCero();
  await inicio();
  fireEvent.press(await screen.findByRole('button', { name: /^Perfil/ }));
  fireEvent.press(await screen.findByRole('button', { name: 'Llevarte tu contenido' }));
  fireEvent.press(await screen.findByRole('button', { name: 'Preparar mi copia' }));
  expect(await screen.findByText('Diario: 1')).toBeTruthy();
  expect(screen.getByText(/comprobar si falta algo de otro dispositivo/)).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'Guardar en una carpeta' }));

  expect(await screen.findByText(/está guardada/)).toBeTruthy();
  const [[ruta = '', texto = ''] = []] = [...mockCarpeta];
  expect(ruta).toMatch(/^file:\/\/\/elegida\/qfaith-.+\.json$/);
  expect(texto).toContain('Lo que me llevo');

  fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
  expect(await screen.findByRole('button', { name: 'Cerrar sesión' })).toBeTruthy();

  // La suscripción tampoco tenía salida.
  fireEvent.press(screen.getByRole('button', { name: 'Suscripción' }));
  fireEvent.press(await screen.findByRole('button', { name: 'Volver' }));
  expect(await screen.findByRole('button', { name: 'Cerrar sesión' })).toBeTruthy();
});

describe('una cuenta con la eliminación pedida', () => {
  const claves = (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen;
  const registrosEnElTelefono = () =>
    mockBase?.prepare('select count(*) as n from registros').get()?.['n'];
  const pedirla = async () => {
    fireEvent.press(await inicio());
    await escribirEnElDiario('Lo mío');
    fireEvent.press(screen.getByRole('button', { name: /^Perfil/ }));
    fireEvent.press(await screen.findByRole('button', { name: 'Eliminar la cuenta' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Solicitar la eliminación' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Sí, eliminar mi cuenta' }));
    await screen.findByText('Tu cuenta se eliminará dentro de 30 días.');
  };

  it('el día que se ejecuta, en el teléfono tampoco queda nada, y se dice', async () => {
    const primera = abrirDesdeCero();
    await pedirla();
    primera.cerrar();
    expect(registrosEnElTelefono()).toBe(1);
    expect(claves.has('qfaith.clave_maestra')).toBe(true);

    Object.assign(mockServidor, { eliminacion: 'ejecutada', sesion: 'cerrada' });
    abrirDesdeCero();

    expect(await screen.findByText(/Tu cuenta se ha eliminado/)).toBeTruthy();
    // Entrar con esa cuenta ya no lleva a ningún sitio: se ofrece crear otra.
    expect(screen.getByRole('button', { name: 'Ya tengo cuenta' })).toBeTruthy();
    expect(registrosEnElTelefono()).toBe(0);
    expect(claves.has('qfaith.clave_maestra')).toBe(false);
    expect([...claves.keys()].filter((clave) => /cuenta_local|eliminaciones/.test(clave))).toEqual(
      [],
    );
  });

  it('no la olvida mientras el permiso guardado siga valiendo', async () => {
    // El token dura un rato más que la cuenta. En ese rato el servidor dice que
    // no hay ninguna eliminación pendiente, y es verdad: ya se hizo.
    const primera = abrirDesdeCero();
    await pedirla();
    primera.cerrar();

    mockServidor.eliminacion = 'ejecutada';
    const segunda = abrirDesdeCero();
    await inicio();
    await act(async () => new Promise((resolver) => setTimeout(resolver, 50)));
    segunda.cerrar();

    mockServidor.sesion = 'cerrada';
    abrirDesdeCero();
    expect(await screen.findByText(/Tu cuenta se ha eliminado/)).toBeTruthy();
    expect(registrosEnElTelefono()).toBe(0);
  });

  it('si solo cerraron la sesión desde otro sitio, no se borra nada', async () => {
    const primera = abrirDesdeCero();
    await pedirla();
    primera.cerrar();

    mockServidor.sesion = 'cerrada';
    abrirDesdeCero();

    expect(await screen.findByText(/Tu sesión ha caducado/)).toBeTruthy();
    // La pregunta al servidor va detrás; hay que dejarla terminar.
    await act(async () => new Promise((resolver) => setTimeout(resolver, 50)));
    expect(registrosEnElTelefono()).toBe(1);
    expect(claves.has('qfaith.clave_maestra')).toBe(true);
  });

  it('se entera también si se pidió desde otro dispositivo', async () => {
    mockServidor.eliminacion = 'pedida';
    const primera = abrirDesdeCero();
    fireEvent.press(await inicio());
    await escribirEnElDiario('Lo mío');
    primera.cerrar();
    // La primera vez entra preguntando; es a partir de la segunda cuando abre
    // con lo que tiene y confirma por detrás.
    const segunda = abrirDesdeCero();
    await inicio();
    await waitFor(() => expect([...claves.keys()].join()).toContain('eliminaciones_pedidas'));
    segunda.cerrar();

    Object.assign(mockServidor, { eliminacion: 'ejecutada', sesion: 'cerrada' });
    abrirDesdeCero();

    expect(await screen.findByText(/Tu cuenta se ha eliminado/)).toBeTruthy();
    expect(registrosEnElTelefono()).toBe(0);
  });

  it('quien ya había cerrado sesión tampoco deja nada atrás', async () => {
    const primera = abrirDesdeCero();
    await pedirla();
    fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Cerrar sesión' }));
    await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('sinSesion'));
    await act(async () => new Promise((resolver) => setTimeout(resolver, 50)));
    primera.cerrar();
    expect(registrosEnElTelefono()).toBe(1);

    mockServidor.eliminacion = 'ejecutada';
    abrirDesdeCero();

    await waitFor(() => expect(registrosEnElTelefono()).toBe(0));
    await waitFor(() => expect(claves.has('qfaith.clave_maestra')).toBe(false));
  });
});

it('al cerrar sesión no queda en memoria nada de lo que se había leído', async () => {
  const montado = jest.spyOn(QueryClient.prototype, 'mount');
  abrirDesdeCero();
  const cliente = montado.mock.contexts[0] as QueryClient;
  // El de las pruebas lo olvida todo al instante; el de la aplicación, no.
  cliente.setDefaultOptions({
    ...cliente.getDefaultOptions(),
    queries: { retry: false, gcTime: Infinity },
  });
  const enMemoria = () =>
    JSON.stringify(
      cliente
        .getQueryCache()
        .getAll()
        .map((consulta) => consulta.state.data),
    );
  fireEvent.press(await inicio());
  await escribirEnElDiario('Lo mío');
  expect(enMemoria()).toContain('Lo mío');

  fireEvent.press(screen.getByRole('button', { name: /^Perfil/ }));
  fireEvent.press(await screen.findByRole('button', { name: 'Cerrar sesión' }));
  await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('sinSesion'));

  await waitFor(() => expect(enMemoria()).not.toContain('Lo mío'));
});
