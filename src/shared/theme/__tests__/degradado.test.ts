// El color del fondo a cualquier altura.
import { colorDelFondo, type DegradadoDeFondo } from '../degradado';

const FONDO: DegradadoDeFondo = ['#000000', '#646464', '#C8C8C8'];

describe('colorDelFondo', () => {
  it.each([
    [0, 0],
    [0.21, 50],
    [0.42, 100],
    [0.71, 150],
    [1, 200],
  ])('a %s de la altura es el que se ve ahí', (parte, gris) => {
    expect(colorDelFondo(FONDO, parte)).toBe(`rgba(${gris}, ${gris}, ${gris}, 1)`);
  });

  it('fuera de la pantalla se queda en el del borde', () => {
    expect(colorDelFondo(FONDO, -3)).toBe('rgba(0, 0, 0, 1)');
    expect(colorDelFondo(FONDO, 9)).toBe('rgba(200, 200, 200, 1)');
  });

  it('transparente conserva el color: si no, se desvanecería pasando por gris', () => {
    expect(colorDelFondo(FONDO, 0.42, 0)).toBe('rgba(100, 100, 100, 0)');
  });

  it('con un color que no entiende, pinta ese mismo', () => {
    expect(colorDelFondo(['rebeccapurple', '#646464', '#C8C8C8'], 0.1)).toBe('rebeccapurple');
  });
});
