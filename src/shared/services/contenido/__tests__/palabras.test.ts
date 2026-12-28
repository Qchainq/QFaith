// Cómo se compara lo que se escribe en un buscador con lo que hay escrito.
import { fragmento, palabrasDe, prepararTexto, tienePalabra } from '../palabras';
import { crearRespiro } from '../respiro';

const leido = (trozos: ReturnType<typeof fragmento>): string =>
  trozos.map(({ texto, buscado }) => (buscado ? `[${texto}]` : texto)).join('');

describe('las palabras de un texto', () => {
  it.each([
    ['¡Perdón, Señor!', ['perdon', 'senor']],
    ['Juan 3:16-18', ['juan', '3', '16', '18']],
    ['«paz» —dijo— “calma”…', ['paz', 'dijo', 'calma']],
    // Una tilde puede llegar suelta, detrás de su letra.
    ['corazo\u0301n', ['corazon']],
    ['ἀγάπη שלום', ['αγαπη', 'שלום']],
    ['gracias🙂 hoy', ['gracias🙂', 'hoy']],
    ['  \n ', []],
  ])('%s', (texto, palabras) => {
    expect(palabrasDe(texto)).toEqual(palabras);
  });

  it('se encuentra por el principio de cualquier palabra, y no por el medio', () => {
    const preparado = prepararTexto('Aprender a perdonar');
    expect(tienePalabra(preparado, 'perd')).toBe(true);
    expect(tienePalabra(preparado, 'aprender')).toBe(true);
    expect(tienePalabra(preparado, 'donar')).toBe(false);
    expect(tienePalabra(prepararTexto(''), 'a')).toBe(false);
  });
});

describe('el trozo que se enseña', () => {
  it('señala la palabra entera, con sus tildes, y no el signo de al lado', () => {
    expect(leido(fragmento('Pedí perdón, y perdoné.', ['perdon']))).toBe(
      'Pedí [perdón], y [perdoné].',
    );
  });

  it('empieza cerca de lo encontrado, sin partir palabras', () => {
    const texto = `${'uno dos tres '.repeat(20)}hallazgo ${'cuatro cinco '.repeat(20)}`;
    const visto = leido(fragmento(texto, ['hallazgo'], 100));

    expect(visto).toMatch(/^…(uno|dos|tres) .*\[hallazgo\] .*(cuatro|cinco)…$/);
    expect(visto.replace(/[[\]…]/g, '').length).toBeLessThanOrEqual(100);
    // Lo de antes son unas pocas palabras, y no la mitad de lo que cabe.
    expect(visto.indexOf('[')).toBeLessThanOrEqual(42);
  });

  it('si está al principio, no se come lo de delante', () => {
    expect(leido(fragmento('Hoy di las gracias', ['gracias']))).toBe('Hoy di las [gracias]');
  });

  it('sin coincidencias es el principio, en una línea', () => {
    expect(leido(fragmento('Una\n\n cosa  más larga', ['nada'], 12))).toBe('Una cosa más…');
    expect(fragmento('', ['nada'])).toEqual([]);
  });

  it('una palabra que no cabe se corta igualmente', () => {
    expect(leido(fragmento('a'.repeat(50), ['zz'], 10))).toBe(`${'a'.repeat(10)}…`);
  });
});

describe('el respiro', () => {
  afterEach(() => jest.useRealTimers());

  it('solo cede el turno si ya se lleva un rato, y vuelve a contar', async () => {
    jest.useFakeTimers({ now: 0 });
    const respirar = crearRespiro(12);
    let pasos = 0;
    const paso = () => void respirar().then(() => (pasos += 1));

    paso();
    await Promise.resolve();
    await Promise.resolve();
    expect(pasos).toBe(1);

    jest.setSystemTime(12);
    paso();
    await Promise.resolve();
    await Promise.resolve();
    expect(pasos).toBe(1);
    await jest.advanceTimersByTimeAsync(0);
    expect(pasos).toBe(2);

    paso();
    await Promise.resolve();
    await Promise.resolve();
    expect(pasos).toBe(3);
  });
});
