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

import i18n from '@shared/i18n';
import es from '@shared/i18n/locales/es.json';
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
  cerrarConContrasena,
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
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar, usarIdioma } from '@shared/testing/renderizar';

import { Arranque } from '../Arranque';
import {
  abrir,
  abrirPerfil,
  cerrarSesion,
  crear,
  desbloquear,
  enInicio,
  escribir,
  irA,
  pulsar,
} from './laAppEntera';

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
  // La sesión guardada la lleva el SDK, que aquí es de mentira: se suelta al salir.
  soltarClienteSupabase: () => {
    mockServidor.guardada = false;
  },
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
  dismissAllNotificationsAsync: async () => undefined,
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
  if (ruta.startsWith('sync_change_log')) {
    const filas = [...mockServidor.diario, ...(mockServidor.siguePlan ? [INSCRIPCION] : [])];
    return responder([{ revision: Math.max(0, ...filas.map((fila) => fila.sync_revision)) }]);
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

const { biblia, comun, diario, habitos, perfil, planes, recordatorio } = es;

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

async function escribirEnElDiario(titulo: string): Promise<void> {
  await crear('diario');
  await escribir(diario.campoTitulo, titulo);
  await escribir(diario.campoCuerpo, 'Hoy he dado gracias');
  await pulsar(comun.guardar);
  await esperarQueSeVaya(() => screen.queryByLabelText(diario.campoTitulo));
}
async function unHabitoNuevo(titulo: string): Promise<void> {
  await crear('habito');
  await escribir(habitos.campoTitulo, titulo);
}
const conHabitoGuardado = () =>
  esperarQueSeVaya(() => screen.queryByLabelText(habitos.campoTitulo));

const enElPerfil = () => screen.findByRole('button', { name: es.perfil.cuenta.titulo });

/** Lo que va por detrás de la pantalla y nada anuncia. */
const unRato = () => act(async () => new Promise((resolver) => setTimeout(resolver, 50)));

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
  await enInicio();
  await escribirEnElDiario('Con cobertura');
  primera.cerrar();

  mockServidor.red = false;
  const segunda = abrirDesdeCero();
  await abrir('diario');
  expect(await screen.findByText(/Con cobertura/)).toBeTruthy();
  await escribirEnElDiario('En el metro');
  segunda.cerrar();

  // Y otra vez, aún sin red: también lo escrito sin red sigue ahí.
  abrirDesdeCero();
  await abrir('diario');
  expect(await screen.findByText(/En el metro/)).toBeTruthy();
  expect(screen.getByText(/Con cobertura/)).toBeTruthy();
});

it('un plan empezado en otro teléfono se lee en este sin red, sin haberlo abierto antes', async () => {
  mockServidor.siguePlan = true;
  const primera = abrirDesdeCero();
  await enInicio();
  // Inicio también apunta qué traducciones se publican, y eso no es un plan.
  const bajados = () =>
    mockBase?.prepare("select sobre from descargas where tipo <> 'bible_catalog'").all() ?? [];
  await waitFor(() => expect(bajados()).toHaveLength(1));
  expect(JSON.stringify(bajados())).not.toMatch(/Plan de prueba|Texto del día/);
  primera.cerrar();

  mockServidor.red = false;
  abrirDesdeCero();
  await abrir('planes');
  expect(await screen.findByText('Plan de prueba')).toBeTruthy();
  await pulsar(planes.leerElDia.replace('{{dia}}', '2'));
  expect(await screen.findByText('Texto del día 2.')).toBeTruthy();

  await pulsar(planes.propio.plan.marcar);
  expect(await screen.findByText(planes.propio.fin.mensaje)).toBeTruthy();
});

it('una Biblia a medio descargar se termina sola al abrir, y se lee sin red', async () => {
  const guardados = (cuales = '') =>
    mockBase?.prepare(`select * from descargas ${cuales}`).all() ?? [];
  const cambiarDe = biblia.traducciones.cambiar.replace('{{nombre}}', TRADUCCION.name);
  mockServidor.bibliaAMedias = true;
  const primera = abrirDesdeCero();
  await enInicio();
  await irA('biblia');
  await pulsar(cambiarDe);
  await pulsar(`${biblia.descarga.descargar}: ${TRADUCCION.name}`);
  expect(await screen.findByText(/ 1 de 2 libros$/)).toBeTruthy();
  primera.cerrar();

  // Sin entrar en la Biblia: solo con abrir la aplicación.
  mockServidor.bibliaAMedias = false;
  const segunda = abrirDesdeCero();
  await enInicio();
  // Ella, sus dos libros, y cuál se ha elegido. Lo que se vio de la lista va aparte.
  await waitFor(() => expect(guardados("where tipo <> 'bible_catalog'")).toHaveLength(1 + 2 + 1));
  expect(JSON.stringify(guardados())).not.toMatch(/Ejemplo|Traducción|Libro/);
  segunda.cerrar();

  mockServidor.red = false;
  abrirDesdeCero();
  await irA('biblia');
  await pulsar(cambiarDe);
  expect(await screen.findByText(biblia.traducciones.sinConexion)).toBeTruthy();
  await pulsar(comun.volver);
  await pulsar(biblia.nuevoTestamento);
  await pulsar('Libro JHN');
  expect(await screen.findByText(/Ejemplo JHN/)).toBeTruthy();
});

it('en un teléfono pequeño se puede llegar a lo último de Inicio', async () => {
  abrirDesdeCero();
  await enInicio();
  let nodo = screen.getByRole('button', { name: es.biblioteca.titulo }).parent;
  while (nodo !== null && nodo.type !== ScrollView) nodo = nodo.parent;
  expect(nodo).not.toBeNull();
});

it('Inicio enseña los hábitos de hoy, y lo que se marca ahí queda marcado', async () => {
  const primera = abrirDesdeCero();
  await enInicio();
  // Sin ninguno no hay nada que reprochar: se ofrece empezar.
  expect(await screen.findByText(es.inicio.sinHabitos.titulo)).toBeTruthy();

  await unHabitoNuevo('Leer un capítulo');
  await pulsar(comun.guardar);
  await conHabitoGuardado();
  await irA('inicio');

  await pulsar('Leer un capítulo', 'checkbox');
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

it.each(['diario', 'memorial', 'planes', 'iglesia', 'sermones', 'biblioteca'] as const)(
  'de «%s» se vuelve a Inicio con la flecha',
  async (modulo) => {
    // Quien no conozca el gesto del borde también tiene que poder salir.
    abrirDesdeCero();
    await abrir(modulo);

    // Sin ninguna iglesia, la suya habla de encontrarla.
    const titulo = modulo === 'iglesia' ? es.iglesia.sinIglesia.titulo : es[modulo].titulo;
    expect(await screen.findByRole('header', { name: titulo })).toBeTruthy();
    await pulsar(comun.volver);

    await esperarQueSeVaya(() => screen.queryByRole('header', { name: titulo }));
    expect(await enInicio()).toBeTruthy();
  },
);

it('la clave de un módulo nuevo es la misma al volver a abrir', async () => {
  // Una cuenta de antes de que existieran los planes. La clave se creaba en
  // cada arranque y nunca llegaba al servidor: lo escrito se perdía.
  const cuenta = await leerCuentaLocal();
  if (cuenta === null) throw new Error('la cuenta debería estar en el teléfono');
  const sobres = cuenta.sobres.filter(({ dominio }) => dominio !== 'planes');
  await guardarCuentaLocal({ ...cuenta, sobres });
  mockServidor.sobres = sobres.map(comoFila);
  const primera = abrirDesdeCero();
  await enInicio();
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
  await enInicio();
  expect(claveDeDominio('planes').keyId).toBe(estrenada);
});

it('si cerraron la sesión desde otro sitio, sale en cuanto el servidor lo dice', async () => {
  const primera = abrirDesdeCero();
  await enInicio();
  primera.cerrar();

  mockServidor.sesion = 'cerrada';
  abrirDesdeCero();

  expect(await screen.findByText(/Tu sesión ha caducado/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: es.inicio.abrirPerfil })).toBeNull();
});

it('quien cierra sesión sin red no vuelve a entrar al abrir', async () => {
  const primera = abrirDesdeCero();
  await enInicio();
  primera.cerrar();

  mockServidor.red = false;
  await guardarAjustesBloqueo(mockUsuario.id, { pedirAlAbrir: true, segundosDeEspera: 0 });
  const segunda = abrirDesdeCero();
  await pulsar(es.perfil.cerrarSesion);
  await pulsar(es.seguridad.salirSi);
  await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('sinSesion'));
  // La salida sigue por detrás; hay que dejarla terminar.
  await unRato();
  segunda.cerrar();

  abrirDesdeCero();
  await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('onboarding'));
  expect(screen.queryByRole('button', { name: es.inicio.abrirPerfil })).toBeNull();
});

it('si se cerró la aplicación a mitad de salir, al abrirla ya no suena nada', async () => {
  // Dio tiempo a olvidar la cuenta, pero no a retirar los avisos.
  await borrarCuentaLocal();
  mockServidor.guardada = false;
  mockAvisos.programados.set('de antes', { identifier: 'de antes', trigger: null });

  abrirDesdeCero();

  expect(await screen.findByText(es.onboarding.bienvenidaTitulo)).toBeTruthy();
  await waitFor(() => expect(mockAvisos.programados.size).toBe(0));
});

it('un recordatorio se pone, se cambia sin red y desaparece al salir', async () => {
  const cuando = () => [...mockAvisos.programados.values()].map(({ trigger }) => trigger);
  const cadaDia = (hour: number) => [expect.objectContaining({ type: 'daily', hour, minute: 0 })];

  // La cuenta tiene los avisos apagados: se encienden desde el formulario.
  const primera = abrirDesdeCero();
  await unHabitoNuevo('Leer');
  fireEvent(screen.getByLabelText(recordatorio.titulo), 'valueChange', true);
  await pulsar(recordatorio.encender);
  await screen.findByText(/el teléfono te pedirá permiso/);
  await pulsar(comun.guardar);
  await waitFor(() => expect(cuando()).toEqual(cadaDia(8)));
  expect(mockAvisos.preguntas).toBe(1);
  primera.cerrar();

  mockServidor.red = false;
  abrirDesdeCero();
  await pulsar(es.inicio.verTodos);
  await pulsar('Leer');
  await pulsar(habitos.editar);
  expect(cuando()).toEqual(cadaDia(8));
  await escribir(recordatorio.hora, '21');
  await pulsar(comun.guardar);
  await waitFor(() => expect(cuando()).toEqual(cadaDia(21)));
  await irA('inicio');

  await cerrarSesion();
  await waitFor(() => expect(cuando()).toEqual([]));
});

describe('tocar el aviso de un hábito', () => {
  /** Con dos hábitos escritos: el aviso es del segundo de la lista. */
  async function conAviso(): Promise<{ readonly titulo: string; readonly aviso: unknown }> {
    const dentro = abrirDesdeCero();
    await enInicio();
    for (const titulo of ['Leer', 'Orar']) {
      await unHabitoNuevo(titulo);
      fireEvent(screen.getByLabelText(recordatorio.titulo), 'valueChange', true);
      const encender = screen.queryByRole('button', { name: recordatorio.encender });
      if (encender !== null) fireEvent.press(encender);
      // Los de la misma hora son un solo aviso, y ese no es de ninguno.
      if (titulo === 'Orar') await escribir(recordatorio.hora, '21');
      await pulsar(comun.guardar);
      await conHabitoGuardado();
    }
    await pulsar(es.inicio.verTodos);
    await enLaLista();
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
  const enHabitos = () => screen.queryAllByRole('button', { name: habitos.editar });
  /** Se abre el suyo, donde se marca, y no la lista. */
  const enEl = async (titulo: string) => {
    await screen.findByRole('button', { name: habitos.editar });
    expect(screen.getByRole('header', { name: titulo })).toBeTruthy();
  };
  const enLaLista = () => screen.findByRole('header', { name: habitos.titulo });

  it('con la aplicación cerrada: la abre, pide identificarse y lleva a él, también sin red', async () => {
    const { titulo, aviso } = await conAviso();
    mockServidor.red = false;
    await guardarAjustesBloqueo(mockUsuario.id, { pedirAlAbrir: true, segundosDeEspera: 0 });
    mockAvisos.tocado = aviso;
    const primera = abrirDesdeCero();

    // Antes de identificarse no se ve ni que hay hábitos.
    await screen.findByRole('button', { name: /^Abrir/ });
    expect(enHabitos()).toHaveLength(0);
    await desbloquear();
    await enEl(titulo);
    // Se puede volver a la portada, como si se hubiera llegado desde ella.
    await pulsar(comun.volver);
    await enLaLista();
    await pulsar(comun.volver);
    await enInicio();
    primera.cerrar();

    // Y la próxima vez que se abra, por la portada.
    abrirDesdeCero();
    await enInicio();
    expect(enHabitos()).toHaveLength(0);
  });

  it('con la aplicación abierta en otro sitio, sin perder lo que se escribía', async () => {
    const { titulo, aviso } = await conAviso();
    abrirDesdeCero();
    await abrir('diario');
    await crear('diario');
    await escribir(diario.campoTitulo, 'A medias');

    act(() => mockAvisos.oyentes.forEach((oyente) => oyente(aviso)));

    await enEl(titulo);
    await pulsar(comun.volver);
    await enLaLista();
    await pulsar(comun.volver);
    expect(await screen.findByDisplayValue('A medias')).toBeTruthy();

    // Ya se abrió: bloquear y volver no lleva otra vez allí.
    act(() => useEstadoSesion.getState().bloquear());
    await desbloquear();
    await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('lista'));
    expect(enHabitos()).toHaveLength(0);
    expect(screen.getByDisplayValue('A medias')).toBeTruthy();
  });
});

it('se puede llevar su contenido sin red, del perfil al archivo, y volver', async () => {
  const primera = abrirDesdeCero();
  await enInicio();
  await escribirEnElDiario('Lo que me llevo');
  primera.cerrar();

  mockServidor.red = false;
  abrirDesdeCero();
  await enInicio();
  await abrirPerfil();
  await pulsar(es.exportacion.titulo);
  await pulsar(es.exportacion.generar);
  expect(await screen.findByText(es.exportacion.listo)).toBeTruthy();
  expect(screen.getByText('1 entrada')).toBeTruthy();
  expect(screen.getByText(/comprobar si falta algo de otro dispositivo/)).toBeTruthy();
  await pulsar(es.exportacion.guardar);

  expect(await screen.findByText(/está guardada/)).toBeTruthy();
  const [[ruta = '', texto = ''] = []] = [...mockCarpeta];
  expect(ruta).toMatch(/^file:\/\/\/elegida\/agenda-de-lider-.+\.json$/);
  expect(texto).toContain('Lo que me llevo');

  await pulsar(comun.volver);
  expect(await enElPerfil()).toBeTruthy();

  // Todavía no se puede pagar nada, y no se enseña una puerta que no lleva a ningún sitio.
  expect(screen.queryByText(es.suscripcion.titulo)).toBeNull();
});

it('el perfil dice dónde está lo escrito: al día con red, y aquí cuando no la hay', async () => {
  const primera = abrirDesdeCero();
  await enInicio();
  await escribirEnElDiario('Con red');
  primera.cerrar();

  // Al volver a abrir sube lo que quedaba, y se dice.
  const segunda = abrirDesdeCero();
  await enInicio();
  await abrirPerfil();
  expect(await screen.findByText(/^Sincronizado hoy/)).toBeTruthy();
  segunda.cerrar();

  mockServidor.red = false;
  abrirDesdeCero();
  await enInicio();
  await escribirEnElDiario('Sin red');
  await abrirPerfil();
  expect(await screen.findByText(es.sincronizacion.corta.pendiente)).toBeTruthy();
  expect(screen.queryByText(/^Sincronizado hoy/)).toBeNull();
});

it('el nombre y los ajustes se cambian sin red, siguen al volver a abrir y llegan solos', async () => {
  const primera = abrirDesdeCero();
  await enInicio();
  await abrirPerfil();
  await screen.findByText('Ana');
  primera.cerrar();

  mockServidor.red = false;
  const segunda = abrirDesdeCero();
  await enInicio();
  await abrirPerfil();
  await pulsar(perfil.editar);
  await escribir(perfil.campoNombre, 'Ani');
  await pulsar(comun.guardar);
  await pulsar(perfil.configuracion);
  await pulsar(perfil.tema.light, 'radio');
  await pulsar(perfil.bloqueo.titulo);
  await pulsar('5 minutos', 'radio');
  expect(await screen.findByText(perfil.sinEnviar)).toBeTruthy();
  await waitFor(async () =>
    expect((await leerAjustesBloqueo(PERFIL.id)).segundosDeEspera).toBe(300),
  );
  segunda.cerrar();

  // Mientras tanto, en otro dispositivo: algo distinto y algo que choca.
  mockServidor.ajustes = { max_spiritual_per_day: 1, theme: 'dark' };

  // El plazo elegido sin red ya manda: ahora hay que identificarse.
  const tercera = abrirDesdeCero();
  await desbloquear();
  await enInicio();
  await abrirPerfil();
  expect(await screen.findByText('Ani')).toBeTruthy();
  expect(mockServidor.perfil).toEqual({});
  tercera.cerrar();

  // Con red llega aunque no se pase por el perfil.
  mockServidor.red = true;
  abrirDesdeCero();
  await desbloquear();
  await enInicio();
  await waitFor(() => expect(mockServidor.perfil).toEqual({ id: PERFIL.id, display_name: 'Ani' }));
  await waitFor(() => expect(mockServidor.ajustes.auto_lock_seconds).toBe(300));
  // Lo que choca no se pisa: se avisa en Inicio y se elige.
  expect(mockServidor.ajustes).toMatchObject({ max_spiritual_per_day: 1, theme: 'dark' });
  await pulsar(POR_DECIDIR);
  await pulsar(es.porDecidir.cuenta.elegir.replace('{{valor}}', perfil.tema.light));
  expect(await screen.findByText(es.porDecidir.vacio.titulo)).toBeTruthy();
  await waitFor(() => expect(mockServidor.ajustes.theme).toBe('light'));
});

it('el tema y el idioma elegidos se notan, siguen al volver a abrir y se van al salir', async () => {
  const tema = () => useEstadoApariencia.getState().tema;
  const primera = abrirDesdeCero();
  await enInicio();
  await abrirPerfil();
  await pulsar(perfil.configuracion);
  await pulsar(perfil.tema.dark, 'radio');
  await waitFor(() => expect(tema()).toBe('dark'));
  await pulsar(comun.volver);
  await pulsar(perfil.editar);
  await pulsar(`${perfil.idioma.titulo}: ${perfil.idioma.en}`);
  await pulsar(comun.guardar);
  // Toda la aplicación, no solo la pantalla donde se elige.
  await screen.findByRole('button', { name: 'Edit profile' });
  await screen.findByRole('tab', { name: 'Home' });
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
  await screen.findByRole('button', { name: /^Open/ });
  dejarDeMirar();
  expect(alEnsenarla).toBe('dark en');

  // Quien coja el teléfono después no hereda ninguno de los dos.
  await pulsar('Sign out');
  await pulsar('Yes, sign out');
  await screen.findByRole('button', { name: es.autenticacion.iniciarSesion });
  expect(tema()).toBe('system');
  await unRato();
  segunda.cerrar();
});

it('mientras no se sepa si quiere la copia, no sube nada', async () => {
  mockServidor.ajustesCaidos = true;
  abrirDesdeCero();
  await enInicio();
  await escribirEnElDiario('Por si acaso');
  await unRato();

  expect(hablaronDelDiario()).toBe(false);
});

it('solo con wifi, con datos móviles espera y con wifi sube', async () => {
  jest.mocked(getNetworkStateAsync).mockResolvedValue({ type: NetworkStateType.CELLULAR });
  mockServidor.ajustes = { wifi_only_downloads: true };
  const primera = abrirDesdeCero();
  await enInicio();
  await escribirEnElDiario('En el autobús');
  primera.cerrar();
  const segunda = abrirDesdeCero();
  await enInicio();
  await unRato();
  segunda.cerrar();
  expect(hablaronDelDiario()).toBe(false);

  jest.mocked(getNetworkStateAsync).mockResolvedValue({ type: NetworkStateType.WIFI });
  abrirDesdeCero();
  await enInicio();
  await waitFor(() => expect(mockServidor.diario).toHaveLength(1));
});

it('con la copia en la nube apagada no sube nada, y al encenderla sube lo pendiente', async () => {
  mockServidor.ajustes = { cloud_backup_enabled: false };
  const primera = abrirDesdeCero();
  await enInicio();
  await escribirEnElDiario('Solo aquí');
  primera.cerrar();

  // Al volver a abrir es cuando subiría.
  abrirDesdeCero();
  await enInicio();
  await abrirPerfil();
  await pulsar(perfil.configuracion);
  await pulsar(perfil.copia.titulo);
  expect(await screen.findByText(perfil.ajustes.respaldoApagado.titulo)).toBeTruthy();
  await unRato();
  // Tampoco pregunta, ni al principio, cuando aún no conocía los ajustes.
  expect(hablaronDelDiario()).toBe(false);

  fireEvent(
    screen.getByRole('switch', { name: perfil.ajustes.respaldoEnNube }),
    'valueChange',
    true,
  );
  await waitFor(() => expect(mockServidor.diario).toHaveLength(1));
  await esperarQueSeVaya(() => screen.queryByText(perfil.ajustes.respaldoApagado.titulo));
});

/** Arriba, y anotado aquí que lo está: cerrar entre las dos cosas es otro caso. */
const haSubido = () =>
  waitFor(() =>
    expect(mockBase?.prepare('select estado from registros').all()).toEqual([
      { estado: 'sincronizado' },
    ]),
  );

const POR_DECIDIR = es.porDecidir.breve_one.replace('{{count}}', '1');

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
    await enInicio();
    await escribirEnElDiario('Como estaba');
    primera.cerrar();
    const segunda = abrirDesdeCero();
    await haSubido();
    segunda.cerrar();

    mockServidor.red = false;
    const tercera = abrirDesdeCero();
    await abrir('diario');
    await pulsar('Como estaba');
    await escribir(diario.campoTitulo, 'La de aquí');
    await pulsar(comun.guardar);
    await screen.findByText(/La de aquí/);
    cambiarDesdeOtro('La de allí');
    tercera.cerrar();

    mockServidor.red = true;
    const cuarta = abrirDesdeCero();
    expect(await screen.findByRole('button', { name: POR_DECIDIR })).toBeTruthy();
    // Mientras no elija, arriba no se toca nada.
    expect(titulosArriba()).toEqual(['La de allí']);
    // Desde el perfil también se llega.
    const { dosVersiones, vacio } = es.porDecidir;
    await abrirPerfil();
    await pulsar(POR_DECIDIR);
    await screen.findByRole('button', { name: dosVersiones.ver });
    await pulsar(comun.volver);
    await pulsar(comun.volver);
    await enInicio();
    await pulsar(POR_DECIDIR);
    await pulsar(dosVersiones.ver);
    expect(await screen.findByText('La de allí')).toBeTruthy();
    expect(screen.getByText('La de aquí')).toBeTruthy();
    await pulsar(dosVersiones.quedarseLocal);
    await pulsar(dosVersiones.confirmar.si);
    expect(await screen.findByText(vacio.titulo)).toBeTruthy();
    await pulsar(comun.volver);
    await enInicio();
    expect(screen.queryByRole('button', { name: POR_DECIDIR })).toBeNull();
    cuarta.cerrar();

    abrirDesdeCero();
    await enInicio();
    await waitFor(() => expect(titulosArriba()).toEqual(['La de aquí']));
  });

  it('lo borrado se restaura desde el perfil, sin red, y vuelve también arriba', async () => {
    const primera = abrirDesdeCero();
    await enInicio();
    await escribirEnElDiario('Me arrepentí');
    primera.cerrar();
    const segunda = abrirDesdeCero();
    await haSubido();
    await abrir('diario');
    await pulsar('Me arrepentí');
    await pulsar(diario.eliminar);
    await esperarQueSeVaya(() => screen.queryByText(/Me arrepentí/));
    segunda.cerrar();
    const tercera = abrirDesdeCero();
    await enInicio();
    await haSubido();
    expect(mockServidor.diario[0]?.deleted_at).not.toBeNull();
    tercera.cerrar();

    mockServidor.red = false;
    const cuarta = abrirDesdeCero();
    await enInicio();
    await abrirPerfil();
    await pulsar(es.papelera.titulo);
    expect(await screen.findByText('Me arrepentí')).toBeTruthy();
    await pulsar(es.papelera.restaurarCual.replace('{{titulo}}', 'Me arrepentí'));
    expect(await screen.findByText(es.papelera.vacia)).toBeTruthy();
    await pulsar(comun.volver);
    await pulsar(comun.volver);
    await abrir('diario');
    expect(await screen.findByText(/Me arrepentí/)).toBeTruthy();
    cuarta.cerrar();

    mockServidor.red = true;
    abrirDesdeCero();
    await enInicio();
    await waitFor(() => expect(mockServidor.diario[0]?.deleted_at).toBeNull());
    expect(titulosArriba()).toEqual(['Me arrepentí']);
  });
});

describe('una cuenta con la eliminación pedida', () => {
  const claves = (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen;
  const registrosEnElTelefono = () =>
    mockBase?.prepare('select count(*) as n from registros').get()?.['n'];
  const pedirla = async () => {
    await enInicio();
    await escribirEnElDiario('Lo mío');
    await abrirPerfil();
    await pulsar(perfil.cuenta.titulo);
    await pulsar(perfil.eliminar.titulo);
    await pulsar(perfil.eliminar.solicitar);
    await pulsar(perfil.eliminar.confirmar);
    await screen.findByText('Tu cuenta se eliminará en 30 días');
  };

  it('el día que se ejecuta, en el teléfono tampoco queda nada, y se dice', async () => {
    const primera = abrirDesdeCero();
    await pedirla();
    primera.cerrar();
    expect(registrosEnElTelefono()).toBe(1);
    expect(claves.has(`qfaith.clave_maestra.${mockUsuario.id}`)).toBe(true);
    expect([...claves.keys()].join()).toMatch(/\.perfil\..*\.ajustes\.|\.ajustes\..*\.perfil\./);

    Object.assign(mockServidor, { eliminacion: 'ejecutada', sesion: 'cerrada' });
    abrirDesdeCero();

    expect(await screen.findByText(/Tu cuenta se ha eliminado/)).toBeTruthy();
    // Entrar con esa cuenta ya no lleva a ningún sitio: se ofrece crear otra.
    expect(screen.getByRole('button', { name: es.autenticacion.crearCuenta })).toBeTruthy();
    expect(registrosEnElTelefono()).toBe(0);
    expect(claves.has(`qfaith.clave_maestra.${mockUsuario.id}`)).toBe(false);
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
    await enInicio();
    await unRato();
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
    await unRato();
    expect(registrosEnElTelefono()).toBe(1);
    expect(claves.has(`qfaith.clave_maestra.${mockUsuario.id}`)).toBe(true);
  });

  it('se entera también si se pidió desde otro dispositivo', async () => {
    mockServidor.eliminacion = 'pedida';
    const primera = abrirDesdeCero();
    await enInicio();
    await escribirEnElDiario('Lo mío');
    primera.cerrar();
    // La primera vez entra preguntando; es a partir de la segunda cuando abre
    // con lo que tiene y confirma por detrás.
    const segunda = abrirDesdeCero();
    await enInicio();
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
    await pulsar(comun.volver);
    await pulsar(perfil.cerrarSesion);
    await screen.findByText(perfil.cuenta.cerrarPregunta);
    await pulsar(perfil.cerrarSesion);
    await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('sinSesion'));
    await unRato();
    primera.cerrar();
    expect(registrosEnElTelefono()).toBe(1);

    mockServidor.eliminacion = 'ejecutada';
    abrirDesdeCero();

    await waitFor(() => expect(registrosEnElTelefono()).toBe(0));
    await waitFor(() => expect(claves.has(`qfaith.clave_maestra.${mockUsuario.id}`)).toBe(false));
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
  await enInicio();
  await escribirEnElDiario('Lo mío');
  expect(enMemoria()).toContain('Lo mío');

  await cerrarSesion();
  await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('sinSesion'));

  await waitFor(() => expect(enMemoria()).not.toContain('Lo mío'));
});

it('al cerrar sesión se dice lo que falta por subir, y sube antes de salir', async () => {
  abrirDesdeCero();
  await enInicio();
  await escribirEnElDiario('Lo mío');
  expect(mockServidor.diario).toHaveLength(0);

  await abrirPerfil();
  await pulsar(perfil.cuenta.titulo);
  await pulsar(perfil.cerrarSesion);
  expect(await screen.findByText(perfil.cuenta.cerrarSinSubir)).toBeTruthy();
  await pulsar(perfil.cerrarSesion);

  await waitFor(() => expect(mockServidor.guardada).toBe(false));
  expect(mockServidor.diario).toHaveLength(1);
});

describe('no dejar la clave en un teléfono prestado', () => {
  const laClave = () =>
    (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen.has(
      `qfaith.clave_maestra.${mockUsuario.id}`,
    );
  async function cerrarSinDejarla(): Promise<void> {
    await abrirPerfil();
    await pulsar(perfil.cuenta.titulo);
    await pulsar(perfil.cerrarSesion);
    const quitar = await screen.findByRole('switch', { name: perfil.cuenta.quitarLaClave });
    fireEvent(quitar, 'valueChange', true);
    await pulsar(perfil.cerrarSesion);
  }

  it('sube lo que falta, y después ya no hay con qué abrir lo que hay en él', async () => {
    abrirDesdeCero();
    await enInicio();
    await escribirEnElDiario('Lo mío');
    expect(laClave()).toBe(true);

    await cerrarSinDejarla();

    await waitFor(() => expect(mockServidor.guardada).toBe(false));
    expect(mockServidor.diario).toHaveLength(1);
    expect(laClave()).toBe(false);
  });

  it('si aún hace falta para terminar un cambio de contraseña, se dice y no se cierra', async () => {
    // Se cambió, y se fue la cobertura antes de subir el sobre.
    mockServidor.red = false;
    abrirDesdeCero();
    await enInicio();
    const cuenta = await leerCuentaLocal();
    if (cuenta === null) throw new Error('no hay cuenta');
    const conLaNueva = cerrarConContrasena(llaveDePrueba());
    await guardarCuentaLocal({
      ...cuenta,
      sobrePorSubir: { ...conLaNueva, enLugarDe: 'otro', siSeCambio: false },
    });

    await cerrarSinDejarla();

    expect(await screen.findByText(es.errores.cuenta.claveNecesaria)).toBeTruthy();
    expect(laClave()).toBe(true);
    expect(useEstadoSesion.getState().fase).toBe('lista');
  });
});

describe('entrar con la contraseña', () => {
  const NUEVA = 'puente cometa naranja';

  /** Escribe algo con la aplicación de siempre, que sube al volver a abrirla. */
  async function escribirDeAntes(): Promise<void> {
    const primera = abrirDesdeCero();
    await enInicio();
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
    await escribir('Correo electrónico', mockUsuario.email);
  }

  async function cambiarla(): Promise<void> {
    await pulsar('Olvidé mi contraseña');
    await pulsar('Enviar código');
    await screen.findByLabelText('Código del correo');
    await escribir('Código del correo', '24681357');
    await escribir('Contraseña nueva', NUEVA);
    await pulsar('Cambiar contraseña');
  }

  it('en un teléfono nuevo basta con ella para leer lo de antes', async () => {
    await escribirDeAntes();
    estrenarTelefono();
    await irAEntrar();
    await escribir('Contraseña', CONTRASENA);
    await pulsar('Iniciar sesión');

    await abrir('diario');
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
    await escribir('Código del correo', '11111111');
    await escribir('Contraseña nueva', NUEVA);
    await pulsar('Cambiar contraseña');
    expect(await screen.findByText(/Ese código no coincide/)).toBeTruthy();
    await escribir('Código del correo', '24681357');
    mockServidor.rechazaLaProxima = true;
    await pulsar('Cambiar contraseña');
    expect(await screen.findByText(/más larga o menos común/)).toBeTruthy();
    await pulsar('Cambiar contraseña');

    await abrir('diario');
    expect(await screen.findByText(/De antes/)).toBeTruthy();
  });

  it('en un teléfono nuevo hace falta también la anterior', async () => {
    await escribirDeAntes();
    estrenarTelefono();
    await irAEntrar();
    await cambiarla();

    await screen.findByLabelText('Contraseña anterior');
    await escribir('Contraseña anterior', 'no era esta');
    await pulsar('Abrir mi contenido');
    expect(await screen.findByText(/Con esa contraseña no se abre/)).toBeTruthy();
    await escribir('Contraseña anterior', CONTRASENA);
    await pulsar('Abrir mi contenido');

    await abrir('diario');
    expect(await screen.findByText(/De antes/)).toBeTruthy();
  });

  it('y si tampoco se recuerda, la cuenta se puede seguir usando', async () => {
    await escribirDeAntes();
    estrenarTelefono();
    await irAEntrar();
    await cambiarla();
    await pulsar('Empezar de nuevo');
    await pulsar('Sí, empezar de nuevo');

    await enInicio();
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
    await escribir('Contraseña', CONTRASENA);
    await pulsar('Iniciar sesión');

    await enInicio();
    await escribirEnElDiario('La primera');
    expect(mockServidor.sobres.length).toBeGreaterThan(0);
    expect(mockServidor.recuperacion).not.toBeNull();
  });
});
