// Una lectura por dentro: cómo se guarda, cómo se dice y cuánto se tarda.
import { LIBROS_COMUNES } from '@modules/biblia/models/libros';
import { inicializarI18n } from '@shared/i18n';

import {
  capitulosDe,
  escribirLectura,
  minutosDe,
  minutosDeLectura,
  minutosDeMedia,
  minutosUnoAUno,
  pesoDe,
  redondearMinutos,
  referenciasDeLectura,
  textoDeLectura,
  tiempoEnCorto,
  tiempoEnFrase,
  trozosDe,
} from '../models/lectura';
import { PESOS } from '../models/pesos';
import { FORMA_DE_UNA_LECTURA } from '../models/planPropio';

describe('los pesos de la Biblia', () => {
  it('son los mismos libros y capítulos que conoce la Biblia de la aplicación', () => {
    expect([...PESOS].map(([libro, pesos]) => [libro, pesos.length])).toEqual(
      LIBROS_COMUNES.map(({ codigo, capitulos }) => [codigo, capitulos]),
    );
    expect([...PESOS.values()].flat()).toHaveLength(1189);
  });

  it('ningún capítulo está vacío, y el Salmo 119 es el más largo', () => {
    const todos = [...PESOS.values()].flat();
    expect(Math.min(...todos)).toBeGreaterThan(0);
    expect(pesoDe('PSA 119')).toBe(Math.max(...todos));
    expect(pesoDe('PSA 117')).toBe(Math.min(...todos));
  });

  it('de un libro que no se conoce se supone lo de uno corriente', () => {
    expect(pesoDe('TOB 1')).toBeGreaterThan(0);
  });
});

describe('cómo se guarda', () => {
  it.each([
    ['GEN 1-3|MAT 1', ['GEN 1', 'GEN 2', 'GEN 3', 'MAT 1']],
    ['JUD 1', ['JUD 1']],
    ['GEN 50|EXO 1-2', ['GEN 50', 'EXO 1', 'EXO 2']],
    ['1SA 31|2SA 1', ['1SA 31', '2SA 1']],
  ])('«%s» se abre y se vuelve a cerrar igual', (lectura, capitulos) => {
    expect(capitulosDe(lectura)).toEqual(capitulos);
    expect(escribirLectura(capitulos)).toBe(lectura);
    expect(lectura).toMatch(FORMA_DE_UNA_LECTURA);
  });

  it('solo se juntan los que van seguidos', () => {
    expect(escribirLectura(['GEN 1', 'GEN 3', 'GEN 4', 'GEN 2'])).toBe('GEN 1|GEN 3-4|GEN 2');
  });

  it('un trozo es de un solo libro, con los dos extremos dentro', () => {
    expect(trozosDe('GEN 1-3|MAT 1')).toEqual([
      { libro: 'GEN', desde: 1, hasta: 3 },
      { libro: 'MAT', desde: 1, hasta: 1 },
    ]);
  });

  it('cada capítulo es un pasaje de los que abre la Biblia', () => {
    expect(referenciasDeLectura('GEN 1-2')).toEqual([
      { libro: 'GEN', capitulo: 1, versiculoInicio: null, versiculoFin: null },
      { libro: 'GEN', capitulo: 2, versiculoInicio: null, versiculoFin: null },
    ]);
  });

  it.each(['', 'GEN', 'GEN 1-3|', 'gen 1', 'GEN 1,2', 'GEN 1 - 3', '1Sa 3', 'GEN 1\n'])(
    '«%s» no es una lectura',
    (escrito) => {
      expect(escrito).not.toMatch(FORMA_DE_UNA_LECTURA);
    },
  );
});

describe('cómo se dice', () => {
  const i18n = inicializarI18n();
  const decir = (lectura: string, idioma: string) =>
    textoDeLectura(i18n.getFixedT(idioma), lectura);

  it('con el nombre de los libros, en los dos idiomas', () => {
    expect(decir('GEN 1-3|MAT 1', 'es')).toBe('Génesis 1–3 · Mateo 1');
    expect(decir('GEN 1-3|MAT 1', 'en')).toBe('Genesis 1–3 · Matthew 1');
  });

  it('un salmo solo es «Salmo 23», y varios, «Salmos 1–3»', () => {
    expect(decir('PSA 23', 'es')).toBe('Salmo 23');
    expect(decir('PSA 1-3', 'es')).toBe('Salmos 1–3');
  });
});

describe('cuánto se tarda', () => {
  it('se cuenta por palabras y no por capítulos', () => {
    expect(minutosDeLectura('PSA 119')).toBeGreaterThan(minutosDeLectura('PSA 120-125'));
  });

  it('hasta veinte se dice justo, y de ahí en adelante, de cinco en cinco', () => {
    expect([0.2, 3.4, 12.4, 19.4, 21, 23, 47].map(redondearMinutos)).toEqual([
      1, 3, 12, 19, 20, 25, 45,
    ]);
  });

  it('la Biblia entera en un año son unos diez minutos al día', () => {
    const todos = [...PESOS].flatMap(([libro, pesos]) => pesos.map((_, i) => `${libro} ${i + 1}`));
    expect(minutosDe(todos) / 365).toBeGreaterThan(8);
    expect(minutosDe(todos) / 365).toBeLessThan(12);
  });

  it('lo de una lectura es la suma de lo que se dice de cada uno de sus capítulos', () => {
    // Se ven los dos números a la vez: tres capítulos de 4, 4 y 5 no pueden ser 12.
    for (const lectura of ['MAT 1-4', 'PSA 1-5', 'GEN 1-3', 'RUT 1-4']) {
      const uno = capitulosDe(lectura).map((clave) => minutosUnoAUno([clave]));
      const suma = uno.reduce((a, b) => a + b, 0);
      expect(minutosDeLectura(lectura)).toBe(redondearMinutos(suma));
      expect(suma).toBeLessThanOrEqual(20);
      expect(minutosDeLectura(lectura)).toBe(suma);
    }
  });

  it('desde una hora se cuenta en horas, de media en media', () => {
    const t = inicializarI18n().getFixedT('es');
    expect([8, 55, 60, 90, 130, 185].map((cuantos) => tiempoEnCorto(t, cuantos))).toEqual([
      '8 min',
      '55 min',
      '1 h',
      '1 h y media',
      '2 h',
      '3 h',
    ]);
    expect([1, 8, 60, 90, 185].map((cuantos) => tiempoEnFrase(t, cuantos))).toEqual([
      'Alrededor de 1 minuto',
      'Unos 8 minutos',
      'Alrededor de 1 hora',
      'Alrededor de 1 hora y media',
      'Unas 3 horas',
    ]);
  });

  it('de media, lo de todas entre cuántas son', () => {
    expect(minutosDeMedia(['GEN 1', 'GEN 1'])).toBe(minutosDeLectura('GEN 1'));
    expect(minutosDeMedia([])).toBe(0);
  });
});
