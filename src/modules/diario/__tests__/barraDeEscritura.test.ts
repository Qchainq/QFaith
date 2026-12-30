// La barra de abajo al escribir: con un botón más, quién puede leerlo no siempre cabe.
import { cabeEscrito } from '../components/BarraDeEscritura';

it.each([
  ['en un teléfono normal', 100, 'Solo lo lees tú', 1, true],
  ['con la letra al doble, si hay sitio', 100, 'Solo lo lees tú', 2, true],
  ['en uno estrecho, no', 38, 'Solo lo lees tú', 1, false],
  ['y uno mediano con la letra grande, tampoco', 70, 'Solo lo lees tú', 2, false],
  ['sin sitio ninguno', -10, 'Tú', 1, false],
])('%s', (_, sitio, texto, letra, cabe) => {
  expect(cabeEscrito(sitio, texto, letra)).toBe(cabe);
});
