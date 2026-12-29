// El tema decide los colores de toda la aplicación. Se comprueba que el modo
// oscuro no es una inversión del claro, sino una paleta propia (Documento 3).
import { act, render, screen } from '@testing-library/react-native';
import { Text, useColorScheme } from 'react-native';

import { useEstadoApariencia } from '@shared/state/estadoApariencia';
import { renderizar } from '@shared/testing/renderizar';

import { ProveedorTema, useTema } from '../ProveedorTema';
import { coloresClaro, coloresOscuro } from '../tokens';

jest.mock('react-native/Libraries/Utilities/useColorScheme');

function Sonda() {
  const tema = useTema();
  return <Text>{`${tema.esOscuro ? 'oscuro' : 'claro'}|${tema.colores.fondo}`}</Text>;
}

/**
 * En ejecución, `useColorScheme` devuelve `null` cuando el sistema no expone
 * preferencia, pero su tipo público solo declara «claro» u «oscuro». Se
 * fuerza aquí para poder probar ese caso real, que es justo el que decide si
 * la aplicación arranca con una paleta o sin ninguna.
 */
function simularEsquema(esquema: 'light' | 'dark' | null): void {
  (useColorScheme as unknown as jest.Mock).mockReturnValue(esquema);
}

describe('resolución del esquema', () => {
  it('usa la paleta clara cuando el sistema está en claro', () => {
    simularEsquema('light');
    renderizar(<Sonda />);

    expect(screen.getByText(`claro|${coloresClaro.fondo}`)).toBeTruthy();
  });

  it('usa la paleta oscura cuando el sistema está en oscuro', () => {
    simularEsquema('dark');
    renderizar(<Sonda />);

    expect(screen.getByText(`oscuro|${coloresOscuro.fondo}`)).toBeTruthy();
  });

  it('sin preferencia del sistema cae en el modo claro', () => {
    simularEsquema(null);
    renderizar(<Sonda />);

    expect(screen.getByText(`claro|${coloresClaro.fondo}`)).toBeTruthy();
  });
});

describe('lo que elige la persona manda sobre el sistema', () => {
  const elegir = (tema: 'system' | 'light' | 'dark') =>
    act(() => useEstadoApariencia.getState().elegirTema(tema));
  afterEach(() => elegir('system'));

  it.each([
    ['dark', 'light', 'oscuro'],
    ['light', 'dark', 'claro'],
  ] as const)('eligió %s con el teléfono en %s', (elegido, sistema, resultado) => {
    simularEsquema(sistema);
    elegir(elegido);
    renderizar(<Sonda />);

    expect(screen.getByText(new RegExp(`^${resultado}`))).toBeTruthy();
  });

  it('cambia sin reabrir, y al volver al del sistema se le vuelve a seguir', () => {
    simularEsquema('light');
    renderizar(<Sonda />);
    elegir('dark');
    expect(screen.getByText(/^oscuro/)).toBeTruthy();
    elegir('system');
    expect(screen.getByText(/^claro/)).toBeTruthy();
  });
});

describe('el modo oscuro se diseña aparte', () => {
  it('no es una simple inversión: las tarjetas, los acentos y las cabeceras son propios', () => {
    expect(coloresOscuro.fondoElevado).not.toBe(coloresClaro.fondoElevado);
    expect(coloresOscuro.acento).not.toBe(coloresClaro.acento);
    expect(coloresOscuro.espiritual).not.toBe(coloresClaro.espiritual);
    for (const tono of ['marino', 'azul', 'oliva', 'arcilla', 'dorado'] as const) {
      expect(coloresOscuro.tonos[tono].cabecera).not.toBe(coloresClaro.tonos[tono].cabecera);
    }
  });

  it('solo deja ver lo de detrás la barra, que es lo que pasa por encima de algo', () => {
    [coloresClaro, coloresOscuro].forEach((colores) => {
      expect(colores.barra).toMatch(/^rgba/);
      expect([colores.fondoElevado, colores.hoja, colores.campo].join()).not.toMatch(/rgba/);
    });
  });
});

describe('uso fuera del proveedor', () => {
  it('avisa en lugar de devolver un tema a medias', () => {
    // Sin proveedor no hay tokens, y devolver valores por defecto escondería
    // el error hasta que apareciera un color equivocado en pantalla.
    expect(() => render(<Sonda />)).toThrow(/ProveedorTema/);
  });
});

describe('el proveedor entrega el resto de tokens', () => {
  it('expone espaciado, radios, tipografía, movimiento y cristal', () => {
    function SondaTokens() {
      const tema = useTema();
      return (
        <Text>
          {[
            tema.espaciado.md,
            tema.radios.lg,
            tema.tipografia.familias.texto,
            tema.movimiento.duracion.normal,
            tema.cristal.intensidadDesenfoque,
          ].join('/')}
        </Text>
      );
    }

    simularEsquema('light');
    render(
      <ProveedorTema>
        <SondaTokens />
      </ProveedorTema>,
    );

    expect(screen.getByText('16/24/Inter/260/24')).toBeTruthy();
  });
});
