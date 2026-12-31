// El cuadro de accesos rápidos: que quepan sin cortar ningún nombre, que se vea lo que se apunta y que
// lleve a todo lo demás.
import { fireEvent, screen } from '@testing-library/react-native';
import { useWindowDimensions } from 'react-native';

import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { renderizar, usarIdioma } from '@shared/testing/renderizar';

import { Accesos, anchosDeAccesos, MuestraDeAccesos } from '../components/Accesos';
import type { Creable } from '../models/creables';
import type { Modulo } from '../models/modulos';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(),
}));
const conPantalla = (width: number, fontScale = 1) =>
  jest.mocked(useWindowDimensions).mockReturnValue({ width, height: 844, scale: 3, fontScale });
beforeEach(() => conPantalla(390));

const DE_QUIEN_LIDERA = ['personas', 'predicaciones', 'iglesia', 'diario'] as const;
const nombres = (textos: typeof es, cuales: readonly Modulo[]): readonly string[] =>
  cuales.map((uno) => (textos.inicio.accesos as Record<string, string>)[uno] ?? '');

describe('cuánto mide cada uno', () => {
  const CORTOS = ['Diario', 'Planes', 'Hábitos', 'Memorial'];

  it('todos iguales si caben, y entre todos llenan la línea', () => {
    expect(anchosDeAccesos(CORTOS, 350, 1)).toEqual([87.5, 87.5, 87.5, 87.5]);
  });

  it('el de nombre largo se lleva lo que pide, y los demás se reparten el resto', () => {
    const anchos = anchosDeAccesos(nombres(es, DE_QUIEN_LIDERA), 288, 1) ?? [];
    expect(anchos).toHaveLength(4);
    expect(anchos[1]).toBeGreaterThan(anchos[0] ?? 0);
    expect(anchos[2]).toBe(anchos[3]);
    expect(anchos.reduce((suma, uno) => suma + uno, 0)).toBeCloseTo(288);
  });

  it('con la letra grande no caben los cuatro: van de dos en dos', () => {
    expect(anchosDeAccesos(nombres(es, DE_QUIEN_LIDERA), 288, 1.6)).toBeNull();
    // La letra pequeña no hace que quepa lo que no cabe.
    expect(anchosDeAccesos(CORTOS, 200, 0.8)).toBeNull();
  });

  it('en un teléfono corriente caben los de cualquier experiencia, en los dos idiomas', () => {
    for (const textos of [es, en as typeof es]) {
      // Dentro de su tarjeta.
      expect(anchosDeAccesos(nombres(textos, DE_QUIEN_LIDERA), 318, 1)).not.toBeNull();
    }
  });

  it('uno, o ninguno todavía', () => {
    expect(anchosDeAccesos(['Diario'], 350, 1)).toEqual([350]);
    expect(anchosDeAccesos([], 350, 1)).toEqual([]);
  });
});

const montar = (accesos: readonly Modulo[] = DE_QUIEN_LIDERA, rapidos: readonly Creable[] = []) => {
  const acciones = {
    alAbrir: jest.fn(),
    alApuntar: jest.fn(),
    alCambiar: jest.fn(),
    alVerTodos: jest.fn(),
  };
  renderizar(<Accesos accesos={accesos} rapidos={rapidos} {...acciones} />);
  return acciones;
};
const boton = (name: string) => screen.getByRole('button', { name });

it('cada uno abre lo suyo, y se lee con su nombre entero', () => {
  const { alAbrir } = montar();
  expect(screen.getByRole('header', { name: es.inicio.accesos.titulo })).toBeTruthy();
  fireEvent.press(boton(es.predicaciones.titulo));
  fireEvent.press(boton(es.personas.titulo));
  expect(alAbrir.mock.calls).toEqual([['predicaciones'], ['personas']]);
});

it('«Ver todos» lleva a todo lo demás', () => {
  const { alVerTodos } = montar();
  expect(screen.getByText(es.inicio.accesos.verTodos)).toBeTruthy();
  fireEvent.press(boton(es.inicio.accesos.verTodosNombre));
  expect(alVerTodos).toHaveBeenCalledTimes(1);
});

it('lo que se apunta dice qué se va a hacer, y no se confunde con un sitio', () => {
  const { alApuntar, alAbrir, alCambiar } = montar(['diario'], ['diario', 'gasto']);
  // Dos «diario»: uno abre el diario y otro empieza una entrada.
  expect(screen.getByText(es.inicio.accesos.diario)).toBeTruthy();
  expect(screen.getByText(es.crear.diario.corto)).toBeTruthy();
  fireEvent.press(boton(es.crear.diario.titulo));
  fireEvent.press(boton(es.crear.gasto.titulo));
  expect(alApuntar.mock.calls).toEqual([['diario'], ['gasto']]);
  expect(alAbrir).not.toHaveBeenCalled();
  fireEvent.press(boton(es.inicio.accesos.cambiarNombre));
  expect(alCambiar).toHaveBeenCalledTimes(1);
});

it('la muestra se ve, y no se pulsa ni se lee', () => {
  renderizar(<MuestraDeAccesos accesos={['diario']} rapidos={['gasto']} />);
  expect(screen.queryByRole('button')).toBeNull();
  expect(screen.getByText(es.crear.gasto.corto, { includeHiddenElements: true })).toBeTruthy();
});

it('mientras no se sepan los suyos, ya se puede ir a todo', () => {
  montar([]);
  expect(screen.getAllByRole('button')).toHaveLength(2);
  expect(boton(es.inicio.accesos.verTodosNombre)).toBeTruthy();
});

it('en un teléfono estrecho y con la letra grande se aciertan y dicen a dónde van', () => {
  conPantalla(320, 1.6);
  montar(DE_QUIEN_LIDERA, ['agenda', 'predicacion', 'gasto', 'sermon']);
  const vistos = interactivosDe(screen.UNSAFE_root);
  expect(sinNombre(vistos)).toEqual([]);
  expect(sinRol(vistos)).toEqual([]);
  expect(demasiadoPequenos(vistos)).toEqual([]);
});

it('en inglés', async () => {
  await usarIdioma('en');
  montar();
  expect(boton(en.predicaciones.titulo)).toBeTruthy();
  expect(screen.getByText(en.inicio.accesos.verTodos)).toBeTruthy();
});
