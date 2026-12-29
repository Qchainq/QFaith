// Lo que lee una persona de un registro cualquiera, en la papelera y al decidir entre dos
// versiones.
import i18n, { inicializarI18n } from '@shared/i18n';

import type { Descripcion, ValorVisible } from '../describirContenido';
import { presentar, textoDelDato } from '../enPalabras';

beforeAll(() => void inicializarI18n());
const t = () => i18n.getFixedT('es');

const dato = (campo: string, valor: ValorVisible) => textoDelDato(t(), 'es', { campo, valor });
const descripcion = (cambio: Partial<Descripcion> = {}): Descripcion => ({
  tipo: 'prayers',
  legible: true,
  titulo: '',
  texto: '',
  lista: [],
  referencia: null,
  identidad: null,
  datos: [],
  escritos: [],
  enlazado: null,
  protegida: false,
  ...cambio,
});
const presentada = (cambio: Partial<Descripcion>, de?: string) =>
  presentar(t(), 'es', descripcion(cambio), de);

describe('cada clase de valor se lee en palabras', () => {
  it.each<[string, ValorVisible, string]>([
    ['un texto', { clase: 'literal', texto: 'Tal cual' }, 'Categoría: Tal cual'],
    ['una fecha', { clase: 'fecha', dia: '2026-07-15' }, 'Categoría: 15 de julio de 2026'],
    ['nada', { clase: 'vacio' }, 'Categoría: Sin poner'],
    ['ningún día suelto', { clase: 'dias', dias: [] }, 'Categoría: Cada día'],
    ['unos días de la semana', { clase: 'dias', dias: [1, 3] }, 'Categoría: Lunes, Miércoles'],
    [
      'unos pasajes',
      {
        clase: 'pasajes',
        pasajes: [
          { libro: 'JHN', capitulo: 3, versiculoInicio: 16, versiculoFin: 16 },
          { libro: 'PSA', capitulo: 23, versiculoInicio: null, versiculoFin: null },
        ],
      },
      'Categoría: Juan 3:16, Salmo 23',
    ],
    ['un sí o un no', { clase: 'clave', clave: 'contenido.no', siFalta: '' }, 'Categoría: No'],
    // Un código que esta versión no conoce: se enseña antes que callarlo.
    ['una clave nueva', { clase: 'clave', clave: 'no.existe', siFalta: 'xyz' }, 'Categoría: xyz'],
  ])('%s', (_caso, valor, seLee) => {
    expect(dato('category_code', valor)).toBe(seLee);
  });

  it('de muchos días sueltos, los últimos y cuántos más hay', () => {
    const dias = Array.from({ length: 7 }, (_, i) => `2026-07-0${i + 1}`);
    const seLee = dato('category_code', { clase: 'fechas', dias });
    expect(seLee).not.toContain('2 de julio');
    expect(seLee).toContain('3 de julio');
    expect(seLee).toMatch(/7 de julio.* y 2 más$/);
    expect(dato('category_code', { clase: 'fechas', dias: dias.slice(0, 2) })).not.toMatch(/más/);
  });
});

describe('cómo se presenta en una lista', () => {
  it('por su título, y qué es', () => {
    expect(presentada({ titulo: 'Por mi casa' })).toEqual({
      titulo: 'Por mi casa',
      detalle: 'Petición',
    });
  });

  it('sin título ni texto, por el pasaje que marca', () => {
    const referencia = { libro: 'JHN', capitulo: 3, versiculoInicio: 16, versiculoFin: 16 };
    expect(presentada({ tipo: 'bible_highlights', referencia }).titulo).toBe('Juan 3:16');
  });

  it('sin nada, solo qué es, y no dos veces', () => {
    const { titulo, detalle } = presentada({});
    expect(titulo).toBe('Petición');
    expect(detalle).toBe('');
  });

  it('dice de qué cuelga, el dato que lo identifica y si no se puede abrir', () => {
    const { titulo, detalle } = presentada(
      {
        tipo: 'habit_logs',
        legible: false,
        identidad: { campo: 'log_date', valor: { clase: 'fecha', dia: '2026-07-15' } },
      },
      'Leer',
    );
    expect(titulo).not.toBe('');
    expect(detalle).toContain('15 de julio de 2026');
    expect(detalle).toContain('De «Leer»');
    expect(detalle).toContain('Este dispositivo no puede abrirlo.');
  });

  it('de lo que está en el Arca no se dice ni el título', () => {
    const seVe = presentada({
      tipo: 'journal_entries',
      titulo: 'Lo que solo sé yo',
      texto: 'Y esto',
      protegida: true,
    });
    expect(JSON.stringify(seVe)).not.toMatch(/solo sé yo|Y esto/);
    expect(seVe.detalle).toContain('Protegida con el Arca');
  });
});
