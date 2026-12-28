// Entregar un archivo en la carpeta que elige la persona.
//
// La segunda mitad ejercita el adaptador contra un sistema de archivos falso
// que hace lo que hacen los de verdad: iOS devuelve una ruta y Android una
// referencia opaca donde el sistema renombra lo repetido.
import { esErrorApp } from '@shared/errores/erroresApp';

import { escribirEn, guardarEnCarpeta, type SelectorDeCarpeta } from '../guardarEnCarpeta';
import { selectorDeCarpetaExpo } from '../selectorDeCarpetaExpo';

const mockDisco = {
  archivos: new Map<string, string>(),
  carpetas: new Set<string>(),
  elegida: 'file:///carpeta' as string | { readonly code: string },
  lleno: false,
};
const mockUnir = (partes: readonly (string | { uri: string })[]) =>
  partes.map((parte) => (typeof parte === 'string' ? parte : parte.uri)).join('/');

jest.mock('expo-file-system', () => {
  class File {
    readonly uri: string;
    constructor(...partes: (string | { uri: string })[]) {
      this.uri = mockUnir(partes);
      // Preguntar por un nombre dentro de una referencia de Android no lleva a
      // ningún archivo: quien lo haga ahí se equivoca de API.
      if (partes.length > 1 && this.uri.startsWith('content:')) throw new Error('ruta imposible');
    }
    get exists() {
      return mockDisco.archivos.has(this.uri);
    }
    write(contenido: string) {
      if (mockDisco.lleno) {
        mockDisco.archivos.set(this.uri, contenido.slice(0, 3));
        throw new Error(`sin espacio en ${this.uri}`);
      }
      mockDisco.archivos.set(this.uri, contenido);
    }
    delete() {
      mockDisco.archivos.delete(this.uri);
    }
  }
  class Directory {
    readonly uri: string;
    constructor(...partes: (string | { uri: string })[]) {
      this.uri = mockUnir(partes);
      if (partes.length > 1 && this.uri.startsWith('content:')) throw new Error('ruta imposible');
    }
    get exists() {
      return mockDisco.carpetas.has(this.uri);
    }
    createDirectory(nombre: string) {
      const uri = `${this.uri}/${nombre}`;
      if (mockDisco.carpetas.has(uri)) throw new Error('ya existe');
      mockDisco.carpetas.add(uri);
      return new Directory(uri);
    }
    delete() {
      mockDisco.carpetas.delete(this.uri);
      for (const uri of [...mockDisco.archivos.keys()]) {
        if (uri.startsWith(`${this.uri}/`)) mockDisco.archivos.delete(uri);
      }
    }
    static async pickDirectoryAsync() {
      if (typeof mockDisco.elegida !== 'string') {
        throw Object.assign(new Error('selector'), mockDisco.elegida);
      }
      return new Directory(mockDisco.elegida);
    }
    createFile(nombre: string) {
      let uri = `${this.uri}/${nombre}`;
      if (mockDisco.archivos.has(uri)) {
        if (uri.startsWith('file:')) throw new Error('ya existe');
        uri = uri.replace('.json', ' (1).json');
      }
      mockDisco.archivos.set(uri, '');
      return new File(uri);
    }
  }
  return { Directory, File };
});

const guardar = (selector: SelectorDeCarpeta = selectorDeCarpetaExpo, contenido = 'todo lo mío') =>
  guardarEnCarpeta({
    selector,
    contenido,
    nombre: (intento) => `copia${intento === 1 ? '' : `-${intento}`}.json`,
  });

beforeEach(() => {
  mockDisco.archivos.clear();
  mockDisco.carpetas.clear();
  Object.assign(mockDisco, { elegida: 'file:///carpeta', lleno: false });
});

describe.each(['file:///carpeta', 'content://documentos/tree/carpeta'])('en %s', (carpeta) => {
  beforeEach(() => {
    mockDisco.elegida = carpeta;
  });

  it('escribe el archivo entero', async () => {
    await expect(guardar()).resolves.toBe('guardado');

    expect([...mockDisco.archivos]).toEqual([[`${carpeta}/copia.json`, 'todo lo mío']]);
  });

  it('no pisa el que ya estaba', async () => {
    await guardar(undefined, 'la de ayer');
    await guardar(undefined, 'la de hoy');

    expect([...mockDisco.archivos.values()]).toEqual(['la de ayer', 'la de hoy']);
  });

  it('dentro se puede hacer otra, escribir en ella y quitarla entera', async () => {
    const elegida = await selectorDeCarpetaExpo.elegir();
    const nueva = elegida?.crearCarpeta('copia');
    if (elegida === null || nueva === null || nueva === undefined) throw new Error('sin carpeta');

    escribirEn(nueva, { nombre: () => 'carta.pdf', contenido: 'querido hijo', tipo: 'x' });
    expect([...mockDisco.archivos]).toEqual([[`${carpeta}/copia/carta.pdf`, 'querido hijo']]);

    nueva.borrar();
    expect(mockDisco.archivos.size + mockDisco.carpetas.size).toBe(0);
  });

  it('si no cabe, no deja una copia a medias que parezca buena', async () => {
    mockDisco.lleno = true;

    await expect(guardar()).rejects.toMatchObject({ codigo: 'ARCHIVO_NO_GUARDADO' });
    expect(mockDisco.archivos.size).toBe(0);
  });
});

it('un nombre cogido por una carpeta, o por un archivo, no está libre', async () => {
  mockDisco.carpetas.add('file:///carpeta/copia.json');
  mockDisco.archivos.set('file:///carpeta/copia', 'algo suyo');
  const elegida = await selectorDeCarpetaExpo.elegir();

  expect(elegida?.crear('copia.json', 'x')).toBeNull();
  expect(elegida?.crearCarpeta('copia.json')).toBeNull();
  expect(elegida?.crearCarpeta('copia')).toBeNull();
});

it.each(['ERR_PICKER_CANCELLED', 'ERR_FILE_PICKING_CANCELLED'])(
  'cerrar el selector (%s) no es un fallo',
  async (code) => {
    mockDisco.elegida = { code };

    await expect(guardar()).resolves.toBe('cancelado');
  },
);

it('cualquier otra cosa del selector sí lo es', async () => {
  mockDisco.elegida = { code: 'ERR_MISSING_VIEW_CONTROLLER' };

  await expect(guardar()).rejects.toMatchObject({ claveMensaje: 'exportacion.errorGuardar' });
});

it('el error no arrastra la ruta de la carpeta', async () => {
  mockDisco.lleno = true;

  const causa: unknown = await guardar().catch((error: unknown) => error);

  expect(esErrorApp(causa)).toBe(true);
  expect(String(causa)).not.toContain('carpeta');
  expect((causa as Error).cause).toBeUndefined();
});

it('si todos los nombres están cogidos, se rinde en vez de no acabar', async () => {
  const crear = jest.fn(() => null);

  await expect(
    guardar({ elegir: async () => ({ crear, crearCarpeta: () => null }) }),
  ).rejects.toMatchObject({
    codigo: 'ARCHIVO_NO_GUARDADO',
  });
  expect(crear).toHaveBeenCalledTimes(50);
});

it('si tampoco deja borrar lo que quedó a medias, dice igualmente que no se guardó', async () => {
  const selector: SelectorDeCarpeta = {
    elegir: async () => ({
      crearCarpeta: () => null,
      crear: () => ({
        escribir: () => {
          throw new Error('sin espacio');
        },
        borrar: () => {
          throw new Error('sin permiso');
        },
      }),
    }),
  };

  await expect(guardar(selector)).rejects.toMatchObject({ codigo: 'ARCHIVO_NO_GUARDADO' });
});
