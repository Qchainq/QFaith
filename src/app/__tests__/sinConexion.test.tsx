// Abrir la aplicación sin cobertura, de punta a punta.
//
// Aquí solo es falso lo que está al otro lado del cable: el servidor y el SDK
// que le habla, que contestan lo que contestan de verdad cuando no hay red. El
// resto es lo que lleva la aplicación, incluida una base local que sobrevive a
// cerrarla, porque sin eso no se estaría probando un arranque.
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import { QueryClient } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { getNetworkStateAsync, NetworkStateType } from 'expo-network';
import * as AlmacenSeguro from 'expo-secure-store';
import { ScrollView } from 'react-native';

import { Icono } from '@shared/components/Icono';
import i18n from '@shared/i18n';
import {
  borrarCuentaLocal,
  guardarCuentaLocal,
  leerCuentaLocal,
} from '@shared/services/auth/cuentaLocal';
import { derivarDeContrasena } from '@shared/services/crypto/contrasena';
import { cifrar, descifrar } from '@shared/services/crypto/servicioCriptografia';
import { DOMINIOS_CIFRADO } from '@shared/services/crypto/tipos';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  type SobreClavePersistido,
} from '@shared/services/keys/servicioClaves';
import {
  guardarAjustesBloqueo,
  leerAjustesBloqueo,
} from '@shared/services/seguridad/ajustesBloqueo';
import { subirSobreRecuperacion } from '@shared/services/supabase/repositorioClaves';
import { crearClienteRest } from '@shared/services/supabase/rest';
import { useEstadoApariencia } from '@shared/state/estadoApariencia';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { renderizar, usarIdioma } from '@shared/testing/renderizar';

import { Arranque } from '../Arranque';

// Con los parámetros de verdad cada contraseña cuesta segundos.
jest.mock('@shared/services/crypto/contrasena', () => {
  const real = jest.requireActual('@shared/services/crypto/contrasena');
  const { KDF_RAPIDO } = jest.requireActual('@shared/testing/llave');
  return {
    ...real,
    derivarDeContrasena: (datos: object) =>
      real.derivarDeContrasena({ ...datos, ajustesKdf: KDF_RAPIDO }),
    derivarParaSobre: (datos: object) =>
      real.derivarParaSobre({ ...datos, ajustesKdf: KDF_RAPIDO }),
  };
});

const mockUsuario = { id: '11111111-1111-4111-8111-111111111111', email: 'ana@ejemplo.invalid' };
type FilaSobre = Readonly<Record<string, unknown>>;
type FilaDiario = Record<string, unknown> & {
  id: string;
  version: number;
  sync_revision: number;
  deleted_at: string | null;
};

const mockServidor: {
  red: boolean;
  sesion: 'vigente' | 'cerrada';
  guardada: boolean;
  sobres: FilaSobre[];
  /** Lo que se haya cambiado de los ajustes de partida. */
  ajustes: Record<string, unknown>;
  /** Lo demás contesta y los ajustes no. */
  ajustesCaidos: boolean;
  perfil: Record<string, unknown>;
  eliminacion: 'ninguna' | 'pedida' | 'ejecutada';
  diario: FilaDiario[];
  /** Empezó un plan de lectura en otro teléfono. */
  siguePlan: boolean;
  /** La red se va cuando ya ha llegado un libro. */
  bibliaAMedias: boolean;
  /** Con lo que se entra. Nunca es la contraseña que escribe la persona. */
  secreto: string;
  recuperacion: Record<string, unknown> | null;
  /** La próxima contraseña nueva no la acepta, por común. */
  rechazaLaProxima: boolean;
  /** El que está en el correo de la persona, sin usar. */
  codigo: string | null;
} = {
  red: true,
  sesion: 'vigente',
  guardada: true,
  sobres: [],
  ajustes: {},
  ajustesCaidos: false,
  perfil: {},
  eliminacion: 'ninguna',
  diario: [],
  siguePlan: false,
  bibliaAMedias: false,
  secreto: '',
  recuperacion: null,
  rechazaLaProxima: false,
  codigo: null,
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
      signInWithPassword: async ({ password }: { password: string }) => {
        if (password !== mockServidor.secreto) {
          return { data: { user: null }, error: { code: 'invalid_credentials', status: 400 } };
        }
        Object.assign(mockServidor, { guardada: true, sesion: 'vigente' });
        return { data: { user: mockUsuario, session: {} }, error: null };
      },
    },
  }),
  clienteDeUnSoloUso: () => ({
    auth: {
      resetPasswordForEmail: async () => {
        mockServidor.codigo = '24681357';
        return { error: null };
      },
      verifyOtp: async ({ token }: { token: string }) => {
        if (token !== mockServidor.codigo) {
          return { data: { session: null }, error: { code: 'otp_expired', status: 403 } };
        }
        mockServidor.codigo = null;
        return { data: { session: {} }, error: null };
      },
      updateUser: async ({ password }: { password: string }) => {
        if (mockServidor.rechazaLaProxima) {
          mockServidor.rechazaLaProxima = false;
          return { error: { code: 'weak_password', status: 422 } };
        }
        mockServidor.secreto = password;
        return { error: null };
      },
      signOut: async () => ({ error: null }),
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
  /** El que se tocó con la aplicación cerrada. */
  tocado: null as unknown,
  oyentes: new Set<(tocado: unknown) => void>(),
};
jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 5 },
  SchedulableTriggerInputTypes: { DAILY: 'daily', WEEKLY: 'weekly', MONTHLY: 'monthly' },
  setNotificationHandler: () => undefined,
  getLastNotificationResponse: () => mockAvisos.tocado,
  clearLastNotificationResponse: () => {
    mockAvisos.tocado = null;
  },
  addNotificationResponseReceivedListener: (oyente: (tocado: unknown) => void) => {
    mockAvisos.oyentes.add(oyente);
    return { remove: () => mockAvisos.oyentes.delete(oyente) };
  },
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
    list = () => [];
    readonly uri: string;
    constructor(...partes: (string | { uri: string })[]) {
      this.uri = new File(...partes).uri;
    }
    get exists() {
      return !this.uri.startsWith('file:///elegida/');
    }
    static pickDirectoryAsync = async () => new Directory('file:///elegida');
    createFile = (nombre: string) => new File(this.uri, nombre);
  }
  return { Directory, File, Paths: { document: 'file:///documentos', cache: 'file:///cache' } };
});

const PERFIL = {
  id: mockUsuario.id,
  display_name: 'Ana',
  language_code: 'es',
  timezone: 'Europe/Madrid',
  country_code: 'ES',
  birth_year: 1990,
  onboarding_completed: true,
};

const AJUSTES = {
  user_id: mockUsuario.id,
  theme: 'system',
  notifications_enabled: false,
  analytics_enabled: false,
  biometric_lock_enabled: false,
  auto_lock_seconds: 0,
  cloud_backup_enabled: true,
  wifi_only_downloads: false,
  notification_detail: 'generico',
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

const PLAN = {
  id: '90110000-0000-4000-8000-000000000001',
  creator_type: 'qfaith',
  title: 'Plan de prueba',
  description: null,
  language_code: 'es',
  duration_days: 2,
  is_premium: false,
};
const DIAS_DEL_PLAN = [1, 2].map((numero) => ({
  id: `dia-${numero}`,
  plan_id: PLAN.id,
  day_number: numero,
  title: null,
  content: `Texto del día ${numero}.`,
  bible_references: [],
  reflection_questions: null,
}));
const INSCRIPCION = {
  id: '90110000-0000-4000-8000-000000000002',
  user_id: mockUsuario.id,
  plan_id: PLAN.id,
  current_day: 2,
  status: 'active',
  started_at: '2026-08-01',
  completed_at: null,
  created_at: '2026-08-01T10:00:00.000Z',
  updated_at: '2026-08-02T10:00:00.000Z',
  deleted_at: null,
  version: 2,
  sync_revision: 1,
  last_modified_device_id: 'dispositivo-2',
};

const TRADUCCION = {
  id: '80110000-0000-4000-8000-000000000001',
  code: 'prueba',
  name: 'Traducción de prueba',
  language_code: 'es',
  offline_available: true,
};
const LIBROS_DE_PRUEBA = ['RUT', 'JHN'].map((codigo, orden) => ({
  book_code: codigo,
  book_name: `Libro ${codigo}`,
  testament: 'nuevo',
  book_order: orden,
  chapter_count: 1,
}));

/** Lo que hacen los disparadores al guardar: versión, revisión y fecha. */
function guardarEnElServidor(
  previa: FilaDiario | undefined,
  datos: Record<string, unknown>,
): FilaDiario {
  const fila = {
    // Postgres devuelve siempre la columna, aunque esté vacía.
    deleted_at: null,
    ...previa,
    ...datos,
    version: (previa?.version ?? 0) + 1,
    sync_revision: 1 + Math.max(0, ...mockServidor.diario.map((otra) => otra.sync_revision)),
  } as FilaDiario;
  mockServidor.diario = [...mockServidor.diario.filter(({ id }) => id !== fila.id), fila];
  return fila;
}

function tablaDelDiario(ruta: string, metodo: string, cuerpo: Record<string, unknown>) {
  const filtro = new URLSearchParams(ruta.split('?')[1]);
  const valor = (campo: string) => filtro.get(campo)?.split('.')[1];
  if (metodo === 'POST') return [guardarEnElServidor(undefined, cuerpo)];
  if (metodo === 'PATCH') {
    const previa = mockServidor.diario.find(
      ({ id, version }) => id === valor('id') && String(version) === valor('version'),
    );
    return previa === undefined ? [] : [guardarEnElServidor(previa, cuerpo)];
  }
  const desde = Number(valor('sync_revision') ?? 0);
  return mockServidor.diario.filter(
    ({ id, sync_revision: revision }) => (valor('id') ?? id) === id && revision > desde,
  );
}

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
    if (mockServidor.ajustesCaidos) return { status: 503, text: async () => '{}' } as Response;
    if (opciones?.method === 'POST') {
      Object.assign(mockServidor.ajustes, JSON.parse(String(opciones.body)));
    }
    return responder([{ ...AJUSTES, ...mockServidor.ajustes }]);
  }
  if (ruta.startsWith('profiles')) {
    if (opciones?.method === 'POST') {
      Object.assign(mockServidor.perfil, JSON.parse(String(opciones.body)));
    }
    return responder([{ ...PERFIL, ...mockServidor.perfil }]);
  }
  if (ruta.startsWith('account_deletion_requests')) {
    if (opciones?.method === 'POST') mockServidor.eliminacion = 'pedida';
    return responder(mockServidor.eliminacion === 'pedida' ? [SOLICITUD] : []);
  }
  if (ruta.startsWith('rpc/fn_eliminaciones_completadas')) {
    return responder(mockServidor.eliminacion === 'ejecutada' ? [SOLICITUD.id] : []);
  }
  if (ruta.startsWith('journal_entries')) {
    const cuerpo = opciones?.body === undefined ? {} : JSON.parse(String(opciones.body));
    if (opciones?.method === 'POST' && mockServidor.diario.some(({ id }) => id === cuerpo.id)) {
      return { status: 409, text: async () => '{"code":"23505"}' } as Response;
    }
    return responder(tablaDelDiario(ruta, opciones?.method ?? 'GET', cuerpo));
  }
  if (mockServidor.siguePlan && ruta.startsWith('user_reading_plans')) {
    return responder(ruta.includes('sync_revision=gt.0') ? [INSCRIPCION] : []);
  }
  if (ruta.startsWith('bible_translations')) return responder([TRADUCCION]);
  if (ruta.startsWith('bible_books')) return responder(LIBROS_DE_PRUEBA);
  if (ruta.startsWith('bible_verses')) {
    const libro = /book_code=eq\.(\w+)/.exec(ruta)?.[1] ?? '';
    // Con uno basta para que el otro quede a medias.
    if (libro === 'JHN' && mockServidor.bibliaAMedias) throw new TypeError('Network failed');
    return responder([
      { book_code: libro, chapter_number: 1, verse_number: 1, verse_text: `Ejemplo ${libro}.` },
    ]);
  }
  if (ruta.startsWith('reading_plan_days')) return responder(DIAS_DEL_PLAN);
  if (ruta.startsWith('reading_plans')) return responder([PLAN]);
  if (ruta.startsWith('user_key_envelopes')) {
    if (opciones?.method !== 'POST') return responder(mockServidor.sobres);
    mockServidor.sobres.push(...(JSON.parse(String(opciones.body)) as FilaSobre[]));
  }
  if (ruta.startsWith('recovery_configurations')) {
    if (opciones?.method === 'POST') mockServidor.recuperacion = JSON.parse(String(opciones.body));
    return responder(mockServidor.recuperacion === null ? [] : [mockServidor.recuperacion]);
  }
  return responder([]);
};

const CONTRASENA = 'lámpara violín montaña';

async function crearCuentaEnElServidor(): Promise<readonly SobreClavePersistido[]> {
  const { secretoDeAcceso, llaveDeSobre } = await derivarDeContrasena({
    correo: mockUsuario.email,
    contrasena: CONTRASENA,
  });
  const { sobresClaves, sobreRecuperacion } = await inicializarCuenta({
    usuarioId: mockUsuario.id,
    llave: llaveDeSobre,
  });
  mockServidor.secreto = secretoDeAcceso;
  await subirSobreRecuperacion({
    rest: crearClienteRest({ proveerToken: async () => 't', url: 'https://x', claveAnonima: 'k' }),
    usuarioId: mockUsuario.id,
    sobreRecuperacion,
    sustituye: false,
  });
  mockServidor.sobres = sobresClaves.map(comoFila);
  // Lo mismo que queda en el teléfono después de entrar.
  await guardarCuentaLocal({
    usuario: { id: mockUsuario.id, correo: mockUsuario.email },
    dispositivoId: 'dispositivo-1',
    sobres: sobresClaves,
    sobrePorSubir: null,
    correoPorCambiar: null,
  });
  return sobresClaves;
}

/** Como si el proceso acabara de empezar: nada en memoria. */
function abrirDesdeCero(): { cerrar: () => void } {
  bloquear();
  useEstadoSesion.setState({
    fase: 'comprobando',
    usuario: null,
    dispositivoId: null,
  });
  const { unmount } = renderizar(<Arranque />);
  return { cerrar: () => unmount() };
}

/** Si se ha enviado o pedido algo del diario al servidor. */
const hablaronDelDiario = () =>
  jest.mocked(fetch).mock.calls.some(([ruta]) => String(ruta).includes('journal_entries'));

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
    ajustesCaidos: false,
    perfil: {},
    eliminacion: 'ninguna',
    diario: [],
    siguePlan: false,
    bibliaAMedias: false,
    secreto: '',
    recuperacion: null,
    rechazaLaProxima: false,
    codigo: null,
  });
  Object.assign(mockAvisos, { permiso: 'undetermined', preguntas: 0 });
  mockAvisos.programados.clear();
  mockAvisos.tocado = null;
  mockCarpeta.clear();
  jest.spyOn(globalThis, 'fetch').mockImplementation(servidor);
  await guardarAjustesBloqueo(mockUsuario.id, { pedirAlAbrir: false, segundosDeEspera: 0 });
  await crearCuentaEnElServidor();
});

afterEach(async () => {
  jest.restoreAllMocks();
  useEstadoApariencia.setState({ tema: 'system' });
  await usarIdioma('es');
});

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

it('un plan empezado en otro teléfono se lee en este sin red, sin haberlo abierto antes', async () => {
  mockServidor.siguePlan = true;
  const primera = abrirDesdeCero();
  await inicio();
  const bajados = () => mockBase?.prepare('select sobre from descargas').all() ?? [];
  await waitFor(() => expect(bajados()).toHaveLength(1));
  expect(JSON.stringify(bajados())).not.toMatch(/Plan de prueba|Texto del día/);
  primera.cerrar();

  mockServidor.red = false;
  abrirDesdeCero();
  fireEvent.press(await screen.findByRole('button', { name: 'Planes de lectura' }));
  expect(await screen.findByText('Plan de prueba')).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'Continuar' }));
  expect(await screen.findByText('Texto del día 2.')).toBeTruthy();

  fireEvent.press(screen.getByRole('button', { name: 'Marcar como leído' }));
  fireEvent.press(await screen.findByRole('button', { name: 'Volver' }));
  expect(await screen.findByText(/^Lo terminaste/)).toBeTruthy();
});

it('una Biblia a medio descargar se termina sola al abrir, y se lee sin red', async () => {
  const guardados = () => mockBase?.prepare('select * from descargas').all() ?? [];
  const pestana = () => screen.findByRole('button', { name: /^Biblia/ });
  mockServidor.bibliaAMedias = true;
  const primera = abrirDesdeCero();
  await inicio();
  fireEvent.press(await pestana());
  fireEvent.press(await screen.findByRole('button', { name: TRADUCCION.name }));
  fireEvent.press(await screen.findByRole('button', { name: 'Descargar para leer sin conexión' }));
  expect(await screen.findByText('1 de 2 libros')).toBeTruthy();
  primera.cerrar();

  // Sin entrar en la Biblia: solo con abrir la aplicación.
  mockServidor.bibliaAMedias = false;
  const segunda = abrirDesdeCero();
  await inicio();
  await waitFor(() => expect(guardados()).toHaveLength(1 + 2));
  expect(JSON.stringify(guardados())).not.toMatch(/Ejemplo|Traducción|Libro/);
  segunda.cerrar();

  mockServidor.red = false;
  abrirDesdeCero();
  fireEvent.press(await pestana());
  fireEvent.press(await screen.findByRole('button', { name: TRADUCCION.name }));
  expect(await screen.findByText('Descargada')).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'Libro JHN' }));
  expect(await screen.findByText(/Ejemplo JHN/)).toBeTruthy();
});

it('cada pestaña lleva su icono e Inicio se puede desplazar', async () => {
  abrirDesdeCero();
  const ultimo = await screen.findByRole('button', { name: 'Planes de lectura' });

  const iconos = screen.UNSAFE_getAllByType(Icono).map((icono) => icono.props.nombre);
  expect(iconos).toEqual(expect.arrayContaining(['inicio', 'biblia', 'oracion', 'ia', 'perfil']));
  // En un teléfono pequeño no caben los ocho: tiene que poderse llegar al último.
  let nodo = ultimo.parent;
  while (nodo !== null && nodo.type !== ScrollView) nodo = nodo.parent;
  expect(nodo).not.toBeNull();
});

it('Inicio enseña los hábitos de hoy, y lo que se marca ahí queda marcado', async () => {
  const primera = abrirDesdeCero();
  await inicio();
  // Sin ninguno, ni se menciona: no hay nada que reprochar.
  expect(screen.queryByText('Tus hábitos de hoy')).toBeNull();

  fireEvent.press(screen.getByRole('button', { name: 'Hábitos' }));
  fireEvent.press(await screen.findByRole('button', { name: 'Nuevo hábito' }));
  fireEvent.changeText(await screen.findByLabelText(/Qué quieres cultivar/), 'Leer un capítulo');
  fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
  await screen.findByRole('button', { name: 'Marcar hoy' });
  fireEvent.press(screen.getByRole('button', { name: 'Volver' }));

  fireEvent.press(await screen.findByRole('checkbox', { name: 'Leer un capítulo' }));
  await waitFor(() =>
    expect(
      screen.getByRole('checkbox', { name: 'Leer un capítulo' }).props.accessibilityState,
    ).toEqual({ checked: true }),
  );
  primera.cerrar();

  abrirDesdeCero();
  expect(
    (await screen.findByRole('checkbox', { name: 'Leer un capítulo' })).props.accessibilityState,
  ).toEqual({ checked: true });
});

it.each([
  'Diario espiritual',
  'Hábitos',
  'Memorial',
  'Biblioteca de vida',
  'Planes de lectura',
  'Sermones',
  'Iglesia',
])('de %s se vuelve a Inicio con la flecha', async (modulo) => {
  // Hasta ahora no había ninguna a la vista: en un iPhone, quien no conociera
  // el gesto del borde se quedaba dentro.
  abrirDesdeCero();
  fireEvent.press(await screen.findByRole('button', { name: modulo }));

  expect(await screen.findByRole('header', { name: modulo })).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'Volver' }));

  expect(await screen.findByRole('header', { name: /^Buen/ })).toBeTruthy();
});

it('la clave de un módulo nuevo es la misma al volver a abrir', async () => {
  // Una cuenta de antes de que existieran los planes. La clave se creaba en
  // cada arranque y nunca llegaba al servidor: lo escrito se perdía.
  const cuenta = await leerCuentaLocal();
  if (cuenta === null) throw new Error('la cuenta debería estar en el teléfono');
  const sobres = cuenta.sobres.filter(({ dominio }) => dominio !== 'planes');
  await guardarCuentaLocal({ ...cuenta, sobres });
  mockServidor.sobres = sobres.map(comoFila);
  const primera = abrirDesdeCero();
  await inicio();
  // Se estrena por detrás, con la aplicación ya en pantalla.
  const estrenada = await waitFor(() => claveDeDominio('planes').keyId);
  expect(mockServidor.sobres.map((fila) => fila.key_id)).toContain(estrenada);
  expect(mockServidor.sobres).toHaveLength(DOMINIOS_CIFRADO.length);
  await waitFor(async () =>
    expect((await leerCuentaLocal())?.sobres).toHaveLength(DOMINIOS_CIFRADO.length),
  );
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
  fireEvent.changeText(await screen.findByLabelText(/Qué quieres cultivar/), 'Leer');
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
  fireEvent.press(await screen.findByRole('button', { name: 'Editar hábito' }));
  expect(cuando()).toEqual(cadaDia(8));
  fireEvent.changeText(await screen.findByLabelText('¿A qué hora?'), '21');
  guardar();
  await waitFor(() => expect(cuando()).toEqual(cadaDia(21)));

  fireEvent.press(await screen.findByRole('button', { name: /^Perfil/ }));
  fireEvent.press(await screen.findByRole('button', { name: 'Cerrar sesión' }));
  await waitFor(() => expect(cuando()).toEqual([]));
});

describe('tocar el aviso de un hábito', () => {
  /** Con dos hábitos escritos: el aviso es del segundo de la lista. */
  async function conAviso(): Promise<{ readonly titulo: string; readonly aviso: unknown }> {
    const dentro = abrirDesdeCero();
    fireEvent.press(await screen.findByRole('button', { name: 'Hábitos' }));
    for (const titulo of ['Leer', 'Orar']) {
      fireEvent.press(await screen.findByRole('button', { name: 'Nuevo hábito' }));
      fireEvent.changeText(await screen.findByLabelText(/Qué quieres cultivar/), titulo);
      fireEvent(screen.getByLabelText('Recordármelo'), 'valueChange', true);
      const encender = screen.queryByRole('button', { name: 'Encender los avisos' });
      if (encender !== null) fireEvent.press(encender);
      fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
      await screen.findByRole('button', { name: titulo });
    }
    const titulo = titulos()[1] ?? '';
    await waitFor(() => expect(mockAvisos.programados.size).toBe(2));
    // El identificador no dice de cuál es: se mira en qué orden se crearon.
    const programado = [...mockAvisos.programados.values()][titulo === 'Leer' ? 0 : 1];
    dentro.cerrar();
    return { titulo, aviso: { notification: { request: programado } } };
  }
  const titulos = () =>
    screen
      .getAllByRole('button', { name: /^(Leer|Orar)$/ })
      .map(({ props }) => (props as { accessibilityLabel: string }).accessibilityLabel);
  const enHabitos = () => screen.queryAllByRole('button', { name: 'Nuevo hábito' });

  it('con la aplicación cerrada: la abre, pide identificarse y lleva a él, también sin red', async () => {
    const { titulo, aviso } = await conAviso();
    mockServidor.red = false;
    await guardarAjustesBloqueo(mockUsuario.id, { pedirAlAbrir: true, segundosDeEspera: 0 });
    mockAvisos.tocado = aviso;
    const primera = abrirDesdeCero();

    // Antes de identificarse no se ve ni que hay hábitos.
    const desbloquear = await screen.findByRole('button', { name: 'Desbloquear' });
    expect(enHabitos()).toHaveLength(0);
    fireEvent.press(desbloquear);
    await screen.findByRole('button', { name: 'Nuevo hábito' });
    await waitFor(() => expect(titulos()[0]).toBe(titulo));
    // Se puede volver a la portada, como si se hubiera llegado desde ella.
    fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    await inicio();
    primera.cerrar();

    // Y la próxima vez que se abra, por la portada.
    abrirDesdeCero();
    await inicio();
    expect(enHabitos()).toHaveLength(0);
  });

  it('con la aplicación abierta en otro sitio, sin perder lo que se escribía', async () => {
    const { titulo, aviso } = await conAviso();
    abrirDesdeCero();
    fireEvent.press(await inicio());
    fireEvent.press(await screen.findByRole('button', { name: 'Nueva entrada' }));
    fireEvent.changeText(await screen.findByLabelText('Título'), 'A medias');
    fireEvent.press(screen.getByRole('button', { name: /^Perfil/ }));

    act(() => mockAvisos.oyentes.forEach((oyente) => oyente(aviso)));

    await screen.findByRole('button', { name: 'Nuevo hábito' });
    await waitFor(() => expect(titulos()[0]).toBe(titulo));
    fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(await screen.findByDisplayValue('A medias')).toBeTruthy();

    // Ya se abrió: bloquear y volver no lleva otra vez allí.
    act(() => useEstadoSesion.getState().bloquear());
    fireEvent.press(await screen.findByRole('button', { name: 'Desbloquear' }));
    await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('lista'));
    expect(enHabitos()).toHaveLength(0);
    expect(screen.getByDisplayValue('A medias')).toBeTruthy();
  });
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
  expect(await screen.findByLabelText('Diario: 1')).toBeTruthy();
  expect(screen.getByText(/comprobar si falta algo de otro dispositivo/)).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'Guardar en una carpeta' }));

  expect(await screen.findByText(/está guardada/)).toBeTruthy();
  const [[ruta = '', texto = ''] = []] = [...mockCarpeta];
  expect(ruta).toMatch(/^file:\/\/\/elegida\/agenda-de-lider-.+\.json$/);
  expect(texto).toContain('Lo que me llevo');

  fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
  expect(await screen.findByRole('button', { name: 'Cerrar sesión' })).toBeTruthy();

  // La suscripción tampoco tenía salida.
  fireEvent.press(screen.getByRole('button', { name: 'Suscripción' }));
  // Mientras carga, el botón es otro: pulsarlo justo al cambiar no llega a nadie.
  await screen.findByRole('button', { name: 'Reintentar' });
  fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
  expect(await screen.findByRole('button', { name: 'Cerrar sesión' })).toBeTruthy();
});

it('el perfil dice dónde está lo escrito: al día con red, y aquí cuando no la hay', async () => {
  const primera = abrirDesdeCero();
  fireEvent.press(await inicio());
  await escribirEnElDiario('Con red');
  await screen.findByText('Con red');
  primera.cerrar();

  // Al volver a abrir sube lo que quedaba, y se dice.
  const segunda = abrirDesdeCero();
  await inicio();
  fireEvent.press(await screen.findByRole('button', { name: /^Perfil/ }));
  expect(await screen.findByText(/^Sincronizado el /)).toBeTruthy();
  segunda.cerrar();

  mockServidor.red = false;
  abrirDesdeCero();
  fireEvent.press(await inicio());
  await escribirEnElDiario('Sin red');
  await screen.findByText('Sin red');
  fireEvent.press(screen.getByRole('button', { name: /^Perfil/ }));
  expect(await screen.findByText(/^Guardado en este teléfono/)).toBeTruthy();
  expect(screen.queryByText(/^Sincronizado el /)).toBeNull();
});

it('el nombre y los ajustes se cambian sin red, siguen al volver a abrir y llegan solos', async () => {
  const pulsar = async (name: string | RegExp) =>
    fireEvent.press(await screen.findByRole('button', { name }));
  const primera = abrirDesdeCero();
  await inicio();
  await pulsar(/^Perfil/);
  await screen.findByText('Ana');
  primera.cerrar();

  mockServidor.red = false;
  const segunda = abrirDesdeCero();
  await inicio();
  await pulsar(/^Perfil/);
  await pulsar('Editar perfil');
  fireEvent.changeText(await screen.findByLabelText('¿Cómo quieres que te llamemos?'), 'Ani');
  await pulsar('Guardar');
  await pulsar('Configuración');
  await pulsar('Tema: Claro');
  await pulsar('5 minutos');
  expect(await screen.findByText(/Guardado en este teléfono/)).toBeTruthy();
  await waitFor(async () =>
    expect((await leerAjustesBloqueo(PERFIL.id)).segundosDeEspera).toBe(300),
  );
  segunda.cerrar();

  // Mientras tanto, en otro dispositivo: algo distinto y algo que choca.
  mockServidor.ajustes = { max_spiritual_per_day: 1, theme: 'dark' };

  // El plazo elegido sin red ya manda: ahora hay que identificarse.
  const tercera = abrirDesdeCero();
  await pulsar('Desbloquear');
  await inicio();
  await pulsar(/^Perfil/);
  expect(await screen.findByText('Ani')).toBeTruthy();
  expect(mockServidor.perfil).toEqual({});
  tercera.cerrar();

  // Con red llega aunque no se pase por el perfil.
  mockServidor.red = true;
  abrirDesdeCero();
  await pulsar('Desbloquear');
  await inicio();
  await waitFor(() => expect(mockServidor.perfil).toEqual({ id: PERFIL.id, display_name: 'Ani' }));
  await waitFor(() => expect(mockServidor.ajustes.auto_lock_seconds).toBe(300));
  // Lo que choca no se pisa: se avisa en Inicio y se elige.
  expect(mockServidor.ajustes).toMatchObject({ max_spiritual_per_day: 1, theme: 'dark' });
  await screen.findByText(/Hay 1 cambio que espera a que elijas/);
  await pulsar('Revisar');
  await pulsar('Dejar «Claro»');
  expect(await screen.findByText('No hay nada por decidir.')).toBeTruthy();
  await waitFor(() => expect(mockServidor.ajustes.theme).toBe('light'));
});

it('el tema y el idioma elegidos se notan, siguen al volver a abrir y se van al salir', async () => {
  const pulsar = async (name: string | RegExp) =>
    fireEvent.press(await screen.findByRole('button', { name }));
  const tema = () => useEstadoApariencia.getState().tema;
  const primera = abrirDesdeCero();
  await inicio();
  await pulsar(/^Perfil/);
  await pulsar('Configuración');
  await pulsar('Tema: Oscuro');
  await waitFor(() => expect(tema()).toBe('dark'));
  await pulsar('Volver');
  await pulsar('Editar perfil');
  await pulsar('Idioma: English');
  await pulsar('Guardar');
  // Toda la aplicación, no solo la pantalla donde se elige.
  await screen.findByRole('button', { name: 'Edit profile' });
  await screen.findByRole('button', { name: /^Home/ });
  primera.cerrar();

  // Al abrir ya está puesto en la pantalla de bloqueo, y sin red.
  mockServidor.red = false;
  await guardarAjustesBloqueo(mockUsuario.id, { pedirAlAbrir: true, segundosDeEspera: 0 });
  useEstadoApariencia.setState({ tema: 'system' });
  await usarIdioma('es');
  // Antes de enseñar nada, no un instante después: sería un fogonazo.
  let alEnsenarla = '';
  const dejarDeMirar = useEstadoSesion.subscribe(({ fase }) => {
    if (fase === 'bloqueada') alEnsenarla = `${tema()} ${i18n.language}`;
  });
  const segunda = abrirDesdeCero();
  await screen.findByRole('button', { name: 'Unlock' });
  dejarDeMirar();
  expect(alEnsenarla).toBe('dark en');

  // Quien coja el teléfono después no hereda ninguno de los dos.
  await pulsar('Sign out');
  await screen.findByRole('button', { name: 'Ya tengo cuenta' });
  expect(tema()).toBe('system');
  await act(async () => new Promise((resolver) => setTimeout(resolver, 50)));
  segunda.cerrar();
});

it('mientras no se sepa si quiere la copia, no sube nada', async () => {
  mockServidor.ajustesCaidos = true;
  abrirDesdeCero();
  fireEvent.press(await inicio());
  await escribirEnElDiario('Por si acaso');
  await act(async () => new Promise((resolver) => setTimeout(resolver, 50)));

  expect(hablaronDelDiario()).toBe(false);
});

it('solo con wifi, con datos móviles espera y con wifi sube', async () => {
  jest.mocked(getNetworkStateAsync).mockResolvedValue({ type: NetworkStateType.CELLULAR });
  mockServidor.ajustes = { wifi_only_downloads: true };
  const primera = abrirDesdeCero();
  fireEvent.press(await inicio());
  await escribirEnElDiario('En el autobús');
  primera.cerrar();
  const segunda = abrirDesdeCero();
  await inicio();
  await act(async () => new Promise((resolver) => setTimeout(resolver, 50)));
  segunda.cerrar();
  expect(hablaronDelDiario()).toBe(false);

  jest.mocked(getNetworkStateAsync).mockResolvedValue({ type: NetworkStateType.WIFI });
  abrirDesdeCero();
  await inicio();
  await waitFor(() => expect(mockServidor.diario).toHaveLength(1));
});

it('con la copia en la nube apagada no sube nada, y al encenderla sube lo pendiente', async () => {
  mockServidor.ajustes = { cloud_backup_enabled: false };
  const primera = abrirDesdeCero();
  fireEvent.press(await inicio());
  await escribirEnElDiario('Solo aquí');
  primera.cerrar();

  // Al volver a abrir es cuando subiría.
  abrirDesdeCero();
  await inicio();
  fireEvent.press(screen.getByRole('button', { name: /^Perfil/ }));
  fireEvent.press(await screen.findByRole('button', { name: 'Configuración' }));
  expect(await screen.findByText(/se queda solo en el teléfono donde lo escribas/)).toBeTruthy();
  await act(async () => new Promise((resolver) => setTimeout(resolver, 50)));
  // Tampoco pregunta, ni al principio, cuando aún no conocía los ajustes.
  expect(hablaronDelDiario()).toBe(false);

  fireEvent(
    screen.getByRole('switch', { name: 'Copia de seguridad cifrada' }),
    'valueChange',
    true,
  );
  await waitFor(() => expect(mockServidor.diario).toHaveLength(1));
  await esperarQueSeVaya(() => screen.queryByText(/se queda solo en el teléfono/));
});

/** Arriba, y anotado aquí que lo está: cerrar entre las dos cosas es otro caso. */
const haSubido = () =>
  waitFor(() =>
    expect(mockBase?.prepare('select estado from registros').all()).toEqual([
      { estado: 'sincronizado' },
    ]),
  );

describe('con otro dispositivo', () => {
  const vinculo = (entidadId: string) => ({
    usuarioId: mockUsuario.id,
    tipoEntidad: 'journal_entries',
    entidadId,
  });

  /** Los títulos que hay en el servidor, que solo se pueden leer con las claves. */
  const titulosArriba = () =>
    mockServidor.diario.map((fila) => {
      const contenido = descifrar({
        clave: claveDeDominio('diario'),
        vinculo: vinculo(fila.id),
        sobre: {
          encryptedPayload: String(fila.encrypted_payload),
          nonce: String(fila.nonce),
          keyId: String(fila.key_id),
          encryptionVersion: Number(fila.encryption_version),
          contentHash: fila.content_hash as string | null,
        } as Parameters<typeof descifrar>[0]['sobre'],
      });
      return (JSON.parse(contenido) as { titulo: string }).titulo;
    });

  /** Lo que haría otro teléfono de la misma persona: cambiarla y subirla. */
  function cambiarDesdeOtro(titulo: string): void {
    const [fila] = mockServidor.diario;
    if (fila === undefined) throw new Error('no hay nada que cambiar');
    const sobre = cifrar({
      contenido: JSON.stringify({ titulo, cuerpo: 'Desde otro sitio', etiquetas: [] }),
      clave: claveDeDominio('diario'),
      claveHash: clavesDerivadas().claveHash,
      vinculo: vinculo(fila.id),
    });
    guardarEnElServidor(fila, {
      encrypted_payload: sobre.encryptedPayload,
      nonce: sobre.nonce,
      key_id: sobre.keyId,
      encryption_version: sobre.encryptionVersion,
      content_hash: sobre.contentHash,
      last_modified_device_id: 'dispositivo-2',
    });
  }

  it('lo que cambió en los dos se avisa en Inicio, se elige y sube lo elegido', async () => {
    const primera = abrirDesdeCero();
    fireEvent.press(await inicio());
    await escribirEnElDiario('Como estaba');
    primera.cerrar();
    const segunda = abrirDesdeCero();
    await haSubido();
    segunda.cerrar();

    mockServidor.red = false;
    const tercera = abrirDesdeCero();
    fireEvent.press(await inicio());
    fireEvent.press(await screen.findByText(/Como estaba/));
    fireEvent.changeText(await screen.findByLabelText('Título'), 'La de aquí');
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await screen.findByText(/La de aquí/);
    cambiarDesdeOtro('La de allí');
    tercera.cerrar();

    mockServidor.red = true;
    const cuarta = abrirDesdeCero();
    expect(await screen.findByText(/Hay 1 cambio que espera a que elijas/)).toBeTruthy();
    // Mientras no elija, arriba no se toca nada.
    expect(titulosArriba()).toEqual(['La de allí']);
    // Desde el perfil también se llega.
    fireEvent.press(screen.getByRole('button', { name: /^Perfil/ }));
    fireEvent.press((await screen.findAllByRole('button', { name: 'Revisar' })).at(-1)!);
    await screen.findByRole('button', { name: 'Ver las dos versiones' });
    fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    fireEvent.press(await screen.findByRole('button', { name: /^Inicio/ }));
    fireEvent.press(await screen.findByRole('button', { name: 'Revisar' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Ver las dos versiones' }));
    expect(await screen.findByText('La de allí')).toBeTruthy();
    expect(screen.getByText('La de aquí')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Quedarme con la de este dispositivo' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Sí, quedarme con esta' }));
    expect(await screen.findByText('No hay nada por decidir.')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    await inicio();
    expect(screen.queryByText(/espera a que elijas/)).toBeNull();
    cuarta.cerrar();

    abrirDesdeCero();
    await inicio();
    await waitFor(() => expect(titulosArriba()).toEqual(['La de aquí']));
  });

  it('lo borrado se restaura desde el perfil, sin red, y vuelve también arriba', async () => {
    const primera = abrirDesdeCero();
    fireEvent.press(await inicio());
    await escribirEnElDiario('Me arrepentí');
    primera.cerrar();
    const segunda = abrirDesdeCero();
    await haSubido();
    fireEvent.press(await inicio());
    fireEvent.press(await screen.findByText(/Me arrepentí/));
    fireEvent.press(await screen.findByRole('button', { name: 'Eliminar' }));
    await esperarQueSeVaya(() => screen.queryByText(/Me arrepentí/));
    segunda.cerrar();
    const tercera = abrirDesdeCero();
    await inicio();
    await haSubido();
    expect(mockServidor.diario[0]?.deleted_at).not.toBeNull();
    tercera.cerrar();

    mockServidor.red = false;
    const cuarta = abrirDesdeCero();
    await inicio();
    fireEvent.press(await screen.findByRole('button', { name: /^Perfil/ }));
    fireEvent.press(await screen.findByRole('button', { name: 'Papelera' }));
    expect(await screen.findByText('Me arrepentí')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Restaurar' }));
    expect(await screen.findByText('No hay nada en la papelera.')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    fireEvent.press(await screen.findByRole('button', { name: /^Inicio/ }));
    fireEvent.press(await inicio());
    expect(await screen.findByText(/Me arrepentí/)).toBeTruthy();
    cuarta.cerrar();

    mockServidor.red = true;
    abrirDesdeCero();
    await inicio();
    await waitFor(() => expect(mockServidor.diario[0]?.deleted_at).toBeNull());
    expect(titulosArriba()).toEqual(['Me arrepentí']);
  });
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
    expect([...claves.keys()].join()).toMatch(/\.perfil\..*\.ajustes\.|\.ajustes\..*\.perfil\./);

    Object.assign(mockServidor, { eliminacion: 'ejecutada', sesion: 'cerrada' });
    abrirDesdeCero();

    expect(await screen.findByText(/Tu cuenta se ha eliminado/)).toBeTruthy();
    // Entrar con esa cuenta ya no lleva a ningún sitio: se ofrece crear otra.
    expect(screen.getByRole('button', { name: 'Ya tengo cuenta' })).toBeTruthy();
    expect(registrosEnElTelefono()).toBe(0);
    expect(claves.has('qfaith.clave_maestra')).toBe(false);
    expect(
      [...claves.keys()].filter((clave) =>
        /cuenta_local|eliminaciones|\.perfil\.|\.ajustes\./.test(clave),
      ),
    ).toEqual([]);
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

describe('entrar con la contraseña', () => {
  const NUEVA = 'puente cometa naranja';
  const pulsar = async (name: string) =>
    fireEvent.press(await screen.findByRole('button', { name }));
  const escribir = (etiqueta: string, texto: string) =>
    fireEvent.changeText(screen.getByLabelText(etiqueta), texto);

  /** Escribe algo con la aplicación de siempre, que sube al volver a abrirla. */
  async function escribirDeAntes(): Promise<void> {
    const primera = abrirDesdeCero();
    fireEvent.press(await inicio());
    await escribirEnElDiario('De antes');
    primera.cerrar();
    const segunda = abrirDesdeCero();
    await haSubido();
    segunda.cerrar();
  }

  function estrenarTelefono(): void {
    (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen.clear();
    mockBase = undefined;
  }

  async function irAEntrar(): Promise<void> {
    mockServidor.guardada = false;
    await borrarCuentaLocal();
    abrirDesdeCero();
    await pulsar('Saltar');
    await pulsar('Ya tengo cuenta');
    escribir('Correo electrónico', mockUsuario.email);
  }

  async function cambiarla(): Promise<void> {
    await pulsar('Olvidé mi contraseña');
    await pulsar('Enviar código');
    await screen.findByLabelText('Código del correo');
    escribir('Código del correo', '24681357');
    escribir('Contraseña nueva', NUEVA);
    await pulsar('Cambiar contraseña');
  }

  it('en un teléfono nuevo basta con ella para leer lo de antes', async () => {
    await escribirDeAntes();
    estrenarTelefono();
    await irAEntrar();
    escribir('Contraseña', CONTRASENA);
    await pulsar('Iniciar sesión');

    fireEvent.press(await inicio());
    expect(await screen.findByText(/De antes/)).toBeTruthy();
  });

  it('si se olvida, se cambia con un código y el diario de antes sigue ahí', async () => {
    await escribirDeAntes();
    await irAEntrar();
    await pulsar('Olvidé mi contraseña');
    await pulsar('Enviar código');
    await screen.findByLabelText('Código del correo');

    // Mal copiado, luego un rechazo del servidor y luego bien: con el mismo
    // código, que ya está gastado.
    escribir('Código del correo', '11111111');
    escribir('Contraseña nueva', NUEVA);
    await pulsar('Cambiar contraseña');
    expect(await screen.findByText(/Ese código no coincide/)).toBeTruthy();
    escribir('Código del correo', '24681357');
    mockServidor.rechazaLaProxima = true;
    await pulsar('Cambiar contraseña');
    expect(await screen.findByText(/más larga o menos común/)).toBeTruthy();
    await pulsar('Cambiar contraseña');

    fireEvent.press(await inicio());
    expect(await screen.findByText(/De antes/)).toBeTruthy();
  });

  it('en un teléfono nuevo hace falta también la anterior', async () => {
    await escribirDeAntes();
    estrenarTelefono();
    await irAEntrar();
    await cambiarla();

    await screen.findByLabelText('Contraseña anterior');
    escribir('Contraseña anterior', 'no era esta');
    await pulsar('Abrir mi contenido');
    expect(await screen.findByText(/Con esa contraseña no se abre/)).toBeTruthy();
    escribir('Contraseña anterior', CONTRASENA);
    await pulsar('Abrir mi contenido');

    fireEvent.press(await inicio());
    expect(await screen.findByText(/De antes/)).toBeTruthy();
  });

  it('y si tampoco se recuerda, la cuenta se puede seguir usando', async () => {
    await escribirDeAntes();
    estrenarTelefono();
    await irAEntrar();
    await cambiarla();
    await pulsar('Empezar de nuevo');
    await pulsar('Sí, empezar de nuevo');

    fireEvent.press(await inicio());
    await escribirEnElDiario('Página nueva');
    expect(screen.queryByText(/De antes/)).toBeNull();
    // Lo de antes no se ha borrado: sigue en el servidor, cerrado.
    expect(mockServidor.diario).toHaveLength(1);
    expect(mockServidor.diario[0]?.deleted_at).toBeNull();
  });

  it('una cuenta que se quedó sin claves las estrena al entrar', async () => {
    // Quien confirma el correo en el navegador vuelve a una cuenta vacía.
    Object.assign(mockServidor, { sobres: [], recuperacion: null });
    estrenarTelefono();
    await irAEntrar();
    escribir('Contraseña', CONTRASENA);
    await pulsar('Iniciar sesión');

    fireEvent.press(await inicio());
    await escribirEnElDiario('La primera');
    expect(mockServidor.sobres.length).toBeGreaterThan(0);
    expect(mockServidor.recuperacion).not.toBeNull();
  });
});
