// Las pantallas en tamaños que no son un teléfono, barridas de una vez.
//
// La función que decide la adaptación se prueba sola en `dimensiones.test.ts`.
// Esto comprueba lo otro, que es distinto y no menos importante: que las
// pantallas de verdad la usan. Una regla responsiva impecable que solo
// aplique `PantallaBase` no sirve de nada si una pantalla se pinta por su
// cuenta, y ese es el fallo que se cuela sin que nadie lo vea hasta que
// alguien abre la aplicación en una tableta.
//
// Lo que no se puede medir aquí —cómo queda de verdad en un iPad, si el
// teclado tapa el campo, si un plegable reordena al abrirse— hay que probarlo
// en un dispositivo. El Documento 14 lo pide y sigue pendiente. Esto cubre lo
// que sí se puede saber antes.
import { screen } from '@testing-library/react-native';
import { useWindowDimensions } from 'react-native';

import { useEstadoSesion } from '@shared/state/estadoSesion';
import { estiloPlano } from '@shared/testing/accesibilidad';
import { ANCHO_MAXIMO_LECTURA, medidaDe } from '@shared/theme/dimensiones';

import { montarPantalla, PANTALLAS } from './todasLasPantallas';

jest.mock('@shared/services/supabase/rest', () => ({
  crearClienteRest: () => ({
    peticion: async () => ({ estado: 200, filas: [], codigo: null }),
    comoError: () => new Error('sin red'),
  }),
}));

// `useWindowDimensions` lee de la ventana real, que en las pruebas es siempre
// la misma. Sustituirlo es la única forma de montar una pantalla como si
// estuviera en una tableta.
jest.mock('react-native/Libraries/Utilities/useWindowDimensions');
const mockDimensiones = jest.mocked(useWindowDimensions);

/** Los tres casos que el Documento 14 nombra y que aquí se pueden montar. */
const TAMANOS = [
  ['iPhone SE', 320, 568],
  ['iPad tumbado', 1194, 834],
  ['teléfono tumbado', 844, 390],
] as const;

beforeEach(() => {
  useEstadoSesion
    .getState()
    .abrirSesion({ id: 'usuario-1', correo: 'ana@ejemplo.invalid' }, 'dispositivo-1');
});

afterAll(() => useEstadoSesion.getState().cerrarSesion());

/**
 * Todos los valores que el árbol pone para una propiedad de estilo.
 *
 * El tope de ancho, el margen y el centrado son una sola medida: cuánto se
 * deja libre a cada lado.
 */
function valoresDeEstilo(nodo: unknown, propiedad: string): unknown[] {
  const encontrados: unknown[] = [];

  const recorrer = (elemento: {
    props?: Record<string, unknown>;
    children?: readonly unknown[];
  }): void => {
    // El de lo que se desplaza va aparte, y en las pruebas no llega a ningún `style`.
    for (const estilo of [elemento.props?.style, elemento.props?.contentContainerStyle]) {
      const valor = estiloPlano(estilo)[propiedad];
      if (valor !== undefined) encontrados.push(valor);
    }
    for (const hijo of elemento.children ?? []) {
      if (typeof hijo === 'object' && hijo !== null) {
        recorrer(hijo as Parameters<typeof recorrer>[0]);
      }
    }
  };

  if (typeof nodo === 'object' && nodo !== null) recorrer(nodo as Parameters<typeof recorrer>[0]);
  return encontrados;
}

describe.each(PANTALLAS)('%s', (_nombre, Componente) => {
  it.each(TAMANOS)('en %s deja a los lados lo que toca', async (_donde, ancho, alto) => {
    mockDimensiones.mockReturnValue({ width: ancho, height: alto, scale: 2, fontScale: 1 });
    await montarPantalla(Componente);

    const { lateral } = medidaDe(ancho, alto);
    const laterales = valoresDeEstilo(screen.UNSAFE_root, 'paddingHorizontal');
    // Una pantalla que se pintara por su cuenta no lo tendría, y caería aquí.
    // Y con ese hueco, lo que queda en medio se puede leer.
    expect(laterales).toContain(lateral);
    expect(ancho - lateral * 2).toBeLessThanOrEqual(ANCHO_MAXIMO_LECTURA);
  });
});
