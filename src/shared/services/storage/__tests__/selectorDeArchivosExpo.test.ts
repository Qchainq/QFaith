// Traer una foto o un documento sin dejar copia en claro.
//
// Lo que más importa no es lo que entrega sino lo que **queda después**: los
// selectores del sistema dejan una copia dentro de la aplicación. Y el revés: en
// Android, lo que devuelve el de documentos es el original de la persona.
import type { ArchivoElegido, DeDonde } from '../selectorDeArchivos';
import { elegirRetrato, selectorDeArchivosExpo } from '../selectorDeArchivosExpo';

interface MockFoto {
  readonly width: number;
  readonly height: number;
}
const mockTelefono = {
  /** Lo que hay en el disco: de la ruta a lo que pesa. */
  disco: new Map<string, number>(),
  fotos: new Map<string, MockFoto>(),
  guardadas: 0,
  permiso: true,
  elegidas: null as readonly string[] | null,
  documento: null as { uri: string; name: string; type: string; size: number } | null,
  opciones: undefined as unknown,
  /** Desde dónde se recortó la última. */
  recorte: null as Record<string, number | undefined> | null,
};

jest.mock('expo-file-system', () => {
  class File {
    readonly uri: string;
    constructor(uri: string) {
      this.uri = uri;
    }
    get name() {
      return mockTelefono.documento?.name;
    }
    get type() {
      return mockTelefono.documento?.type;
    }
    get size() {
      return mockTelefono.documento?.size;
    }
    async bytes() {
      if (!mockTelefono.disco.has(this.uri)) throw new Error(`no existe ${this.uri}`);
      return new TextEncoder().encode(this.uri);
    }
    delete() {
      if (!mockTelefono.disco.delete(this.uri)) throw new Error('no existe');
    }
    static async pickFileAsync(opciones: unknown) {
      mockTelefono.opciones = opciones;
      const { documento } = mockTelefono;
      if (documento === null) return { canceled: true, result: null };
      mockTelefono.disco.set(documento.uri, documento.size);
      return { canceled: false, result: new File(documento.uri) };
    }
  }
  class Directory {
    readonly uri: string;
    constructor(base: string, nombre: string) {
      this.uri = `${base}${nombre}/`;
    }
    get exists() {
      return [...mockTelefono.disco.keys()].some((uri) => uri.startsWith(this.uri));
    }
    list() {
      return [...mockTelefono.disco.keys()]
        .filter((uri) => uri.startsWith(this.uri))
        .map((uri) => new File(uri));
    }
  }
  return { File, Directory, Paths: { cache: 'file:///cache/', document: 'file:///doc/' } };
});

jest.mock('expo-image-manipulator', () => {
  const imagen = (medidas: MockFoto) => ({
    ...medidas,
    saveAsync: async ({ base64, compress }: { base64?: boolean; compress: number }) => {
      const uri = `file:///cache/ImageManipulator/${(mockTelefono.guardadas += 1)}-${medidas.width}x${medidas.height}.jpg`;
      mockTelefono.disco.set(uri, compress);
      return { uri, ...(base64 === true ? { base64: `mini-${medidas.width}` } : {}) };
    },
  });
  return {
    SaveFormat: { JPEG: 'jpeg' },
    ImageManipulator: {
      manipulate: (fuente: string | MockFoto) => {
        const original =
          typeof fuente === 'string' ? mockTelefono.fotos.get(fuente) : { ...fuente };
        let medidas = original;
        const contexto = {
          resize: ({ width, height }: Partial<MockFoto>) => {
            if (original === undefined) throw new Error('sin imagen');
            const escala =
              (width ?? height ?? 0) / (width === undefined ? original.height : original.width);
            medidas = {
              width: Math.round(original.width * escala),
              height: Math.round(original.height * escala),
            };
            return contexto;
          },
          crop: ({ originX, originY, width, height }: MockFoto & Record<string, number>) => {
            mockTelefono.recorte = { originX, originY };
            medidas = { width, height };
            return contexto;
          },
          renderAsync: async () => {
            if (medidas === undefined) throw new Error(`no se puede leer ${String(fuente)}`);
            return imagen(medidas);
          },
        };
        return contexto;
      },
    },
  };
});

const mockLanzar = async (opciones: unknown) => {
  mockTelefono.opciones = opciones;
  const { elegidas } = mockTelefono;
  for (const uri of elegidas ?? []) mockTelefono.disco.set(uri, 1);
  return elegidas === null
    ? { canceled: true, assets: null }
    : { canceled: false, assets: elegidas.map((uri) => ({ uri })) };
};
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: (opciones: unknown) => mockLanzar(opciones),
  launchCameraAsync: (opciones: unknown) => mockLanzar(opciones),
  requestCameraPermissionsAsync: async () => ({ granted: mockTelefono.permiso }),
}));

const ADMITE = { tipos: ['application/pdf', 'audio/m4a', 'image/jpeg'], maximoBytes: 1000 };
const COPIA = 'file:///cache/ImagePicker/';
const enElDisco = () => [...mockTelefono.disco.keys()];

async function elegir(deDonde: DeDonde): Promise<ArchivoElegido[]> {
  const elegidos: ArchivoElegido[] = [];
  await selectorDeArchivosExpo.elegir(deDonde, ADMITE, async (elegido) => {
    elegidos.push(elegido);
  });
  return elegidos;
}
const conFotos = (...fotos: readonly (readonly [string, MockFoto])[]): void => {
  mockTelefono.elegidas = fotos.map(([nombre]) => `${COPIA}${nombre}`);
  mockTelefono.fotos = new Map(fotos.map(([nombre, medidas]) => [`${COPIA}${nombre}`, medidas]));
};

beforeEach(() => {
  mockTelefono.disco.clear();
  Object.assign(mockTelefono, {
    fotos: new Map(),
    guardadas: 0,
    permiso: true,
    elegidas: null,
    documento: null,
    opciones: undefined,
    recorte: null,
  });
});

describe('fotos', () => {
  it('se guardan a un tamaño razonable, sin nombre y con su miniatura', async () => {
    conFotos(['a.jpg', { width: 4000, height: 3000 }], ['b.heic', { width: 3000, height: 6000 }]);

    const elegidas = await elegir('fotos');

    expect(elegidas.map(({ tipo, nombre, miniatura }) => [tipo, nombre, miniatura])).toEqual([
      ['image/jpeg', '', 'mini-240'],
      ['image/jpeg', '', 'mini-120'],
    ]);
    const guardadas = elegidas.map(({ contenido }) => new TextDecoder().decode(contenido));
    expect(guardadas[0]).toContain('2048x1536');
    expect(guardadas[1]).toContain('1024x2048');
  });

  it('una pequeña no se estira', async () => {
    conFotos(['a.jpg', { width: 200, height: 100 }]);

    const [foto] = await elegir('fotos');

    expect(foto?.miniatura).toBe('mini-200');
    expect(new TextDecoder().decode(foto?.contenido)).toContain('200x100');
  });

  it('no queda ninguna copia en claro', async () => {
    conFotos(['a.jpg', { width: 4000, height: 3000 }], ['b.jpg', { width: 10, height: 10 }]);

    await elegir('fotos');

    expect(enElDisco()).toEqual([]);
  });

  it('ni cuando una no se puede leer: esa se dice, y las demás entran', async () => {
    conFotos(
      ['a.jpg', { width: 10, height: 10 }],
      ['rota.jpg', { width: 1, height: 1 }],
      ['c.jpg', { width: 30, height: 30 }],
    );
    mockTelefono.fotos.delete(`${COPIA}rota.jpg`);
    const elegidas: ArchivoElegido[] = [];

    const causa: unknown = await selectorDeArchivosExpo
      .elegir('fotos', ADMITE, async (elegida) => void elegidas.push(elegida))
      .catch((error: unknown) => error);

    expect(causa).toMatchObject({ claveMensaje: 'errores.archivos.fotoIlegible' });
    // La causa del sistema trae la ruta dentro.
    expect((causa as Error).cause).toBeUndefined();
    expect(elegidas.map(({ miniatura }) => miniatura)).toEqual(['mini-10', 'mini-30']);
    expect(enElDisco()).toEqual([]);
  });

  it('ni cuando no se puede guardar la que se entrega', async () => {
    conFotos(['a.jpg', { width: 10, height: 10 }]);

    await expect(
      selectorDeArchivosExpo.elegir('fotos', ADMITE, async () => {
        throw new Error('lleno');
      }),
    ).rejects.toThrow('lleno');

    expect(enElDisco()).toEqual([]);
  });

  it('la que quedó de una vez que la aplicación se cerró a medias también se borra', async () => {
    mockTelefono.disco.set(`${COPIA}olvidada.jpg`, 1);
    mockTelefono.disco.set('file:///cache/ImageManipulator/otra.jpg', 1);
    mockTelefono.disco.set('file:///cache/de-otra-cosa/x', 1);

    await elegir('fotos');

    expect(enElDisco()).toEqual(['file:///cache/de-otra-cosa/x']);
  });

  it('cerrar sin elegir no entrega nada ni falla', async () => {
    await expect(elegir('fotos')).resolves.toEqual([]);
  });

  it('solo fotos, y varias a la vez', async () => {
    await elegir('fotos');

    expect(mockTelefono.opciones).toMatchObject({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
    });
  });
});

describe('cámara', () => {
  it('la foto recién hecha entra igual, y no se queda en la aplicación', async () => {
    conFotos(['camara.jpg', { width: 4000, height: 3000 }]);

    expect(await elegir('camara')).toHaveLength(1);
    expect(enElDisco()).toEqual([]);
  });

  it('sin permiso se explica, y no se abre', async () => {
    mockTelefono.permiso = false;

    await expect(elegir('camara')).rejects.toMatchObject({
      claveMensaje: 'errores.archivos.sinCamara',
    });
    expect(mockTelefono.opciones).toBeUndefined();
  });
});

describe('documentos', () => {
  it('entra con su nombre, y se borra la copia que hace iOS', async () => {
    mockTelefono.documento = {
      uri: 'file:///tmp/carta.pdf',
      name: 'carta.pdf',
      type: 'application/pdf',
      size: 900,
    };

    expect(await elegir('documento')).toMatchObject([
      { tipo: 'application/pdf', nombre: 'carta.pdf', miniatura: '' },
    ]);
    expect(mockTelefono.opciones).toEqual({ mimeTypes: ADMITE.tipos });
    expect(enElDisco()).toEqual([]);
  });

  it('lo que llega de Android es el original de la persona: no se borra jamás', async () => {
    const uri = 'content://documentos/carta';
    mockTelefono.documento = { uri, name: 'carta.pdf', type: 'application/pdf', size: 900 };

    expect(await elegir('documento')).toHaveLength(1);

    expect(enElDisco()).toEqual([uri]);
  });

  it('una foto elegida como documento también se reduce, y su original sigue ahí', async () => {
    const uri = 'content://documentos/foto';
    mockTelefono.documento = { uri, name: 'foto.jpg', type: 'image/jpeg', size: 9_000_000 };
    mockTelefono.fotos.set(uri, { width: 4000, height: 3000 });

    expect(await elegir('documento')).toMatchObject([
      { tipo: 'image/jpeg', nombre: '', miniatura: 'mini-240' },
    ]);
    expect(enElDisco()).toEqual([uri]);
  });

  it('uno enorme se rechaza sin leerlo', async () => {
    mockTelefono.documento = {
      uri: 'file:///tmp/grande.pdf',
      name: 'grande.pdf',
      type: 'application/pdf',
      size: 1001,
    };

    await expect(elegir('documento')).rejects.toMatchObject({
      claveMensaje: 'errores.archivos.demasiadoGrande',
    });
    expect(enElDisco()).toEqual([]);
  });

  it('cerrar sin elegir no entrega nada', async () => {
    await expect(elegir('documento')).resolves.toEqual([]);
  });
});

describe('el retrato', () => {
  it.each(['fotos', 'camara'] as const)(
    'de %s sale una sola, cuadrada y pequeña, y no queda ninguna copia',
    async (deDonde) => {
      conFotos(['yo.jpg', { width: 3000, height: 3000 }]);
      // Quien recorta deja otra que nadie nombra.
      mockTelefono.disco.set(`${COPIA}sin-recortar.jpg`, 1);

      expect(await elegirRetrato(deDonde)).toBe('mini-256');

      // La encuadra ella: es su cara.
      expect(mockTelefono.opciones).toMatchObject({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
      });
      expect(mockTelefono.opciones).not.toHaveProperty('allowsMultipleSelection');
      expect(mockTelefono.recorte).toBeNull();
      expect(enElDisco()).toEqual([]);
    },
  );

  it('si el sistema la entrega sin recortar, se queda lo de en medio', async () => {
    conFotos(['yo.jpg', { width: 400, height: 1000 }]);
    expect(await elegirRetrato('fotos')).toBe('mini-256');
    expect(mockTelefono.recorte).toEqual({ originX: 0, originY: 300 });
  });

  it('una pequeña no se estira', async () => {
    conFotos(['yo.jpg', { width: 90, height: 90 }]);
    expect(await elegirRetrato('fotos')).toBe('mini-90');
  });

  it('cerrar sin elegir no es ninguna foto, ni un fallo', async () => {
    expect(await elegirRetrato('fotos')).toBeNull();
    expect(await elegirRetrato('camara')).toBeNull();
  });

  it('sin permiso para la cámara se explica, y no se abre', async () => {
    mockTelefono.permiso = false;
    await expect(elegirRetrato('camara')).rejects.toMatchObject({
      claveMensaje: 'errores.archivos.sinCamara',
    });
    expect(mockTelefono.opciones).toBeUndefined();
  });

  it('una que no se puede abrir se dice sin la ruta, y tampoco se queda', async () => {
    conFotos(['rota.jpg', { width: 1, height: 1 }]);
    mockTelefono.fotos.clear();
    const causa: unknown = await elegirRetrato('fotos').catch((error: unknown) => error);
    expect(causa).toMatchObject({ claveMensaje: 'errores.archivos.fotoIlegible' });
    expect((causa as Error).cause).toBeUndefined();
    expect(enElDisco()).toEqual([]);
  });
});
