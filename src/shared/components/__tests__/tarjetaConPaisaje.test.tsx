// Lo que se propone, con el amanecer detrás: que se lea en cualquier teléfono y lo diga el lector.
import { fireEvent, screen } from '@testing-library/react-native';
import { useWindowDimensions } from 'react-native';
import { Circle } from 'react-native-svg';

import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';
import { estiloPlano } from '@shared/testing/accesibilidad';
import { renderizar } from '@shared/testing/renderizar';
import { anchoEscrito } from '@shared/theme/anchoDeLetra';

import { TarjetaConPaisaje } from '../TarjetaConPaisaje';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions');
const enPantallaDe = (width: number, fontScale = 1): void =>
  void jest.mocked(useWindowDimensions).mockReturnValue({
    width,
    height: 844,
    fontScale,
    scale: 2,
  });

const alPulsar = jest.fn();
const pintar = (titulo: string) => {
  renderizar(
    <TarjetaConPaisaje
      accion="Seguir leyendo"
      titulo={titulo}
      detalle="Capítulo 5 de 5"
      alPulsar={alPulsar}
    />,
  );
  const { fontSize } = estiloPlano(screen.getByText(titulo).props.style);
  // El sol y su arco: si lo escrito pide todo el ancho, no están.
  return { letra: fontSize as number, conSol: screen.UNSAFE_queryAllByType(Circle).length > 0 };
};

it('es un botón entero, que dice qué hace, con qué y por dónde se va', () => {
  enPantallaDe(390);
  pintar('Éxodo 20');
  const boton = screen.getByRole('button', { name: 'Seguir leyendo: Éxodo 20' });
  expect(boton.props.accessibilityHint).toBe('Capítulo 5 de 5');
  fireEvent.press(boton);
  expect(alPulsar).toHaveBeenCalledTimes(1);
});

it('un nombre largo se encoge antes que escribirse encima del sol', () => {
  enPantallaDe(390);
  const corto = pintar('Éxodo 20');
  screen.unmount();
  const largo = pintar('1 Tesalonicenses 5');
  expect([corto.conSol, largo.conSol]).toEqual([true, true]);
  expect(largo.letra).toBeLessThan(corto.letra);
});

it('donde ni encogido cabe, o con la letra grande, el sol le deja todo el ancho', () => {
  enPantallaDe(320);
  expect(pintar('Éxodo 20').conSol).toBe(true);
  screen.unmount();
  const largo = pintar('1 Tesalonicenses 5');
  expect(largo.conSol).toBe(false);
  expect(largo.letra).toBeGreaterThan(20);
  screen.unmount();
  enPantallaDe(390, 1.6);
  expect(pintar('Éxodo 20').conSol).toBe(false);
});

describe('el nombre y su capítulo van en un renglón', () => {
  /** Lo más que hay: ciento cincuenta salmos, y de los demás, dos cifras. */
  const alCitar = ({ biblia }: typeof es | typeof en): string[] =>
    Object.entries({ ...biblia.libros, ...biblia.alCitar }).map(
      ([codigo, nombre]) => `${nombre} ${codigo === 'PSA' ? 119 : 28}`,
    );
  const TODOS = [...alCitar(es), ...alCitar(en)];
  /** Lo que se pisaría o se partiría, y a cuánto se queda la letra del más pequeño. */
  const seSalen = (ancho: number, escala: number): { nombres: string[]; menor: number } => {
    enPantallaDe(ancho, escala);
    let menor = 99;
    const nombres = TODOS.filter((titulo) => {
      renderizar(
        <TarjetaConPaisaje accion="Seguir" titulo={titulo} detalle="" alPulsar={alPulsar} />,
      );
      const texto = screen.getByText(titulo);
      const { fontSize } = estiloPlano(texto.props.style) as { fontSize: number };
      // Lo que mide la caja en la que va escrito.
      const caja = texto.parent!.parent!.parent!;
      const { width } = estiloPlano(caja.props.style) as { width: number };
      const ocupa = anchoEscrito(titulo, 'titular') * fontSize * Math.min(1.6, escala);
      const enUno = texto.props.numberOfLines === 1;
      screen.unmount();
      menor = Math.min(menor, fontSize);
      return !enUno || ocupa > width + 0.01;
    });
    return { nombres, menor };
  };

  it.each([320, 360, 375, 390, 393])('en uno de %s, los de las dos lenguas', (ancho) => {
    expect(TODOS).toHaveLength(132);
    const { nombres, menor } = seSalen(ancho, 1);
    expect(nombres).toEqual([]);
    expect(menor).toBeGreaterThanOrEqual(18);
  });

  it.each([
    [390, 1.3],
    [390, 1.6],
    [375, 1.6],
    // La letra de los titulares no pasa de ahí.
    [390, 2],
  ])('en uno de %s con la letra a %s', (ancho, escala) => {
    expect(seSalen(ancho, escala).nombres).toEqual([]);
  });

  it('el que ni encogido quepa va en dos, y su número no se queda solo', () => {
    enPantallaDe(320, 1.6);
    pintar('Cantar de los Cantares 8');
    const { children, numberOfLines } = screen.getByText('Cantar de los Cantares 8').props;
    expect(children).toBe('Cantar de los Cantares\u00a08');
    expect(numberOfLines).toBeUndefined();
    // Los demás caben hasta en ese.
    expect(seSalen(320, 1.6).nombres).toEqual([]);
  });
});
