// Cuántos accesos caben en una línea sin cortar su nombre.
import { columnasDeAccesos } from '../components/Accesos';

it.each([
  ['un iPhone corriente', 350, 1, 3],
  ['uno estrecho', 288, 1, 3],
  ['con la letra algo más grande', 350, 1.3, 3],
  ['con la letra grande', 350, 1.6, 2],
  ['estrecho y con la letra más grande', 288, 1.3, 2],
  ['una tableta con la letra grande', 640, 1.6, 3],
  // La letra pequeña no hace que quepa lo que no cabe.
  ['con la letra pequeña', 240, 0.8, 2],
])('%s', (_, ancho, letra, columnas) => {
  expect(columnasDeAccesos(ancho, letra)).toBe(columnas);
});
