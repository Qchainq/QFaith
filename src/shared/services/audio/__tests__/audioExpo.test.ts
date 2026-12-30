// Grabar y escuchar con el teléfono de mentira de `jest.setup.js`.
//
// Lo que se mira aquí es lo que no se ve en la pantalla: qué se le pide al teléfono, cómo
// se le deja el audio, y que en su disco no quede nada sin cifrar pase lo que pase.
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

import { disco, dondePone, vaciarDisco } from '@shared/testing/discoEnMemoria';
import {
  elReproductor,
  laGrabadora,
  reiniciarTelefono,
  telefono,
} from '@shared/testing/telefonoConAudio';

import { audioExpo } from '../audioExpo';
import type { Avance } from '../puertoAudio';

jest.mock('expo-file-system', () => jest.requireActual('@shared/testing/discoEnMemoria'));

const VOZ = 'mi voz sin cifrar';
const contenido = new TextEncoder().encode(VOZ);
const SIN_SOLTAR = { activo: true };
const COMO_ESTABA = {
  activo: false,
  modo: expect.objectContaining({ allowsRecording: false, playsInSilentMode: false }),
};

beforeEach(() => {
  vaciarDisco();
  reiniciarTelefono();
});

describe('grabar', () => {
  it('en mono, a calidad de voz y con un máximo', async () => {
    const grabacion = await audioExpo.grabar(60);

    expect(laGrabadora().opciones).toMatchObject({
      extension: '.m4a',
      numberOfChannels: 1,
      bitRate: 32_000,
      outputFormat: 'aac ',
    });
    expect(laGrabadora().maximo).toBe(60);
    expect(telefono).toMatchObject({
      activo: true,
      modo: {
        allowsRecording: true,
        shouldPlayInBackground: false,
        allowsBackgroundRecording: false,
      },
    });
    expect(activateKeepAwakeAsync).toHaveBeenCalledTimes(1);
    await grabacion.descartar();
  });

  it('al parar entrega lo grabado, y no deja ni el archivo ni el micrófono', async () => {
    const grabacion = await audioExpo.grabar(60);
    laGrabadora().lleva(12.4);
    expect(grabacion.segundos()).toBe(12.4);
    // Mientras se graba no hay más remedio.
    expect(dondePone(VOZ)).toHaveLength(1);

    expect(await grabacion.parar()).toEqual({ tipo: 'audio/m4a', contenido, segundos: 12 });

    expect(disco.size).toBe(0);
    expect(telefono).toMatchObject(COMO_ESTABA);
    expect(laGrabadora().release).toHaveBeenCalledTimes(1);
    expect(deactivateKeepAwake).toHaveBeenCalled();
  });

  it('al llegar al máximo se para sola, y se sabe cuánto duró', async () => {
    const grabacion = await audioExpo.grabar(60);
    laGrabadora().lleva(59.8);
    expect(grabacion.segundos()).toBe(59.8);
    expect(grabacion.sigue()).toBe(true);
    laGrabadora().lleva(60);

    expect(grabacion.sigue()).toBe(false);
    expect(await grabacion.parar()).toMatchObject({ segundos: 60 });
  });

  it('una llamada que la corta se nota aunque el teléfono no lo diga', async () => {
    const grabacion = await audioExpo.grabar(60);
    laGrabadora().lleva(5);
    grabacion.segundos();
    laGrabadora().isRecording = false;

    expect(grabacion.sigue()).toBe(false);
    expect(await grabacion.parar()).toMatchObject({ segundos: 5 });
  });

  it('descartada, no queda nada', async () => {
    const grabacion = await audioExpo.grabar(60);
    laGrabadora().lleva(30);

    await grabacion.descartar();

    expect(disco.size).toBe(0);
    expect(telefono).toMatchObject(COMO_ESTABA);
  });

  it('dos toques seguidos no son una grabación', async () => {
    const grabacion = await audioExpo.grabar(60);
    laGrabadora().lleva(0.4);

    expect(await grabacion.parar()).toBeNull();
    expect(disco.size).toBe(0);
  });

  it.each([
    [
      'Android no ha podido cerrar el archivo',
      () => {
        laGrabadora().stop = async () => ({ durationMillis: 8000 });
      },
    ],
    [
      'no se deja parar',
      () => {
        laGrabadora().stop = async () => {
          throw new Error('estado');
        };
      },
    ],
    ['se rompe a la mitad', () => laGrabadora().emitir({ hasError: true })],
    [
      'se reinicia el audio del teléfono',
      () => laGrabadora().emitir({ hasError: false, mediaServicesDidReset: true }),
    ],
    ['el archivo está vacío', () => void disco.set(laGrabadora().uri, new Uint8Array())],
  ])('si %s, se dice y no queda nada', async (_, romper) => {
    const grabacion = await audioExpo.grabar(60);
    laGrabadora().lleva(8);
    grabacion.segundos();
    romper();

    await expect(grabacion.parar()).rejects.toMatchObject({
      claveMensaje: 'errores.archivos.grabacionRota',
    });
    expect(disco.size).toBe(0);
    expect(telefono).toMatchObject(COMO_ESTABA);
  });

  it('en una llamada no se puede empezar, y se deja todo como estaba', async () => {
    telefono.enLlamada = true;

    await expect(audioExpo.grabar(60)).rejects.toMatchObject({
      claveMensaje: 'errores.archivos.sinGrabar',
    });
    expect(disco.size).toBe(0);
    expect(telefono).toMatchObject(COMO_ESTABA);
  });
});

describe('escuchar', () => {
  const avances: Avance[] = [];
  const alCambiar = (avance: Avance): void => void avances.push(avance);
  const abrir = () => audioExpo.abrir({ contenido, extension: 'm4a' }, alCambiar);
  const ultimo = () => avances.at(-1);
  beforeEach(() => void avances.splice(0));

  it('suena aunque el iPhone esté en silencio, y va diciendo por dónde', async () => {
    const reproduccion = await abrir();
    reproduccion.reproducir();
    elReproductor().vaPor(3);

    expect(telefono).toMatchObject({
      ...SIN_SOLTAR,
      modo: { playsInSilentMode: true, allowsRecording: false, shouldPlayInBackground: false },
    });
    expect(ultimo()).toEqual({ segundos: 3, duracion: 65, sonando: true, cerrada: false });
    expect(activateKeepAwakeAsync).toHaveBeenCalledTimes(1);
    reproduccion.cerrar();
  });

  it('en pausa sigue abierto, y deja que se apague la pantalla', async () => {
    const reproduccion = await abrir();
    reproduccion.reproducir();
    reproduccion.pausar();

    expect(ultimo()).toMatchObject({ sonando: false, cerrada: false });
    expect(deactivateKeepAwake).toHaveBeenCalled();
    expect(dondePone(VOZ)).toHaveLength(1);
    reproduccion.cerrar();
  });

  it('no se sale ni por delante ni por detrás', async () => {
    const reproduccion = await abrir();
    reproduccion.irA(-15);
    expect(elReproductor().currentTime).toBe(0);
    reproduccion.irA(300);
    expect(elReproductor().currentTime).toBe(64.5);
    expect(ultimo()).toMatchObject({ segundos: 64.5 });
    reproduccion.cerrar();
  });

  it.each([
    ['al cerrarlo', (cerrar: () => void) => cerrar()],
    ['al terminar', () => elReproductor().termina()],
  ])('%s se borra la copia y el audio queda como estaba', async (_, acabar) => {
    const reproduccion = await abrir();
    reproduccion.reproducir();
    expect(dondePone(VOZ)).toHaveLength(1);

    acabar(reproduccion.cerrar);
    await Promise.resolve();
    await new Promise(setImmediate);

    expect(disco.size).toBe(0);
    expect(ultimo()).toMatchObject({ sonando: false, cerrada: true });
    expect(elReproductor().remove).toHaveBeenCalledTimes(1);
    expect(elReproductor().release).toHaveBeenCalledTimes(1);
    expect(telefono).toMatchObject(COMO_ESTABA);
    // Ya no hay nada que tocar.
    reproduccion.reproducir();
    reproduccion.pausar();
    reproduccion.irA(3);
    expect(elReproductor().playing).toBe(false);
  });

  it('un formato que el teléfono no conoce se dice, y no deja copia', async () => {
    await expect(
      audioExpo.abrir(
        { contenido: new TextEncoder().encode('formato raro'), extension: 'wav' },
        alCambiar,
      ),
    ).rejects.toMatchObject({ claveMensaje: 'errores.archivos.noSuena' });

    expect(disco.size).toBe(0);
    expect(telefono).toMatchObject(COMO_ESTABA);
  });

  it('en una llamada no suena, y no se confunde con un formato raro', async () => {
    const reproduccion = await abrir();
    telefono.enLlamada = true;

    expect(reproduccion.reproducir).toThrow(
      expect.objectContaining({ claveMensaje: 'errores.archivos.audioOcupado' }),
    );
    reproduccion.cerrar();
  });

  it('una sola cosa a la vez: ponerse a grabar suelta lo que sonaba', async () => {
    const reproduccion = await abrir();
    reproduccion.reproducir();
    const sonaba = elReproductor();

    const grabacion = await audioExpo.grabar(60);

    expect(sonaba.playing).toBe(false);
    expect(ultimo()).toMatchObject({ cerrada: true });
    // Y soltarlo no le quita el micrófono a la grabación.
    expect(telefono).toMatchObject({ activo: true, modo: { allowsRecording: true } });
    await grabacion.descartar();
  });
});
