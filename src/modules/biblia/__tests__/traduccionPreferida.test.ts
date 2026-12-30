// En qué traducción se busca, y se enseña el versículo del día.
import type { Traduccion } from '../models/biblia';
import type { BibliaGuardada } from '../models/bibliaGuardada';
import { enCualSeLee } from '../use-cases/traduccionPreferida';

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

describe('la que se prefiere', () => {
  const enCual = (cambio: Partial<Parameters<typeof enCualSeLee>[0]>) =>
    enCualSeLee({
      traducciones: [traduccion('en', 'en'), traduccion('es'), traduccion('leida', 'pt')],
      guardadas: [],
      elegida: null,
      sinLlegar: false,
      ultima: undefined,
      idioma: 'es',
      ...cambio,
    });
  const elegir = (cambio: Parameters<typeof enCual>[0]) => {
    const [primera] = enCual(cambio).enOrden;
    return primera === undefined ? null : [primera.traduccion.id, primera.enElTelefono];
  };

  it('a falta de otra cosa, la del idioma; antes, la última que se leyó', () => {
    expect(elegir({})).toEqual(['es', false]);
    expect(elegir({ ultima: 'leida' })).toEqual(['leida', false]);
  });

  it('la descargada pasa delante de todas: así no sale nada del teléfono', () => {
    expect(elegir({ guardadas: [guardada('en')], ultima: 'es' })).toEqual(['en', true]);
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
    expect(elegir({ traducciones: [nuevo!, entera!], ultima: nuevo!.id })).toEqual([
      nuevo!.id,
      false,
    ]);
    expect(elegir({ traducciones: [traduccion('en', 'en'), nuevo!] })).toEqual([nuevo!.id, false]);
  });

  it('sin traducciones no hay dónde leer', () => {
    expect(elegir({ traducciones: [] })).toBeNull();
    expect(enCual({ traducciones: [], elegida: traduccion('es') }).enVezDe).toBeNull();
  });

  describe('si se ha elegido una', () => {
    const elegida = traduccion('leida', 'pt');
    const conOtra = { elegida, guardadas: [guardada('en')], ultima: 'es' };

    it('manda sobre la descargada, la última y la de su idioma', () => {
      expect(elegir(conOtra)).toEqual(['leida', false]);
      expect(enCual(conOtra).enVezDe).toBeNull();
    });

    it('si no se llega a ella, por esta vez la descargada, y se sabe en vez de cuál', () => {
      const seLee = { ...conOtra, sinLlegar: true };
      expect(elegir(seLee)).toEqual(['en', true]);
      expect(enCual(seLee).enVezDe).toEqual(elegida);
    });

    it('estando ella en el teléfono, da igual que no haya red', () => {
      const seLee = { ...conOtra, sinLlegar: true, guardadas: [guardada('en'), guardada('leida')] };
      expect(elegir(seLee)).toEqual(['leida', true]);
      expect(enCual(seLee).enVezDe).toBeNull();
    });

    it('sin ninguna en el teléfono, sigue siendo ella', () => {
      const seLee = { elegida, sinLlegar: true };
      expect(elegir(seLee)).toEqual(['leida', false]);
      expect(enCual(seLee).enVezDe).toBeNull();
    });

    it('si ya no se publica, la que más convenga de las demás', () => {
      const seLee = { elegida: traduccion('retirada') };
      expect(elegir(seLee)).toEqual(['es', false]);
      expect(enCual(seLee).enVezDe?.id).toBe('retirada');
    });
  });
});
