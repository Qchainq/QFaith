// Accesibilidad de las pantallas, barrida de una vez.
//
// El Documento 14 pide etiquetas para lectores de pantalla, áreas táctiles
// suficientes y estados que no dependan solo del color. Comprobarlo pantalla a
// pantalla se olvida en cuanto se añade una; barrerlas todas desde un sitio no.
//
// Lo que no se puede medir aquí —contraste, orden de navegación real, cómo
// suena en VoiceOver— tiene sus propias pruebas o hay que probarlo en un
// dispositivo. Esto cubre lo que sí es medible, que es más de lo que suele
// comprobarse.
import { screen } from '@testing-library/react-native';

import { useEstadoSesion } from '@shared/state/estadoSesion';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';

import { montarPantalla, PANTALLAS, titulos } from './todasLasPantallas';

jest.mock('@shared/services/supabase/rest', () => ({
  crearClienteRest: () => ({
    peticion: async () => ({ estado: 200, filas: [], codigo: null }),
    comoError: () => new Error('sin red'),
  }),
}));

beforeEach(() => {
  useEstadoSesion
    .getState()
    .abrirSesion({ id: 'usuario-1', correo: 'ana@ejemplo.invalid' }, 'dispositivo-1');
});

/**
 * Cuántos elementos interactivos encuentra el barrido en total.
 *
 * Existe porque todo lo de abajo comprueba listas de incumplimientos, y una
 * lista vacía pasa igual cuando no hay nada que revisar que cuando está todo
 * bien. Si el detector dejara de reconocer los botones —un cambio en React
 * Native, un componente nuevo—, seguiría todo en verde sin mirar nada.
 */
let encontrados = 0;

afterAll(() => {
  useEstadoSesion.getState().cerrarSesion();
  expect(encontrados).toBeGreaterThan(PANTALLAS.length * 2);
});

describe.each(PANTALLAS)('%s', (_nombre, Componente) => {
  it('se puede usar con un lector de pantalla y con un dedo cualquiera', async () => {
    await montarPantalla(Componente);
    const interactivos = interactivosDe(screen.UNSAFE_root);
    encontrados += interactivos.length;

    expect({
      // Un botón sin nombre lo anuncia VoiceOver como «botón» y nada más.
      sinNombre: sinNombre(interactivos).map((uno) => uno.rol),
      // Sin papel no dice que se pueda pulsar, y navegando por gestos se salta.
      sinPapel: sinRol(interactivos).map((uno) => uno.nombre),
      // 44 puntos: el mínimo de las guías de Apple y el de WCAG 2.5.5.
      pequenos: demasiadoPequenos(interactivos).map((uno) => uno.nombre),
    }).toEqual({ sinNombre: [], sinPapel: [], pequenos: [] });
    // Lo primero que se anuncia al entrar: sin eso no se sabe dónde se está.
    const { accessibilityLabel, children } = titulos()[0]!.props;
    expect(accessibilityLabel ?? children).toBeTruthy();
  });
});
