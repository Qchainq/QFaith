// El teléfono de mentira de `jest.setup.js`, visto desde una prueba: lo que graba, lo que
// suena y en qué estado se queda el audio.
interface Grabadora {
  readonly opciones: Readonly<Record<string, unknown>>;
  readonly uri: string;
  readonly maximo: number;
  isRecording: boolean;
  readonly release: jest.Mock;
  stop: () => Promise<unknown>;
  lleva: (segundos: number) => void;
  emitir: (estado: Readonly<Record<string, unknown>>) => void;
}

interface Reproductor {
  readonly uri: string;
  readonly playing: boolean;
  readonly currentTime: number;
  duration: number;
  readonly remove: jest.Mock;
  readonly release: jest.Mock;
  vaPor: (segundos: number) => void;
  termina: () => void;
}

interface Telefono {
  permiso: boolean;
  voz: string;
  enLlamada: boolean;
  modo: Readonly<Record<string, unknown>> | null;
  activo: boolean;
  grabadora: Grabadora | null;
  reproductor: Reproductor | null;
}

export const { telefono } = jest.requireMock<{ readonly telefono: Telefono }>('expo-audio');

const VOZ = 'mi voz sin cifrar';

export function reiniciarTelefono(): void {
  Object.assign(telefono, {
    permiso: true,
    voz: VOZ,
    enLlamada: false,
    modo: null,
    activo: false,
    grabadora: null,
    reproductor: null,
  });
}

export function laGrabadora(): Grabadora {
  if (telefono.grabadora === null) throw new Error('no se ha grabado nada');
  return telefono.grabadora;
}

export function elReproductor(): Reproductor {
  if (telefono.reproductor === null) throw new Error('no ha sonado nada');
  return telefono.reproductor;
}
