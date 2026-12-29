// Guardar el versículo del día entre los favoritos, desde Inicio.
import { act, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';

import { renderizar } from '@shared/testing/renderizar';

import { useGuardarElDelDia, type GuardarElDelDia } from '../hooks/useGuardarElDelDia';
import type { VersiculoDelDia } from '../hooks/useVersiculoDelDia';
import { conCuenta, cuenta, lasMarcas, unFavorito } from './pestanaBiblia';

jest.mock('@shared/services/supabase/rest', () => jest.requireActual('./servidorDeBiblias'));

const DEL_DIA: VersiculoDelDia = {
  texto: 'Versículo de prueba.',
  cita: 'Rut 3:4-6',
  atribucion: 'Traducción t1',
  lugar: { traduccionId: 't1', libro: 'RUT', capitulo: 3 },
  versiculo: 4,
  hasta: 6,
};
let ahora: GuardarElDelDia;
function Sonda({ versiculo }: { readonly versiculo: VersiculoDelDia | null }) {
  ahora = useGuardarElDelDia(versiculo);
  return <Text>{String(ahora.guardado)}</Text>;
}
const montar = (versiculo: VersiculoDelDia | null = DEL_DIA) =>
  renderizar(conCuenta(<Sonda versiculo={versiculo} />));
const queda = (guardado: boolean) => screen.findByText(String(guardado));
const alternar = () => act(async () => ahora.alternar());
const guardados = async () =>
  (await lasMarcas().marcadores())
    .filter(({ versiculo }) => versiculo !== null)
    .map(({ versiculo }) => versiculo)
    .sort();

it('si son varios seguidos, se guardan todos, y otro toque los quita', async () => {
  montar();
  await queda(false);
  await alternar();
  await queda(true);
  expect(await guardados()).toEqual([4, 5, 6]);

  await alternar();
  await queda(false);
  expect(await guardados()).toEqual([]);
});

it('con alguno ya guardado, solo pone los que faltan', async () => {
  await unFavorito(5);
  montar();
  // Le falta algo: ofrece guardarlo, no quitarlo.
  await queda(false);
  await alternar();
  await queda(true);
  expect(await guardados()).toEqual([4, 5, 6]);
});

it('el que se guardó en otra traducción cuenta, y al quitarlo se quita', async () => {
  for (const versiculo of [4, 5, 6]) await unFavorito(versiculo, { traduccionId: 't2' });
  montar();
  await queda(true);
  await alternar();
  await queda(false);
  expect(await guardados()).toEqual([]);
});

it('sin versículo no hay nada que guardar', async () => {
  montar(null);
  await act(async () => undefined);
  await alternar();
  expect(ahora.guardado).toBeNull();
  expect(await guardados()).toEqual([]);
});

it('si no se puede guardar, lo dice; y al irse a otra parte deja de decirlo', async () => {
  montar();
  await queda(false);
  jest
    .spyOn(cuenta.sincronizacion.motor, 'registrarCambioLocal')
    .mockRejectedValue(new Error('sin sitio'));
  await alternar();
  await waitFor(() => expect(ahora.fallo).toBe('errores.cambio'));
  expect(ahora.guardado).toBe(false);
  act(() => ahora.olvidarFallo());
  await waitFor(() => expect(ahora.fallo).toBeNull());
});
