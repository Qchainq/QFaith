// Con la letra del teléfono grande nada se corta, se parte ni se tapa.
import { screen } from '@testing-library/react-native';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { renderizar } from '@shared/testing/renderizar';
import { tipografia } from '@shared/theme/tokens';

import { Boton } from '../Boton';
import { PantallaBase } from '../PantallaBase';
import { Pareja } from '../Pareja';
import { letraMaximaDe, Texto, type NivelTexto } from '../Texto';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions');
const conLetra = (fontScale: number, width = 390): void =>
  void jest
    .mocked(useWindowDimensions)
    .mockReturnValue({ width, height: 844, scale: 3, fontScale });

it('lo que se lee crece hasta el doble; un titular, hasta donde caben sus palabras', () => {
  const niveles = Object.keys(tipografia.escala) as NivelTexto[];
  const tope = Object.fromEntries(niveles.map((nivel) => [nivel, letraMaximaDe(nivel)]));
  const titulares = ['portada', 'tituloPrincipal', 'tituloSecundario'];
  for (const nivel of niveles) {
    if (!titulares.includes(nivel)) expect([nivel, tope[nivel]]).toEqual([nivel, 2]);
  }

  // Y aun así, lo que es más grande sin tocar nada lo sigue siendo.
  const alMaximo = titulares.map(
    (nivel) => tipografia.escala[nivel as NivelTexto].tamano * (tope[nivel] ?? 0),
  );
  expect(alMaximo).toEqual([...alMaximo].sort((uno, otro) => otro - uno));
  expect(alMaximo.at(-1)).toBeGreaterThan(tipografia.escala.texto.tamano * 2);
});

it('el tope llega a lo que se pinta, y se puede bajar donde hay menos sitio', () => {
  conLetra(1);
  renderizar(
    <View>
      <Texto nivel="portada">Bienvenida</Texto>
      <Texto maxFontSizeMultiplier={1.1}>Inicio</Texto>
    </View>,
  );
  expect(screen.getByText('Bienvenida').props.maxFontSizeMultiplier).toBe(letraMaximaDe('portada'));
  expect(screen.getByText('Inicio').props.maxFontSizeMultiplier).toBe(1.1);
});

describe('dos botones que valen lo mismo', () => {
  const direccion = (): string | undefined => {
    renderizar(
      <Pareja>
        <Boton etiqueta="Respondida" onPress={jest.fn()} />
        <Boton etiqueta="Anotar" onPress={jest.fn()} />
      </Pareja>,
    );
    expect(screen.getAllByRole('button')).toHaveLength(2);
    return screen
      .UNSAFE_getAllByType(View)
      .map(({ props }) => StyleSheet.flatten(props.style)?.flexDirection)
      .find((una) => una === 'column' || una === 'row');
  };

  it('van en una línea', () => {
    conLetra(1);
    expect(direccion()).toBe('row');
  });

  it('y con la letra grande, uno debajo del otro', () => {
    conLetra(1.6);
    expect(direccion()).toBe('column');
  });
});

describe('el título de un formulario', () => {
  /** Si comparte renglón con «Guardar». */
  const alLado = (): boolean => {
    renderizar(
      <PantallaBase
        titulo="Nota de sermón"
        forma="formulario"
        alVolver={jest.fn()}
        guardar={{ etiqueta: 'Guardar', alPulsar: jest.fn() }}
      />,
    );
    const titulo = screen.getByRole('header', { name: 'Nota de sermón' });
    let arriba = titulo.parent;
    while (arriba !== null && StyleSheet.flatten(arriba.props.style)?.flexDirection !== 'row') {
      arriba = arriba.parent;
    }
    return arriba !== null;
  };

  it.each([
    ['en un teléfono normal va al lado de «Guardar»', 1, 390, true],
    ['con la letra grande baja a su propio renglón', 1.6, 390, false],
    ['y en uno estrecho también', 1, 320, false],
    ['en una tableta cabe aunque la letra sea grande', 1.6, 820, true],
  ])('%s', (_, letra, ancho, junto) => {
    conLetra(letra, ancho);
    expect(alLado()).toBe(junto);
  });
});
