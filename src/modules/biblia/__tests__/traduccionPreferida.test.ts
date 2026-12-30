// En qué traducción se busca, y se enseña el versículo del día.
import type { Marcador, Traduccion } from '../models/biblia';
import type { BibliaGuardada } from '../models/bibliaGuardada';
import { traduccionPreferida } from '../use-cases/traduccionPreferida';

const traduccion = (id: string, idioma = 'es'): Traduccion => ({
  id,
  codigo: id,
  nombre: id,
  idioma,
  editor: null,
  disponibleSinConexion: true,
  revision: '2026-07-01',
});
const guardada = (id: string, cambio: Partial<BibliaGuardada> = {}): BibliaGuardada => ({
  traduccion: traduccion(id),
  libros: [{ codigo: 'LBR', nombre: 'Libro', testamento: 'nuevo', orden: 1, capitulos: 2 }],
  traidos: ['LBR'],
  retirada: false,
  comprobadaEn: '2026-08-01T10:00:00.000Z',
  ...cambio,
});
const marcadorEn = (traduccionId: string) => ({ traduccionId }) as Marcador;

describe('la que se prefiere', () => {
  const elegir = (cambio: Partial<Parameters<typeof traduccionPreferida>[0]>) => {
    const elegida = traduccionPreferida({
      traducciones: [traduccion('en', 'en'), traduccion('es'), traduccion('leida', 'pt')],
      guardadas: [],
      marcadores: [],
      idioma: 'es',
      ...cambio,
    });
    return elegida === null ? null : [elegida.traduccion.id, elegida.enElTelefono];
  };

  it('a falta de otra cosa, la del idioma; antes, la última que se leyó', () => {
    expect(elegir({})).toEqual(['es', false]);
    expect(elegir({ marcadores: [marcadorEn('leida'), marcadorEn('en')] })).toEqual([
      'leida',
      false,
    ]);
  });

  it('la descargada pasa delante de todas: así no sale nada del teléfono', () => {
    expect(elegir({ guardadas: [guardada('en')], marcadores: [marcadorEn('es')] })).toEqual([
      'en',
      true,
    ]);
  });

  it('una a medias o retirada no cuenta como descargada', () => {
    expect(elegir({ guardadas: [guardada('en', { traidos: [] })] })).toEqual(['es', false]);
    expect(elegir({ guardadas: [guardada('en', { retirada: true })] })).toEqual(['es', false]);
  });

  it('a igualdad, una Biblia entera antes que solo el Nuevo Testamento', () => {
    const [nuevo, entera, dosPartes] = [
      'El Nuevo Testamento, Versión de ejemplo',
      'Versión de ejemplo',
      'Antiguo y Nuevo Testamento',
    ].map((nombre) => ({ ...traduccion(nombre), nombre }));
    expect(elegir({ traducciones: [nuevo!, entera!] })).toEqual([entera!.id, false]);
    expect(elegir({ traducciones: [dosPartes!, entera!] })).toEqual([dosPartes!.id, false]);
    // Si es la que se está leyendo, o la única en su idioma, se respeta.
    expect(
      elegir({ traducciones: [nuevo!, entera!], marcadores: [marcadorEn(nuevo!.id)] }),
    ).toEqual([nuevo!.id, false]);
    expect(elegir({ traducciones: [traduccion('en', 'en'), nuevo!] })).toEqual([nuevo!.id, false]);
  });

  it('sin traducciones no hay dónde leer', () => {
    expect(elegir({ traducciones: [] })).toBeNull();
  });
});
