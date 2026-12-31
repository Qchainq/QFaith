// Con la letra del teléfono grande nada se corta, se parte ni se tapa.
import { fireEvent, screen } from '@testing-library/react-native';
import {
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';

import { renderizar } from '@shared/testing/renderizar';
import { tipografia } from '@shared/theme/tokens';

import { Boton } from '../Boton';
import { Calendario } from '../Calendario';
import { Emblema } from '../Emblema';
import { Fila } from '../Fila';
import { HojaInferior } from '../HojaInferior';
import { PantallaBase } from '../PantallaBase';
import { Pareja } from '../Pareja';
import { Seccion } from '../Seccion';
import { Segmentos } from '../Segmentos';
import { letraMaximaDe, letraSinPartir, Texto, type NivelTexto } from '../Texto';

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

it('lo que va al lado del título de una parte baja si con la letra grande no cabe', () => {
  for (const [letra, comoVa] of [
    [1, 'nowrap'],
    [1.6, 'wrap'],
  ] as const) {
    conLetra(letra);
    const { unmount } = renderizar(
      <Seccion titulo="A quién buscar" accion={{ etiqueta: 'Ahora no', alPulsar: jest.fn() }}>
        {null}
      </Seccion>,
    );
    const linea = screen
      .UNSAFE_getAllByType(View)
      .map(({ props }) => StyleSheet.flatten(props.style))
      .find((estilo) => estilo?.justifyContent === 'space-between');
    expect(linea?.flexWrap).toBe(comoVa);
    unmount();
  }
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

describe('lo que flota y no cabe se desplaza por dentro', () => {
  const nada = jest.fn();
  const pantalla = (
    <PantallaBase
      titulo="Ayuda"
      alVolver={nada}
      sinGuardar
      menu={[{ icono: 'papelera', etiqueta: 'Eliminar', alPulsar: nada }]}
      pie={
        <HojaInferior titulo="Hablar con alguien" alCerrar={nada}>
          <Boton etiqueta="Escribir a alguien" onPress={nada} />
        </HojaInferior>
      }
    />
  );
  /** De dentro afuera, cada caja en la que está. */
  const cajas = (nodo: ReactTestInstance | null): ViewStyle[] =>
    nodo === null
      ? []
      : [StyleSheet.flatten(nodo.props.style as ViewStyle) ?? {}, ...cajas(nodo.parent)];
  const seDesplaza = (nodo: ReactTestInstance): boolean =>
    screen
      .UNSAFE_queryAllByType(ScrollView)
      .some((una) => una.findAll((n) => n === nodo).length > 0);

  beforeEach(() => {
    conLetra(2, 320);
    renderizar(pantalla);
  });

  it('en una hoja, todo menos el título y «Cerrar»', () => {
    expect(seDesplaza(screen.getByText('Escribir a alguien'))).toBe(true);
    expect(seDesplaza(screen.getByText('Hablar con alguien'))).toBe(false);
    expect(seDesplaza(screen.getByRole('button', { name: 'Cerrar' }))).toBe(false);
  });

  it('y antes de encogerse ella, cede la cabecera de la pantalla', () => {
    const cabecera = cajas(screen.getByText('Ayuda'));
    expect(cabecera).toContainEqual(expect.objectContaining({ flexShrink: 1, overflow: 'hidden' }));
    // Hasta dejar solo lo que hay detrás de la hora (47) y un respiro.
    expect(cabecera).toContainEqual(expect.objectContaining({ flex: 1, minHeight: 47 + 7 }));
    // Y luego la hoja, que nunca pasa de ahí: también lo que la contiene se encoge.
    const hoja = cajas(screen.getByText('Hablar con alguien'));
    expect(hoja.filter(({ flexShrink }) => flexShrink === 1).length).toBeGreaterThan(1);
  });

  it('el menú de la cabecera, entero, y sin pasar por detrás de la barra', () => {
    fireEvent.press(screen.getByRole('button', { name: 'Más opciones' }));
    const opcion = screen.getByText('Eliminar');
    expect(seDesplaza(opcion)).toBe(true);
    const caja = cajas(opcion).find(({ maxHeight }) => maxHeight !== undefined);
    // Lo de abajo: la franja del sistema (34) y un respiro.
    expect(Number(caja?.top) + Number(caja?.maxHeight)).toBe(844 - 34 - 8);
  });

  it('en la pregunta de antes de salir, todo menos la pregunta', () => {
    fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(seDesplaza(screen.getByText('¿Salir sin guardar?'))).toBe(false);
    for (const name of ['Seguir editando', 'Salir sin guardar']) {
      expect(seDesplaza(screen.getByRole('button', { name }))).toBe(true);
    }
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

describe('el título de una cabecera, que no se va al bajar', () => {
  const LARGO = 'Reunión con Marta y Julián en Salón 2';

  it.each([
    ['uno corto se queda grande con cualquier letra', 'Agenda', 1.6, 320, 'tituloPrincipal', 1.4],
    ['uno largo cabe grande con la letra de siempre', LARGO, 1, 390, 'tituloPrincipal', 1.4],
    [
      'y con la letra grande se encoge, o no dejaría ver nada',
      LARGO,
      1.6,
      320,
      'tituloSecundario',
      1.3,
    ],
    ['el que no cabe ni así ya empieza pequeño', LARGO.repeat(2), 1, 390, 'tituloSecundario', 1.3],
  ] as const)('%s', (_, titulo, letra, ancho, nivel, tope) => {
    conLetra(letra, ancho);
    renderizar(<PantallaBase titulo={titulo} alVolver={jest.fn()} />);
    const { style, maxFontSizeMultiplier } = screen.getByRole('header', { name: titulo }).props;
    expect(StyleSheet.flatten(style).fontSize).toBe(tipografia.escala[nivel].tamano);
    expect(maxFontSizeMultiplier).toBe(tope);
  });

  it.each(['color', 'clara'] as const)('ninguna palabra suya se parte (%s)', (forma) => {
    conLetra(1.6, 320);
    renderizar(<PantallaBase forma={forma} titulo="Acompañante" alVolver={jest.fn()} />);
    const { maxFontSizeMultiplier } = screen.getByRole('header', { name: 'Acompañante' }).props;
    // Lo que mide esa palabra con la letra de los titulares, en puntos.
    expect(206 * maxFontSizeMultiplier).toBeLessThanOrEqual(320 - 2 * 16);
    expect(maxFontSizeMultiplier).toBeGreaterThan(1.2);
  });

  it('y con la letra de siempre no se toca, por larga que sea', () => {
    expect(letraSinPartir('Acompañamiento', 'tituloPrincipal', 200)).toBe(1);
  });
});

it.each([
  ['los días anotados van en la línea del mes', 1, true],
  ['y con la letra grande debajo, que se montaban en él', 1.6, false],
])('%s', (_, letra, juntos) => {
  conLetra(letra, 320);
  const dia = '2026-12-28';
  renderizar(
    <Calendario
      tarjeta="fuera"
      elegidos={[dia]}
      empezarEn={dia}
      hoy={dia}
      desde="2026-01-01"
      hasta={dia}
      contar={(cuantos) => `${cuantos} día`}
      alElegir={jest.fn()}
    />,
  );
  const filas = screen
    .UNSAFE_getAllByType(View)
    .filter(({ props }) => StyleSheet.flatten(props.style as ViewStyle)?.flexDirection === 'row')
    .filter((fila) => fila.findAllByProps({ accessibilityLabel: 'Mes siguiente' }).length > 0);
  const cuenta = screen.getByText('1 día');
  expect(filas.some((fila) => fila.findAll((nodo) => nodo === cuenta).length > 0)).toBe(juntos);
});

describe('una línea de una lista', () => {
  const fila = <Fila icono="etiqueta" titulo="Familia" valor="2 entradas" alPulsar={jest.fn()} />;
  const caja = (texto: string): ReactTestInstance | null => {
    let arriba = screen.getByText(texto).parent;
    while (arriba !== null && String(arriba.type) !== 'View') arriba = arriba.parent;
    return arriba;
  };

  it.each([
    ['cabe entera en un teléfono pequeño', 1, 320, false, true],
    ['con la letra grande, lo que vale baja debajo del título', 1.6, 390, true, true],
    ['y en uno pequeño, además, le deja su sitio el dibujo', 1.6, 320, true, false],
    ['en una tableta cabe aunque la letra sea grande', 1.6, 820, false, true],
  ])('%s', (_, letra, ancho, debajo, conDibujo) => {
    conLetra(letra, ancho);
    renderizar(fila);
    expect(caja('2 entradas') === caja('Familia')).toBe(debajo);
    expect(screen.UNSAFE_queryAllByType(Emblema)).toHaveLength(conDibujo ? 1 : 0);
  });

  it.each([
    // «Lo que / guardas» se leía peor que con su cuenta debajo.
    ['un título que cabe solo no se parte por lo que lleva al lado', 'Lo que guardas aquí', true],
    ['al que no cabe de ninguna manera no se le mueve', 'Lo que guardas '.repeat(4).trim(), false],
  ])('%s', (_, titulo, debajo) => {
    conLetra(1, 320);
    renderizar(<Fila icono="etiqueta" titulo={titulo} valor="12 pasajes" alPulsar={jest.fn()} />);
    expect(caja('12 pasajes') === caja(titulo)).toBe(debajo);
  });
});

it.each([
  ['en un sitio fijo, un botón encoge antes que partirse', 1.15, 1],
  ['con la letra grande no: quien la pidió la necesita', 1.6, undefined],
])('%s', (_, letra, renglones) => {
  conLetra(letra, 320);
  renderizar(<Boton etiqueta="Marcar como leído" enUnaLinea onPress={jest.fn()} />);
  expect(screen.getByText('Marcar como leído').props.numberOfLines).toBe(renglones);
});

it('las formas de ver algo crecen hasta donde caben enteras, y no más', () => {
  const crecenEn = (ancho: number): number => {
    conLetra(1.6, ancho);
    renderizar(
      <Segmentos
        nombre="Testamento"
        opciones={[
          { valor: 'antiguo', etiqueta: 'Antiguo Testamento' },
          { valor: 'nuevo', etiqueta: 'Nuevo Testamento' },
        ]}
        valor="nuevo"
        alElegir={jest.fn()}
      />,
    );
    const { maxFontSizeMultiplier } = screen.getByText('Antiguo Testamento').props;
    screen.unmount();
    return maxFontSizeMultiplier;
  };
  // Lo que miden los dos con esa letra, en puntos, y el aire de sus píldoras.
  for (const ancho of [360, 390]) {
    expect(270 * crecenEn(ancho) + 5 * 8).toBeLessThanOrEqual(ancho - 2 * 20);
  }
  expect(crecenEn(390)).toBeGreaterThan(1.1);
  expect(crecenEn(820)).toBe(1.3);
});

it('lo que encoge es lo justo, y si haría falta demasiado, se parte', () => {
  conLetra(1.15, 320);
  renderizar(<Boton etiqueta="Marcar como leído" enUnaLinea onPress={jest.fn()} />);
  const enUnSitioDe = (width: number) => {
    const caja = screen
      .UNSAFE_getAllByType(View)
      .find(({ props }) => (props as ViewProps).onLayout !== undefined)!;
    fireEvent(caja, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width, height: 22 } } });
    const { style, numberOfLines } = screen.getByText('Marcar como leído').props;
    return { letra: StyleSheet.flatten(style).fontSize, numberOfLines };
  };
  expect(enUnSitioDe(300)).toEqual({ letra: 16, numberOfLines: 1 });
  const justo = enUnSitioDe(150);
  expect(justo.numberOfLines).toBe(1);
  expect(justo.letra).toBeGreaterThan(13);
  expect(justo.letra).toBeLessThan(16);
  expect(enUnSitioDe(100)).toEqual({ letra: 16, numberOfLines: undefined });
});
