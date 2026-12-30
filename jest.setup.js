// Dobles de prueba de los módulos nativos. El almacén seguro se simula en
// memoria para poder ejercitar la gestión de claves sin dispositivo.

jest.mock('expo-secure-store', () => {
  const almacen = new Map();
  return {
    __almacen: almacen,
    setItemAsync: jest.fn(async (clave, valor) => {
      almacen.set(clave, valor);
    }),
    getItemAsync: jest.fn(async (clave) => (almacen.has(clave) ? almacen.get(clave) : null)),
    deleteItemAsync: jest.fn(async (clave) => {
      almacen.delete(clave);
    }),
    isAvailableAsync: jest.fn(async () => true),
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  };
});

jest.mock('expo-local-authentication', () => ({
  hasHardwareAsync: jest.fn(async () => true),
  isEnrolledAsync: jest.fn(async () => true),
  supportedAuthenticationTypesAsync: jest.fn(async () => [1, 2]),
  AuthenticationType: { FINGERPRINT: 1, FACIAL_RECOGNITION: 2, IRIS: 3 },
  authenticateAsync: jest.fn(async () => ({ success: true })),
  // Los mismos valores que el módulo real.
  SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 },
  getEnrolledLevelAsync: jest.fn(async () => 3),
}));

// `expo-sqlite` necesita el módulo nativo. En pruebas se apoya en el SQLite
// que trae Node, que es el mismo motor: así montar el proveedor de
// sincronización ejercita el SQL de verdad en lugar de devolver respuestas
// preparadas.
jest.mock('expo-sqlite', () => {
  return {
    // `node:sqlite` se carga solo si una prueba abre de verdad una base. Al
    // hacerlo en la fábrica del doble, cualquier archivo que importara la
    // cadena de la sincronización lo cargaba sin usarlo.
    openDatabaseAsync: async () => {
      const { DatabaseSync } = require('node:sqlite');
      const base = new DatabaseSync(':memory:');
      return {
        execAsync: async (sql) => {
          // `journal_mode = WAL` no aplica a una base en memoria.
          base.exec(sql.replace(/pragma journal_mode = WAL;?/i, ''));
        },
        runAsync: async (sql, parametros = []) => base.prepare(sql).run(...parametros),
        getAllAsync: async (sql, parametros = []) => base.prepare(sql).all(...parametros),
        getFirstAsync: async (sql, parametros = []) => base.prepare(sql).get(...parametros) ?? null,
        closeAsync: async () => base.close(),
      };
    },
  };
});

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'es', languageTag: 'es-ES' }],
  getCalendars: () => [{ timeZone: 'Europe/Madrid' }],
}));

// Con wifi, que es como si no estuviera. Las pruebas que lo miran lo cambian.
jest.mock('expo-network', () => ({
  NetworkStateType: { WIFI: 'WIFI', ETHERNET: 'ETHERNET', CELLULAR: 'CELLULAR', NONE: 'NONE' },
  getNetworkStateAsync: jest.fn(async () => ({ type: 'WIFI' })),
  addNetworkStateListener: jest.fn(() => ({ remove: () => undefined })),
}));

// El micrófono y el altavoz. Lo que haría el teléfono lo hace la prueba, con `telefono`:
// cuánto se lleva grabado, una llamada que la corta, un audio que termina. Graba y lee del
// disco como el de verdad, para poder mirar qué queda en él.
jest.mock('expo-audio', () => {
  const enDisco = (uri) => new (require('expo-file-system').File)(uri);
  const telefono = {
    permiso: true,
    /** Lo que se oye por el micrófono. */
    voz: 'mi voz sin cifrar',
    /** Está hablando por teléfono: no deja ni grabar ni reproducir. */
    enLlamada: false,
    modo: null,
    activo: false,
    grabadora: null,
    reproductor: null,
  };

  class ConOyentes {
    oyentes = new Set();
    addListener(_evento, oyente) {
      this.oyentes.add(oyente);
      return { remove: () => this.oyentes.delete(oyente) };
    }
    emitir(estado) {
      for (const oyente of [...this.oyentes]) oyente(estado);
    }
    release = jest.fn();
  }

  class AudioRecorder extends ConOyentes {
    isRecording = false;
    durationMillis = 0;
    maximo = Infinity;
    uri = null;
    constructor(opciones) {
      super();
      this.opciones = opciones;
      telefono.grabadora = this;
    }
    async prepareToRecordAsync() {
      if (telefono.enLlamada) throw new Error('ocupado');
      const { Directory, Paths } = require('expo-file-system');
      new Directory(Paths.cache, 'ExpoAudio').create();
      this.uri = `${new Directory(Paths.cache, 'ExpoAudio').uri}recording-1.m4a`;
      enDisco(this.uri).create();
    }
    record({ forDuration }) {
      this.maximo = forDuration;
      this.isRecording = true;
      enDisco(this.uri).write(new TextEncoder().encode(telefono.voz));
    }
    getStatus() {
      return { isRecording: this.isRecording, durationMillis: this.durationMillis };
    }
    async stop() {
      this.isRecording = false;
      this.durationMillis = 0;
    }
    /** Pasa el tiempo. Al llegar al máximo se para sola, y vuelve a cero. */
    lleva(segundos) {
      this.durationMillis = segundos * 1000;
      if (segundos >= this.maximo) void this.stop();
    }
  }

  class AudioPlayer extends ConOyentes {
    currentTime = 0;
    duration = 65;
    playing = false;
    constructor({ uri }) {
      super();
      this.uri = uri;
      this.suena = new TextDecoder().decode(enDisco(uri).bytesSync()) !== 'formato raro';
      telefono.reproductor = this;
    }
    get currentStatus() {
      return {
        currentTime: this.currentTime,
        duration: this.duration,
        playing: this.playing,
        didJustFinish: false,
        isLoaded: this.suena,
        error: this.suena ? null : 'no se puede',
      };
    }
    play() {
      if (telefono.enLlamada) throw new Error('ocupado');
      this.playing = true;
      this.emitir(this.currentStatus);
    }
    pause() {
      this.playing = false;
      this.emitir(this.currentStatus);
    }
    async seekTo(segundos) {
      this.currentTime = segundos;
    }
    remove = jest.fn();
    /** Pasa el tiempo. */
    vaPor(segundos) {
      this.currentTime = segundos;
      this.emitir(this.currentStatus);
    }
    termina() {
      this.playing = false;
      this.emitir({ ...this.currentStatus, didJustFinish: true });
    }
  }

  return {
    telefono,
    AudioModule: { AudioRecorder, AudioPlayer },
    AudioQuality: { MEDIUM: 64 },
    IOSOutputFormat: { MPEG4AAC: 'aac ' },
    createAudioPlayer: jest.fn((fuente) => new AudioPlayer(fuente)),
    requestRecordingPermissionsAsync: jest.fn(async () => ({ granted: telefono.permiso })),
    setAudioModeAsync: jest.fn(async (modo) => {
      telefono.modo = modo;
    }),
    setIsAudioActiveAsync: jest.fn(async (activo) => {
      telefono.activo = activo;
    }),
  };
});

// La pantalla de aquí no se apaga nunca.
jest.mock('expo-keep-awake', () => ({
  activateKeepAwakeAsync: jest.fn(async () => undefined),
  deactivateKeepAwake: jest.fn(async () => undefined),
}));

// `expo-crypto` delega en la fuente de aleatoriedad de Node durante las
// pruebas. En el dispositivo usa la del sistema operativo.
jest.mock('expo-crypto', () => {
  const nodeCrypto = require('node:crypto');
  return {
    getRandomBytes: (longitud) => new Uint8Array(nodeCrypto.randomBytes(longitud)),
    getRandomBytesAsync: async (longitud) => new Uint8Array(nodeCrypto.randomBytes(longitud)),
    randomUUID: () => nodeCrypto.randomUUID(),
  };
});

// Quien lo abre lo cierra sin hacer nada. Las pruebas que entran por ahí lo cambian.
jest.mock('expo-web-browser', () => ({
  openAuthSessionAsync: jest.fn(async () => ({ type: 'cancel' })),
}));

// El botón lo pinta el sistema. Aquí es uno cualquiera, con lo que se le pide que ponga.
jest.mock('expo-apple-authentication', () => {
  const { createElement } = require('react');
  const { Pressable } = require('react-native');
  return {
    signInAsync: jest.fn(async () => {
      throw Object.assign(new Error('La persona lo ha dejado'), { code: 'ERR_REQUEST_CANCELED' });
    }),
    AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
    AppleAuthenticationButtonType: { SIGN_IN: 0, CONTINUE: 1, SIGN_UP: 2 },
    AppleAuthenticationButtonStyle: { WHITE: 0, WHITE_OUTLINE: 1, BLACK: 2 },
    AppleAuthenticationButton: (props) =>
      createElement(Pressable, { accessibilityRole: 'button', ...props }),
  };
});

beforeEach(() => {
  jest.clearAllMocks();
});
