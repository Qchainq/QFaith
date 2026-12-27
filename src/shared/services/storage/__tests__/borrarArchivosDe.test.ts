// Borrar los archivos de una cuenta sin tocar los de otra.
import { borrarArchivosDe } from '../sistemaDeArchivosExpo';

let mockCarpeta: string[] | null;
jest.mock('expo-file-system', () => ({
  Paths: { document: 'documentos' },
  File: class {},
  Directory: class {
    get exists() {
      return mockCarpeta !== null;
    }
    list() {
      // Como la de verdad: leer una carpeta que no existe falla.
      if (mockCarpeta === null) throw new Error('no existe');
      return mockCarpeta.map((name) => ({
        name,
        delete: () => {
          mockCarpeta = (mockCarpeta ?? []).filter((otro) => otro !== name);
        },
      }));
    }
  },
}));

it('se van los suyos y se quedan los demás', () => {
  mockCarpeta = ['ana_1', 'ana_2', 'ana2_1', 'luis_1'];

  borrarArchivosDe('ana');

  expect(mockCarpeta).toEqual(['ana2_1', 'luis_1']);
});

it('sin ningún archivo guardado no falla', () => {
  mockCarpeta = null;
  expect(() => borrarArchivosDe('ana')).not.toThrow();
});
