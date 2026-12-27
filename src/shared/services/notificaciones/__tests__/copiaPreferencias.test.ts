// De esta copia depende que un recordatorio puesto sin red se programe. Y que
// el de una persona no siga las preferencias de otra.
import * as AlmacenSeguro from 'expo-secure-store';

import { guardarPreferencias, leerPreferencias } from '../copiaPreferencias';
import { PREFERENCIAS_POR_DEFECTO } from '../servicioNotificaciones';

const almacen = (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen;
const ELEGIDAS = { ...PREFERENCIAS_POR_DEFECTO, activas: true, detalle: 'area' } as const;

beforeEach(() => almacen.clear());

it('devuelve lo que se guardó', async () => {
  await guardarPreferencias('ana', ELEGIDAS);

  expect(await leerPreferencias('ana')).toEqual(ELEGIDAS);
});

it('las de otra cuenta no valen', async () => {
  await guardarPreferencias('ana', ELEGIDAS);

  expect(await leerPreferencias('luis')).toBeNull();
});

it.each([
  ['no hay nada', undefined],
  ['no es JSON', '{'],
  ['falta algo', JSON.stringify({ usuarioId: 'ana', preferencias: { activas: true } })],
])('si %s, dice que no lo sabe en vez de suponerlo', async (_caso, bruto) => {
  if (bruto !== undefined) almacen.set('qfaith.preferencias_avisos', bruto);

  expect(await leerPreferencias('ana')).toBeNull();
});
