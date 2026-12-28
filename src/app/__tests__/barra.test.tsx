// La barra de pestañas, en su sitio y legible.
//
// El fallo que esto vigila solo se veía en un teléfono: allí ganaban los
// `start: 0` y `end: 0` de React Navigation, y la barra iba de borde a borde.
import { fireEvent, screen } from '@testing-library/react-native';
import * as AlmacenSeguro from 'expo-secure-store';
import { Platform, StyleSheet, type ViewStyle } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';

import { guardarCuentaLocal } from '@shared/services/auth/cuentaLocal';
import { bloquear, inicializarCuenta } from '@shared/services/keys/servicioClaves';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';
import { BARRA_PESTANAS } from '@shared/theme/dimensiones';
import { coloresClaro } from '@shared/theme/tokens';

import { Arranque } from '../Arranque';

const mockUsuario = { id: 'usuario-1', correo: 'ana@ejemplo.invalid' };

jest.mock('@shared/services/auth/servicioAutenticacion', () => ({
  sesionActual: async () => mockUsuario,
  comprobarSesion: async () => ({ tipo: 'sinRespuesta' }),
  tokenAcceso: async () => null,
  cerrarSesion: async () => undefined,
}));

const estiloDe = (nodo: ReactTestInstance): ViewStyle =>
  StyleSheet.flatten(nodo.props.style as ViewStyle) ?? {};

/** De la pestaña hacia fuera, hasta lo que flota. */
function barra(): ReactTestInstance {
  let nodo: ReactTestInstance | null = screen.getByRole('button', { name: /^Biblia/ });
  while (nodo !== null && estiloDe(nodo).height !== BARRA_PESTANAS.alto) nodo = nodo.parent;
  if (nodo === null) throw new Error('No se encuentra la barra');
  return nodo;
}

const colores = (nodo: ReactTestInstance): unknown[] =>
  nodo.findAll((n) => typeof n.type === 'string').map((n) => estiloDe(n).backgroundColor);

beforeEach(async () => {
  (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen.clear();
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('sin red'));

  const material = await inicializarCuenta({ usuarioId: mockUsuario.id, llave: llaveDePrueba() });
  await guardarCuentaLocal({
    usuario: mockUsuario,
    dispositivoId: 'dispositivo-1',
    sobres: material.sobresClaves,
    sobrePorSubir: null,
    correoPorCambiar: null,
  });
  bloquear();
  useEstadoSesion.setState({ fase: 'comprobando', usuario: null, dispositivoId: null });
});

afterEach(() => jest.restoreAllMocks());

async function entrar(): Promise<void> {
  renderizar(<Arranque />);
  fireEvent.press(await screen.findByRole('button', { name: 'Desbloquear' }));
  await screen.findByRole('button', { name: 'Diario espiritual' });
}

it('se separa de los dos bordes también en un teléfono', async () => {
  await entrar();

  const estilo = estiloDe(barra());
  expect(estilo.start).toBe(BARRA_PESTANAS.margenLateral);
  expect(estilo.end).toBe(BARRA_PESTANAS.margenLateral);
  expect(estilo.elevation).toBe(0);
});

it.each([
  ['android', coloresClaro.cristalBarraNitido],
  ['ios', coloresClaro.cristalBarra],
] as const)('en %s lleva el cristal que le toca', async (sistema, cristal) => {
  jest.replaceProperty(Platform, 'OS', sistema);
  await entrar();

  expect(colores(barra())).toContain(cristal);
});
