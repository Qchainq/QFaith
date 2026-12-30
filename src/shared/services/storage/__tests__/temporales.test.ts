// Que de lo que pasa por la caché sin cifrar no quede nada.
import { averias, Directory, disco, Paths, vaciarDisco } from '@shared/testing/discoEnMemoria';

import {
  borrarCopia,
  borrarTemporales,
  borrarTemporalesDeAudio,
  dejarParaEscuchar,
  leerYBorrar,
} from '../temporales';

jest.mock('expo-file-system', () => jest.requireActual('@shared/testing/discoEnMemoria'));

const poner = (...rutas: string[]): void =>
  rutas.forEach((ruta) => disco.set(`file:///${ruta}`, new Uint8Array([1])));
const queda = (): string[] => [...disco.keys()];

beforeEach(vaciarDisco);

describe('barrer lo de la vez anterior', () => {
  it('se vacían las de las fotos y las del audio, y ninguna otra', () => {
    poner(
      'cache/ImagePicker/a.jpg',
      'cache/ImageManipulator/b.jpg',
      'cache/ExpoAudio/recording-1.m4a',
      'cache/Audio/recording-2.m4a',
      'cache/audio-abierto/escuchando.m4a',
      'cache/otra-cosa/x',
      'documentos/archivos-privados/ana_1',
    );

    borrarTemporales();

    expect(queda()).toEqual([
      'file:///cache/otra-cosa/x',
      'file:///documentos/archivos-privados/ana_1',
    ]);
  });

  it('una que no se deja borrar no salva a las de otra carpeta', () => {
    poner('cache/ImagePicker/a.jpg', 'cache/ExpoAudio/recording-1.m4a');
    averias.enUso.add('file:///cache/ImagePicker/a.jpg');

    expect(borrarTemporales).not.toThrow();

    expect(queda()).toEqual(['file:///cache/ImagePicker/a.jpg']);
  });

  it('al grabar no se tocan las fotos que se estén preparando', () => {
    poner('cache/ImagePicker/a.jpg', 'cache/Audio/recording-1.m4a');

    borrarTemporalesDeAudio();

    expect(queda()).toEqual(['file:///cache/ImagePicker/a.jpg']);
  });

  it('sin nada que borrar no falla', () => {
    expect(borrarTemporales).not.toThrow();
  });
});

describe('una copia', () => {
  it('se borra al leerla', async () => {
    poner('cache/ExpoAudio/recording-1.m4a');

    expect(await leerYBorrar('file:///cache/ExpoAudio/recording-1.m4a')).toEqual(
      new Uint8Array([1]),
    );

    expect(queda()).toEqual([]);
  });

  it('también si no se ha podido leer', async () => {
    poner('cache/ExpoAudio/recording-1.m4a');
    disco.get = () => {
      throw new Error('no se deja leer');
    };

    await expect(leerYBorrar('file:///cache/ExpoAudio/recording-1.m4a')).rejects.toThrow();
    delete (disco as Partial<typeof disco>).get;

    expect(queda()).toEqual([]);
  });

  it('el original de la persona no se toca', () => {
    disco.set('content://media/1', new Uint8Array([1]));

    borrarCopia('content://media/1');

    expect(queda()).toEqual(['content://media/1']);
  });
});

describe('para escuchar', () => {
  it('se deja con su extensión, y la siguiente ocupa el sitio de la anterior', () => {
    expect(dejarParaEscuchar(new Uint8Array([1]), 'mp3')).toBe(
      'file:///cache/audio-abierto/escuchando.mp3',
    );
    dejarParaEscuchar(new Uint8Array([2]), 'mp3');

    expect([...disco.values()]).toEqual([new Uint8Array([2])]);
  });

  it('si no cabe, no deja media', () => {
    new Directory(Paths.cache, 'audio-abierto').create();
    averias.sinSitio = true;

    expect(() => dejarParaEscuchar(new Uint8Array([1]), 'm4a')).toThrow();

    expect(queda()).toEqual([]);
  });
});
