// Explorar: todo lo que hay, por para qué sirve. Lo que Inicio ya no enseña se alcanza desde aquí.
import { fireEvent, screen } from '@testing-library/react-native';

import { mioDe } from '@modules/acompanamiento/__tests__/registrosDeEjemplo';
import {
  boton,
  prepararPersonas,
  pulsar,
  type PersonasDePrueba,
} from '@modules/personas/__tests__/fichaMontada';
import { configuracion } from '@shared/constants/configuracion';
import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { renderizar, usarIdioma } from '@shared/testing/renderizar';

import { CATEGORIAS, MODULOS, type Modulo } from '../models/modulos';
import { ExplorarContenedor } from '../screens/ExplorarContenedor';
import { PantallaExplorar } from '../screens/PantallaExplorar';

const { explorar } = es;
const acciones = { alAbrir: jest.fn(), alBuscar: jest.fn(), alPersonalizar: jest.fn() };
beforeEach(() => jest.clearAllMocks());
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

/** Con el mismo texto que se escucha: «Sermones» también es una palabra de otra línea. */
const paraQue = (modulo: Modulo) => screen.getByA11yHint(explorar.paraQue[modulo]);

describe('la pantalla', () => {
  const montar = (hay: readonly Modulo[] = MODULOS) =>
    renderizar(<PantallaExplorar hay={hay} {...acciones} />);

  it('cada categoría con su título, y cada cosa dice para qué sirve y se abre', () => {
    montar();
    for (const categoria of CATEGORIAS) {
      const { titulo, detalle } = explorar.categorias[categoria];
      expect(screen.getByRole('header', { name: titulo })).toBeTruthy();
      expect(screen.getByText(detalle)).toBeTruthy();
    }
    for (const modulo of MODULOS) fireEvent.press(paraQue(modulo));
    expect(acciones.alAbrir.mock.calls.map(([modulo]) => modulo)).toEqual(MODULOS);
  });

  it('se puede buscar, y de aquí se va a «Mi Inicio»', () => {
    montar();
    fireEvent.press(screen.getByRole('button', { name: explorar.buscar.nombre }));
    expect(acciones.alBuscar).toHaveBeenCalledTimes(1);
    fireEvent.press(screen.getByRole('button', { name: es.miInicio.titulo }));
    expect(acciones.alPersonalizar).toHaveBeenCalledTimes(1);
  });

  it('una categoría sin nada no deja su título suelto', () => {
    montar(['biblia']);
    expect(screen.getByRole('header', { name: explorar.categorias.fe.titulo })).toBeTruthy();
    expect(screen.queryByRole('header', { name: explorar.categorias.comunidad.titulo })).toBeNull();
  });

  it('todo tiene nombre y se acierta con el dedo', () => {
    montar();
    const vistos = interactivosDe(screen.UNSAFE_root);
    expect(vistos.length).toBeGreaterThanOrEqual(MODULOS.length + 2);
    expect(sinNombre(vistos)).toEqual([]);
    expect(sinRol(vistos)).toEqual([]);
    expect(demasiadoPequenos(vistos)).toEqual([]);
  });

  it('en inglés', async () => {
    await usarIdioma('en');
    montar();
    expect(screen.getByRole('header', { name: en.explorar.categorias.fe.titulo })).toBeTruthy();
    expect(screen.getByText(en.explorar.paraQue.diario)).toBeTruthy();
  });
});

describe('con lo de verdad', () => {
  let todo: PersonasDePrueba;
  beforeEach(async () => {
    await usarIdioma('es');
    todo = await prepararPersonas();
  });

  it('no hay puerta al Acompañante si no contesta nadie, ni a su proceso si nadie le acompaña', async () => {
    jest.replaceProperty(configuracion, 'acompanante', false);
    todo.montarOtra(<ExplorarContenedor {...acciones} />);
    await pulsar(es.diario.titulo);
    expect(acciones.alAbrir).toHaveBeenCalledWith('diario');
    expect(boton(es.ia.titulo)).toBeNull();
    expect(boton(es.miProceso.titulo)).toBeNull();
  });

  it('con quien le acompaña, su proceso está a mano', async () => {
    jest.replaceProperty(configuracion, 'acompanante', true);
    await todo.anotar(mioDe('6f1d0a52-3c5e-4b7a-9d21-0e8a4c6b1f11'));
    todo.montarOtra(<ExplorarContenedor {...acciones} />);
    await pulsar(es.miProceso.titulo);
    expect(acciones.alAbrir).toHaveBeenCalledWith('miProceso');
    expect(boton(es.ia.titulo)).toBeTruthy();
  });

  it('lo que ya terminó no deja su puerta', async () => {
    await todo.anotar(
      mioDe('6f1d0a52-3c5e-4b7a-9d21-0e8a4c6b1f11', { fin: { dia: '2026-12-20', palabras: '' } }),
    );
    todo.montarOtra(<ExplorarContenedor {...acciones} />);
    await screen.findByRole('button', { name: es.diario.titulo });
    await todo.releer();
    expect(boton(es.miProceso.titulo)).toBeNull();
  });
});
