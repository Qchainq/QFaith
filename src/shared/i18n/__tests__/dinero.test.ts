import {
  cifraAlEscribir,
  escribirDinero,
  escribirEnCorto,
  leerCifra,
  leerCifraSuelta,
  MONEDAS,
  VALOR_MAXIMO,
} from '../dinero';

/** Tecla a tecla, como en el campo. */
const teclear = (teclas: string, moneda: 'COP' | 'EUR' | 'MXN', idioma: string): string =>
  [...teclas].reduce(
    (antes, tecla) =>
      cifraAlEscribir(tecla === '<' ? antes.slice(0, -1) : antes + tecla, moneda, idioma),
    '',
  );

describe('cómo se escribe', () => {
  it.each([
    [45_000, 'COP', 'es', '$45.000'],
    [45_000, 'COP', 'en', '$45,000'],
    [-1_250_000, 'COP', 'es', '−$1.250.000'],
    [0, 'COP', 'es', '$0'],
    [999, 'COP', 'es', '$999'],
    [123_450, 'MXN', 'es', '$1,234.50'],
    [123_400, 'MXN', 'es', '$1,234'],
    [123_450, 'EUR', 'es', '€1.234,50'],
    [5, 'EUR', 'es', '€0,05'],
    [4500, 'PEN', 'es', 'S/\u00a045'],
    [4500, 'BOB', 'es', 'Bs\u00a045'],
  ] as const)('%d en %s (%s) es %s', (valor, moneda, idioma, escrito) => {
    expect(escribirDinero(valor, moneda, idioma)).toBe(escrito);
  });

  it('dice la moneda, y lo que entra lleva su signo', () => {
    expect(escribirDinero(45_000, 'COP', 'es', { conCodigo: true })).toBe('$45.000\u00a0COP');
    expect(escribirDinero(45_000, 'COP', 'es', { conSigno: true })).toBe('+$45.000');
    expect(escribirDinero(0, 'COP', 'es', { conSigno: true })).toBe('$0');
  });

  it.each([
    [850, '850'],
    [850_000, '850\u00a0mil'],
    [1_200_000, '1,2\u00a0M'],
    [999_999, '1\u00a0M'],
    [12_000_000, '12\u00a0M'],
    [-1500, '−1,5\u00a0mil'],
  ])('en corto, %d es %s', (valor, escrito) => {
    expect(escribirEnCorto(valor, 'COP', 'es')).toBe(escrito);
  });
});

describe('lo que se teclea', () => {
  it.each([
    ['45000', 'COP', 'es', '45.000'],
    ['450000<', 'COP', 'es', '45.000'],
    ['45000<<<<<', 'COP', 'es', ''],
    ['007', 'COP', 'es', '7'],
    ['45.000', 'COP', 'es', '45.000'],
    ['123456<', 'EUR', 'es', '12.345'],
    // Con el separador que traiga el teclado.
    ['1234,5', 'EUR', 'es', '1.234,5'],
    ['1234.5', 'EUR', 'es', '1.234,5'],
    ['1234.567', 'EUR', 'es', '1.234,56'],
    ['12,5', 'MXN', 'es', '12.5'],
    [',5', 'EUR', 'es', '0,5'],
  ] as const)('%s en %s (%s) queda %s', (teclas, moneda, idioma, escrito) => {
    expect(teclear(teclas, moneda, idioma)).toBe(escrito);
  });

  it('y vuelve a ser el mismo número', () => {
    for (const moneda of MONEDAS) {
      for (const idioma of ['es', 'en']) {
        for (const valor of [1, 50, 999, 1000, 45_000, 123_456_789]) {
          const escrito = cifraAlEscribir(
            escribirDinero(valor, moneda, idioma).replace(/^[^\d]*/, ''),
            moneda,
            idioma,
          );
          expect([moneda, leerCifra(escrito, moneda, idioma)]).toEqual([moneda, valor]);
        }
      }
    }
  });

  it('vacío no es cero, y lo que no cabe no se da por bueno', () => {
    expect(leerCifra('', 'COP', 'es')).toBeNull();
    expect(leerCifra('0', 'COP', 'es')).toBe(0);
    expect(leerCifra(String(VALOR_MAXIMO), 'COP', 'es')).toBe(VALOR_MAXIMO);
    expect(leerCifra(`${VALOR_MAXIMO}0`, 'COP', 'es')).toBeNull();
  });
});

describe('lo que viene de fuera', () => {
  it.each([
    ['45.000', 'COP', 45_000],
    ['45,000', 'COP', 45_000],
    ['$ 1.250.000', 'COP', 1_250_000],
    ['45.000,00', 'COP', 45_000],
    ['45,000.00', 'COP', 45_000],
    ['1.234,5', 'EUR', 123_450],
    ['1,234.56', 'MXN', 123_456],
    ['12.5', 'MXN', 1250],
    ['45000.', 'COP', 45_000],
    ['nada', 'COP', null],
  ] as const)('%s en %s son %s', (escrita, moneda, valor) => {
    expect(leerCifraSuelta(escrita, moneda)).toBe(valor);
  });
});
