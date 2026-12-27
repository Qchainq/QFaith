// Las pruebas corren en hora de Bogotá (jest.config.js): en UTC, el día del
// instante y el del teléfono serían el mismo y ninguna notaría la diferencia.
import { diaDe, fechaLegible } from '../fechas';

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
