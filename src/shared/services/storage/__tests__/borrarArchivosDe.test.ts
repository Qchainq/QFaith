// Borrar los archivos de una cuenta sin tocar los de otra, y las copias en claro que
// dejan los selectores del teléfono.
import { borrarArchivosDe, borrarTemporales } from '../sistemaDeArchivosExpo';

/** De la carpeta a lo que hay dentro. La que no está, no existe. */
let mockDisco: Record<string, string[]>;
const mockAtascada = new Set<string>();
jest.mock('expo-file-system', () => ({
  Paths: { document: 'documentos', cache: 'cache' },
  File: class {},
  Directory: class {
    readonly ruta: string;
    constructor(...partes: string[]) {
      this.ruta = partes.join('/');
    }
    get exists() {
      return this.ruta in mockDisco;
    }
    list() {
      // Como la de verdad: leer una carpeta que no existe falla.
      const dentro = mockDisco[this.ruta];
      if (dentro === undefined) throw new Error('no existe');
      return dentro.map((name) => ({
        name,
        delete: () => {
          if (mockAtascada.has(name)) throw new Error('en uso');
          mockDisco[this.ruta] = (mockDisco[this.ruta] ?? []).filter((otro) => otro !== name);
        },
      }));
    }
  },
}));

beforeEach(() => {
  mockDisco = {};
  mockAtascada.clear();
});

describe('los de una cuenta', () => {
  it('se van los suyos y se quedan los demás', () => {
    mockDisco = { 'documentos/archivos-privados': ['ana_1', 'ana_2', 'ana2_1', 'luis_1'] };

    borrarArchivosDe('ana');

    expect(mockDisco['documentos/archivos-privados']).toEqual(['ana2_1', 'luis_1']);
  });

  it('sin ningún archivo guardado no falla', () => {
    expect(() => borrarArchivosDe('ana')).not.toThrow();
  });
});

describe('las copias en claro', () => {
  it('se vacían las dos carpetas, y ninguna otra', () => {
    mockDisco = {
      'cache/ImagePicker': ['a.jpg'],
      'cache/ImageManipulator': ['b.jpg', 'c.jpg'],
      'cache/otra-cosa': ['x'],
      'documentos/archivos-privados': ['ana_1'],
    };

    borrarTemporales();

    expect(mockDisco).toEqual({
      'cache/ImagePicker': [],
      'cache/ImageManipulator': [],
      'cache/otra-cosa': ['x'],
      'documentos/archivos-privados': ['ana_1'],
    });
  });

  it('una que no se deja borrar no salva a las de la otra carpeta', () => {
    mockAtascada.add('a.jpg');
    mockDisco = { 'cache/ImagePicker': ['a.jpg'], 'cache/ImageManipulator': ['b.jpg'] };

    expect(borrarTemporales).not.toThrow();

    expect(mockDisco['cache/ImageManipulator']).toEqual([]);
  });

  it('sin nada que borrar no falla', () => {
    expect(borrarTemporales).not.toThrow();
  });
});
