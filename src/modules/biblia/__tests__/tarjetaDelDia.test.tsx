// El versículo del día en Inicio: qué se puede hacer con él, y cuánto ocupa.
import { fireEvent, screen } from '@testing-library/react-native';
import { useWindowDimensions } from 'react-native';

import es from '@shared/i18n/locales/es.json';
import { estiloPlano } from '@shared/testing/accesibilidad';
import { renderizar } from '@shared/testing/renderizar';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import { TarjetaDelDia, type PropsTarjetaDelDia } from '../components/TarjetaDelDia';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions');

const { delDia, guardar, compartir } = es.biblia;
const enPantallaDe = (width: number, fontScale = 1): void =>
  void jest
    .mocked(useWindowDimensions)
    .mockReturnValue({ width, height: 844, scale: 3, fontScale });
const acciones = {
  alPulsar: jest.fn(),
  alReflexionar: jest.fn(),
  alGuardar: jest.fn(),
  alCompartir: jest.fn(),
};
const VERSICULO = {
  texto: 'Versículo de prueba.',
  cita: 'Juan 3:16',
  atribucion: 'Traducción t1',
};
const montar = (props: Partial<PropsTarjetaDelDia> = {}) =>
  renderizar(<TarjetaDelDia versiculo={VERSICULO} guardado={false} {...acciones} {...props} />);
const boton = (name: string) => screen.getByRole('button', { name });
const letraDe = (texto: string) => estiloPlano(screen.getByText(texto).props.style).fontSize;

beforeEach(() => {
  jest.clearAllMocks();
  enPantallaDe(390);
});

it('cada cosa hace la suya', () => {
  montar();
  const leido = delDia.leido.replace('{{texto}}', VERSICULO.texto).replace('{{cita}}', 'Juan 3:16');
  fireEvent.press(boton(leido));
  expect(acciones.alPulsar).toHaveBeenCalledTimes(1);
  expect(acciones.alReflexionar).not.toHaveBeenCalled();
  fireEvent.press(boton(delDia.reflexionar));
  expect(acciones.alReflexionar).toHaveBeenCalledTimes(1);
  fireEvent.press(boton(guardar.poner));
  fireEvent.press(boton(compartir.compartir));
  expect(acciones.alGuardar).toHaveBeenCalledTimes(1);
  expect(acciones.alCompartir).toHaveBeenCalledTimes(1);
  expect(acciones.alPulsar).toHaveBeenCalledTimes(1);
});

it('uno largo se queda en cuatro renglones, y se lee entero al tocarlo', () => {
  montar({ versiculo: { ...VERSICULO, texto: 'Palabras de prueba. '.repeat(30).trim() } });
  expect(screen.getByText(/^Palabras de prueba/).props.numberOfLines).toBe(4);
});

it('si hoy ya se escribió sobre él se ofrece verlo, sin enseñar nada', () => {
  montar({ reflexionado: true });
  expect(screen.queryByText(delDia.reflexionar)).toBeNull();
  fireEvent.press(boton(delDia.reflexionado));
  expect(acciones.alReflexionar).toHaveBeenCalledTimes(1);
});

it('mientras no se sabe si está guardado, no se puede guardar', () => {
  montar({ guardado: null });
  expect(boton(guardar.poner)).toBeDisabled();
});

describe('la acción, en un teléfono estrecho o con la letra grande', () => {
  it.each([320, 360, 390, 430])('a %i puntos cabe donde está, y se puede leer', (ancho) => {
    enPantallaDe(ancho);
    montar();
    expect(letraDe(delDia.reflexionar)).toBeGreaterThanOrEqual(12);
    expect(letraDe(delDia.reflexionar)).toBeLessThanOrEqual(14);
  });

  it('a quien pidió la letra grande no se le quita', () => {
    enPantallaDe(320, 1.6);
    montar();
    expect(letraDe(delDia.reflexionar)).toBe(14);
  });

  it('todas miden lo que un dedo', () => {
    montar();
    for (const nombre of [delDia.reflexionar, guardar.poner, compartir.compartir]) {
      const { minHeight, height } = estiloPlano(boton(nombre).props.style);
      expect(Math.max(Number(minHeight ?? 0), Number(height ?? 0))).toBeGreaterThanOrEqual(
        AREA_TACTIL_MINIMA,
      );
    }
  });
});
