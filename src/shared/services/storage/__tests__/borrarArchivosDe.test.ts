// Borrar los archivos de una cuenta sin tocar los de otra.
import { borrarArchivosDe } from '../sistemaDeArchivosExpo';

/** De la carpeta a lo que hay dentro. La que no está, no existe. */
let mockDisco: Record<string, string[]>;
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
          mockDisco[this.ruta] = (mockDisco[this.ruta] ?? []).filter((otro) => otro !== name);
        },
      }));
    }
  },
}));

beforeEach(() => {
  mockDisco = {};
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
