// Las pruebas corren en hora de Bogotá (jest.config.js): en UTC, el día del
// instante y el del teléfono serían el mismo y ninguna notaría la diferencia.
import {
  diaDe,
  diaDeLaSemanaEnFrase,
  diaDeLaSemanaLegible,
  diaDesdeHoy,
  diaEnFrase,
  diaYMesCorto,
  fechaBreve,
  fechaLegible,
  mesCorto,
  nombreDelDia,
} from '../fechas';

describe('diaDe', () => {
  it('un día elegido es el mismo en cualquier parte', () => {
    expect(diaDe('2026-12-27')).toBe('2026-12-27');
  });

  it('un instante cae en el día del teléfono, no en el de Londres', () => {
    // Las nueve y media de la noche del 31 en Bogotá.
    expect(diaDe('2027-01-01T02:30:00.000Z')).toBe('2026-12-31');
    expect(diaDe('2026-03-05T15:00:00+00:00')).toBe('2026-03-05');
  });

  it('lo que no es una fecha se queda como está', () => {
    expect(diaDe('Todavía no')).toBe('Todavía no');
  });
});

describe('fechaLegible', () => {
  it('se escribe como se diría, en el idioma de la persona', () => {
    expect(fechaLegible('2026-12-27', 'es')).toBe('27 de diciembre de 2026');
    expect(fechaLegible('2026-12-27', 'en')).toBe('December 27, 2026');
  });

  it('de un instante dice el día del teléfono', () => {
    expect(fechaLegible('2027-01-01T02:30:00.000Z', 'es')).toBe('31 de diciembre de 2026');
  });

  it('lo que no entiende lo enseña tal cual', () => {
    expect(fechaLegible('pronto', 'es')).toBe('pronto');
  });
});

describe('diaDeLaSemanaLegible', () => {
  it('encabeza una línea, así que empieza en mayúscula', () => {
    expect(diaDeLaSemanaLegible('2026-12-27', 'es')).toBe('Domingo, 27 de diciembre');
    expect(diaDeLaSemanaLegible('2026-12-27', 'en')).toBe('Sunday, December 27');
    expect(nombreDelDia('2026-12-27', 'es')).toBe('Domingo');
  });

  it('dentro de una frase, en minúscula, menos en inglés', () => {
    expect(diaDeLaSemanaEnFrase('2026-12-27', 'es')).toBe('domingo, 27 de diciembre');
    expect(diaDeLaSemanaEnFrase('2026-12-27', 'en')).toBe('Sunday, December 27');
  });
});

describe('donde cabe poco', () => {
  const HOY = '2026-12-29';

  it('el año solo se dice si es otro', () => {
    expect(fechaBreve('2026-12-27', 'es', HOY)).toBe('27 de diciembre');
    expect(fechaBreve('2025-12-27', 'es', HOY)).toBe('27 dic 2025');
    expect(mesCorto('2026-12-27', 'es', HOY)).toBe('dic');
    expect(mesCorto('2025-12-27', 'es', HOY)).toBe('dic 2025');
    expect(diaYMesCorto('2026-11-30', 'es')).toBe('30 nov');
  });

  it.each([
    ['2026-12-29', { cual: 'hoy' }],
    ['2026-12-30', { cual: 'manana' }],
    ['2026-12-28', { cual: 'ayer' }],
    ['2027-01-04', { cual: 'otro', escrito: 'lunes' }],
    // Dentro de siete días es martes otra vez: su nombre a secas sería el de hoy.
    ['2027-01-05', { cual: 'otro', escrito: '5 ene 2027' }],
    ['2026-12-20', { cual: 'otro', escrito: '20 de diciembre' }],
  ])('%s, visto desde hoy', (dia, visto) => {
    expect(diaDesdeHoy(dia, 'es', HOY)).toEqual(visto);
  });
});

describe('diaEnFrase', () => {
  const HOY = '2026-12-29';

  it.each([
    ['2026-12-29', { cual: 'hoy' }],
    ['2026-12-30', { cual: 'manana' }],
    // Aunque ya sea de otro año: a una semana vista no hay duda de cuál es.
    ['2027-01-05', { cual: 'otro', escrito: '5 de enero' }],
    ['2026-12-20', { cual: 'otro', escrito: '20 de diciembre' }],
    // Tan lejos, sin el año podría ser el de este.
    ['2027-12-20', { cual: 'otro', escrito: '20 de diciembre de 2027' }],
  ])('%s se lee de seguido', (dia, visto) => {
    expect(diaEnFrase(dia, 'es', HOY)).toEqual(visto);
  });
});
