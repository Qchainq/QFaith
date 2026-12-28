import { inicializarI18n } from '@shared/i18n';
import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';

import { referenciaLegible, tituloDeCapitulo } from '../referencia';

const i18n = inicializarI18n();

const escribir = (
  libro: string,
  versiculoInicio: number | null = null,
  versiculoFin: number | null = null,
  idioma = 'es',
) =>
  referenciaLegible(i18n.getFixedT(idioma), { libro, capitulo: 3, versiculoInicio, versiculoFin });

describe('escribir una referencia', () => {
  it('un capítulo entero no lleva versículo', () => {
    expect(escribir('JHN')).toBe('Juan 3');
  });

  it('un solo versículo no se escribe como rango', () => {
    expect(escribir('JHN', 16, 16)).toBe('Juan 3:16');
    expect(escribir('JHN', 16)).toBe('Juan 3:16');
  });

  it('varios versículos sí', () => {
    expect(escribir('JHN', 16, 18)).toBe('Juan 3:16-18');
  });

  it('el libro va en el idioma de la persona', () => {
    expect(escribir('JHN', null, null, 'en')).toBe('John 3');
  });

  it('el libro son los Salmos, pero se cita uno', () => {
    expect(escribir('PSA')).toBe('Salmo 3');
    expect(escribir('PSA', 1, 3)).toBe('Salmo 3:1-3');
    expect(escribir('PSA', null, null, 'en')).toBe('Psalm 3');
  });

  it('leyendo, el libro se llama como lo llame su traducción', () => {
    const titulo = (nombre: string) =>
      tituloDeCapitulo(i18n.getFixedT('es'), { libro: 'PSA', capitulo: 3 }, nombre);

    expect(titulo('Salmos')).toBe('Salmo 3');
    expect(titulo('Psalms')).toBe('Psalms 3');
    expect(titulo('El Salterio')).toBe('El Salterio 3');
  });

  it('un libro que no se conoce se enseña como está', () => {
    expect(escribir('XYZ', 16)).toBe('XYZ 3:16');
  });
});

describe('los libros', () => {
  it.each([
    ['es', es.biblia.libros],
    ['en', en.biblia.libros],
  ])('en «%s» están los 66, cada uno con su nombre', (_idioma, libros) => {
    expect(Object.keys(libros)).toHaveLength(66);
    expect(new Set(Object.values(libros)).size).toBe(66);
    // El número de la carta sale del código. Es lo más fácil de cruzar.
    for (const [codigo, nombre] of Object.entries(libros)) {
      expect(/^\d/.exec(nombre)?.[0]).toBe(/^\d/.exec(codigo)?.[0]);
    }
  });
});
