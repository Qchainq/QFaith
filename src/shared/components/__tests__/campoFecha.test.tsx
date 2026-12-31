// Elegir un día tocándolo, sea de esta semana o de hace cuarenta años.
import { act, fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { AccessibilityInfo, Keyboard, ScrollView, StyleSheet, View } from 'react-native';

import es from '@shared/i18n/locales/es.json';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { renderizar, usarIdioma } from '@shared/testing/renderizar';

import { CampoFecha } from '../CampoFecha';
import { Desplazable, Tramo } from '../Desplazable';
import { ContextoHuecos } from '../huecos';

const { calendario } = es;
const alCambiar = jest.fn();

function Campo({
  valor = '',
  cuando = 'pasado',
}: {
  readonly valor?: string;
  readonly cuando?: 'pasado' | 'porVenir';
}) {
  const [dia, setDia] = useState(valor);
  return (
    <CampoFecha
      etiqueta="¿Qué día fue?"
      valor={dia}
      cuando={cuando}
      alCambiar={(nuevo) => {
        alCambiar(nuevo);
        setDia(nuevo);
      }}
    />
  );
}

const boton = (name: string | RegExp) => screen.getByRole('button', { name });
const pulsar = (name: string | RegExp): void => void fireEvent.press(boton(name));
const campo = () => boton(/^¿Qué día fue\?/);
const abrir = (): void => void fireEvent.press(campo());
const titulo = (): string =>
  (screen.queryByA11yHint(calendario.otroAno) ?? screen.getByA11yHint(calendario.volverAlMes)).props
    .accessibilityLabel;
const otroAno = (): void => void fireEvent.press(screen.getByA11yHint(calendario.otroAno));
const inactivo = (name: string | RegExp): boolean =>
  boton(name).props.accessibilityState.disabled === true;
const elegidos = (): string[] =>
  screen
    .getAllByRole('button', { selected: true })
    .map(({ props }) => props.accessibilityLabel as string);

beforeEach(() => {
  // Las diez y media de la noche del 28 en Bogotá: en Londres ya es 29.
  jest.useFakeTimers({ now: new Date('2026-12-29T03:30:00.000Z') });
  alCambiar.mockClear();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it('dice que se puede elegir, y el calendario no sale hasta que se pide', () => {
  renderizar(<Campo />);

  expect(campo().props.accessibilityLabel).toBe('¿Qué día fue?: Elegir el día');
  expect(campo().props.accessibilityState.expanded).toBe(false);
  expect(screen.queryByRole('button', { name: calendario.mesAnterior })).toBeNull();
});

it('se toca el día, queda escrito y el calendario se cierra', () => {
  const decir = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockReturnValue();
  renderizar(<Campo />);
  abrir();
  expect(titulo()).toBe('Diciembre de 2026');
  expect(campo().props.accessibilityState.expanded).toBe(true);

  pulsar('Sábado, 5 de diciembre de 2026');

  expect(alCambiar.mock.calls).toEqual([['2026-12-05']]);
  expect(campo().props.accessibilityLabel).toBe('¿Qué día fue?: 5 de diciembre de 2026');
  expect(screen.queryByRole('button', { name: calendario.mesAnterior })).toBeNull();
  // Lo que se ha tocado ya no está: a quien no ve la pantalla hay que decírselo.
  expect(decir).toHaveBeenCalledWith('5 de diciembre de 2026');
});

it('hoy es el día del teléfono, y se dice', () => {
  renderizar(<Campo />);
  abrir();

  expect(boton('Lunes, 28 de diciembre de 2026, hoy')).toBeTruthy();
  expect(inactivo('Lunes, 28 de diciembre de 2026, hoy')).toBe(false);
  expect(inactivo('Martes, 29 de diciembre de 2026')).toBe(true);
});

it('se abre por el que ya estaba, y se ve cuál es', () => {
  renderizar(<Campo valor="1998-06-14" />);
  abrir();

  expect(titulo()).toBe('Junio de 1998');
  expect(elegidos()).toEqual(['Domingo, 14 de junio de 1998']);
});

it('se pasa de mes en mes, sin ir más allá de hoy', () => {
  renderizar(<Campo />);
  abrir();
  expect(inactivo(calendario.mesSiguiente)).toBe(true);

  pulsar(calendario.mesAnterior);
  expect(titulo()).toBe('Noviembre de 2026');
  pulsar(calendario.mesSiguiente);
  expect(titulo()).toBe('Diciembre de 2026');
});

it('lo de hace cuarenta años no son quinientos toques', () => {
  renderizar(<Campo />);
  abrir();
  otroAno();
  expect(titulo()).toBe('2007 – 2026');
  expect(inactivo(calendario.anosSiguientes)).toBe(true);
  pulsar(calendario.anosAnteriores);
  pulsar(calendario.anosAnteriores);
  expect(titulo()).toBe('1967 – 1986');
  pulsar('1986');
  expect(titulo()).toBe('1986');
  pulsar('Junio');
  expect(titulo()).toBe('Junio de 1986');
  pulsar('Domingo, 22 de junio de 1986');

  expect(alCambiar.mock.calls).toEqual([['1986-06-22']]);
});

it('entre los años se vuelve al mes sin elegir otro', () => {
  renderizar(<Campo />);
  abrir();
  otroAno();
  fireEvent.press(screen.getByA11yHint(calendario.volverAlMes));

  expect(titulo()).toBe('Diciembre de 2026');
});

it('en los meses se pasa de año, y se vuelve a los años', () => {
  renderizar(<Campo />);
  abrir();
  otroAno();
  pulsar('2026');
  expect(inactivo(calendario.anoSiguiente)).toBe(true);
  pulsar(calendario.anoAnterior);
  expect(titulo()).toBe('2025');
  pulsar(calendario.anoSiguiente);
  expect(titulo()).toBe('2026');
  otroAno();
  expect(titulo()).toBe('2007 – 2026');
});

it('hay un principio, y no se pasa de él', () => {
  renderizar(<Campo valor="1900-01-15" />);
  abrir();
  expect(inactivo(calendario.mesAnterior)).toBe(true);
  otroAno();

  expect(titulo()).toBe('1887 – 1906');
  expect(inactivo('1899')).toBe(true);
  expect(inactivo('1900')).toBe(false);
  expect(inactivo(calendario.anosAnteriores)).toBe(true);
  // El mes que se miraba en 1900 no existe todavía en otro año más corto: se acerca.
  pulsar(calendario.anosSiguientes);
  expect(titulo()).toBe('1907 – 1926');
});

it('al cambiar de año el mes se queda, salvo que ese año no lo tenga todavía', () => {
  jest.setSystemTime(new Date('2026-03-10T15:00:00.000Z'));
  renderizar(<Campo valor="2025-11-20" />);
  abrir();
  otroAno();
  pulsar('2026');

  expect(inactivo('Marzo')).toBe(false);
  expect(inactivo('Abril')).toBe(true);
  otroAno();
  fireEvent.press(screen.getByA11yHint(calendario.volverAlMes));
  expect(titulo()).toBe('Marzo de 2026');
});

it('lo que se propone va de hoy en adelante', () => {
  renderizar(<Campo cuando="porVenir" />);
  abrir();
  expect(inactivo(calendario.mesAnterior)).toBe(true);
  expect(inactivo('Domingo, 27 de diciembre de 2026')).toBe(true);
  expect(inactivo('Lunes, 28 de diciembre de 2026, hoy')).toBe(false);

  pulsar(calendario.mesSiguiente);
  pulsar('Viernes, 1 de enero de 2027');
  expect(alCambiar.mock.calls).toEqual([['2027-01-01']]);

  abrir();
  otroAno();
  expect(titulo()).toBe('2026 – 2045');
});

it('se puede quitar, y solo si hay algo que quitar', () => {
  renderizar(<Campo valor="2026-12-05" />);
  expect(screen.queryByRole('button', { name: calendario.quitar })).toBeNull();
  abrir();
  pulsar(calendario.quitar);

  expect(alCambiar.mock.calls).toEqual([['']]);
  expect(campo().props.accessibilityLabel).toBe('¿Qué día fue?: Elegir el día');
  abrir();
  expect(screen.queryByRole('button', { name: calendario.quitar })).toBeNull();
});

it('tocar el campo otra vez lo cierra sin cambiar nada', () => {
  renderizar(<Campo valor="2026-12-05" />);
  abrir();
  abrir();

  expect(screen.queryByRole('button', { name: calendario.mesAnterior })).toBeNull();
  expect(alCambiar).not.toHaveBeenCalled();
});

it('una fecha a medio escribir de antes se enseña, y se elige otra', () => {
  renderizar(<Campo valor="2026-0" />);
  expect(campo().props.accessibilityLabel).toBe('¿Qué día fue?: 2026-0');
  abrir();

  expect(titulo()).toBe('Diciembre de 2026');
  expect(screen.queryAllByRole('button', { selected: true })).toEqual([]);
});

it('en inglés, en inglés', async () => {
  await act(() => usarIdioma('en'));
  renderizar(<Campo valor="2026-12-05" />);
  fireEvent.press(boton(/December 5, 2026/));

  expect(boton('Saturday, December 5, 2026')).toBeTruthy();
  expect(boton('December 2026')).toBeTruthy();
  await act(() => usarIdioma('es'));
});

it('todo lo que se toca tiene nombre y sitio para el dedo', () => {
  const problemas = () => {
    const todos = interactivosDe(screen.UNSAFE_root);
    expect(todos.length).toBeGreaterThan(12);
    return [...sinNombre(todos), ...sinRol(todos), ...demasiadoPequenos(todos)];
  };
  renderizar(<Campo valor="2026-12-05" />);
  abrir();
  expect(problemas()).toEqual([]);
  otroAno();
  expect(problemas()).toEqual([]);
  pulsar('2026');
  expect(problemas()).toEqual([]);
});

it('hoy y el elegido no se distinguen solo por el color', () => {
  renderizar(<Campo valor="2026-12-05" />);
  abrir();
  /** El aro, que va dentro de lo que se toca. */
  const conAro = (name: string): boolean =>
    boton(name).findAll(({ props }) => {
      const color = StyleSheet.flatten(props['style'] as object | undefined) as
        { borderColor?: string } | undefined;
      return color?.borderColor !== undefined && color.borderColor !== 'transparent';
    }).length > 0;

  expect(conAro('Lunes, 28 de diciembre de 2026, hoy')).toBe(true);
  expect(conAro('Domingo, 27 de diciembre de 2026')).toBe(false);
  // Con hoy elegido, el aro sigue: entre varios, es lo que dice cuál es hoy.
  pulsar('Lunes, 28 de diciembre de 2026, hoy');
  abrir();
  expect(conAro('Lunes, 28 de diciembre de 2026, hoy')).toBe(true);
  expect(conAro('Sábado, 5 de diciembre de 2026')).toBe(false);
});

describe('al abrirse, se ve entero', () => {
  /** En una pantalla de 600, de la que la barra tapa 100. */
  function montar() {
    renderizar(
      <ContextoHuecos value={{ lateral: 24, reservado: 100 }}>
        <Desplazable>
          <Campo />
        </Desplazable>
      </ContextoHuecos>,
    );
    const cuerpo = screen.UNSAFE_getByType(ScrollView);
    fireEvent(cuerpo, 'layout', { nativeEvent: { layout: { height: 600 } } });
    return {
      cuerpo,
      bajar: jest.spyOn(cuerpo.instance as ScrollView, 'scrollTo').mockReturnValue(),
    };
  }
  const colocar = (y: number, height: number): void =>
    void fireEvent(screen.getByText('¿Qué día fue?').parent!, 'layout', {
      nativeEvent: { layout: { y, height } },
    });

  it('baja lo justo, y el teclado se aparta', () => {
    const apartar = jest.spyOn(Keyboard, 'dismiss');
    const { bajar } = montar();
    abrir();
    expect(apartar).toHaveBeenCalled();
    colocar(400, 450);

    // Acaba en 850 más el margen, y se ven 500.
    expect(bajar.mock.calls).toEqual([[{ y: 366, animated: true }]]);
    // Al pasar de mes ya no se mueve nada.
    colocar(400, 460);
    expect(bajar).toHaveBeenCalledTimes(1);
  });

  it('si ya se ve, no se mueve', () => {
    const { cuerpo, bajar } = montar();
    fireEvent.scroll(cuerpo, { nativeEvent: { contentOffset: { y: 380 } } });
    abrir();
    colocar(400, 450);

    expect(bajar).not.toHaveBeenCalled();
  });

  it('si no cabe, se ve por el principio', () => {
    const { bajar } = montar();
    abrir();
    colocar(400, 700);

    expect(bajar.mock.calls).toEqual([[{ y: 384, animated: true }]]);
  });

  it('dentro de un trozo, cuenta desde donde está el trozo', () => {
    renderizar(
      <ContextoHuecos value={{ lateral: 24, reservado: 100 }}>
        <Desplazable>
          <Tramo>
            <Tramo>
              <Campo />
            </Tramo>
          </Tramo>
        </Desplazable>
      </ContextoHuecos>,
    );
    const cuerpo = screen.UNSAFE_getByType(ScrollView);
    const bajar = jest.spyOn(cuerpo.instance as ScrollView, 'scrollTo').mockReturnValue();
    fireEvent(cuerpo, 'layout', { nativeEvent: { layout: { height: 600 } } });
    const [fuera, dentro] = screen
      .UNSAFE_getAllByType(Tramo)
      .map((tramo) => tramo.findByType(View));
    fireEvent(fuera!, 'layout', { nativeEvent: { layout: { y: 300, height: 100 } } });
    fireEvent(dentro!, 'layout', { nativeEvent: { layout: { y: 60, height: 90 } } });
    abrir();
    colocar(40, 450);

    // A 400 del principio, como si no hubiera trozos.
    expect(bajar.mock.calls).toEqual([[{ y: 366, animated: true }]]);
  });

  it('lo que sale porque se acaba de pedir se trae solo, y una sola vez', () => {
    const conAlgoMas = (pedido: boolean) => (
      <ContextoHuecos value={{ lateral: 24, reservado: 100 }}>
        <Desplazable>
          <Tramo>{pedido ? <Tramo seTrae>{null}</Tramo> : null}</Tramo>
        </Desplazable>
      </ContextoHuecos>
    );
    const { rerender } = renderizar(conAlgoMas(false));
    const cuerpo = screen.UNSAFE_getByType(ScrollView);
    const bajar = jest.spyOn(cuerpo.instance as ScrollView, 'scrollTo').mockReturnValue();
    fireEvent(cuerpo, 'layout', { nativeEvent: { layout: { height: 600 } } });
    const elDeFuera = () => screen.UNSAFE_getAllByType(Tramo)[0]!.findAllByType(View)[0]!;
    fireEvent(elDeFuera(), 'layout', { nativeEvent: { layout: { y: 400, height: 50 } } });
    expect(bajar).not.toHaveBeenCalled();

    rerender(conAlgoMas(true));
    const nuevo = screen.UNSAFE_getAllByType(Tramo)[1]!.findByType(View);
    fireEvent(nuevo, 'layout', { nativeEvent: { layout: { y: 50, height: 200 } } });
    expect(bajar.mock.calls).toEqual([[{ y: 166, animated: true }]]);
    // Lo que se elija dentro ya no lo mueve.
    fireEvent(nuevo, 'layout', { nativeEvent: { layout: { y: 50, height: 260 } } });
    expect(bajar).toHaveBeenCalledTimes(1);
  });

  it('lo que no cabe entero no empieza detrás de los botones, si la cabecera se ha ido', () => {
    renderizar(
      <ContextoHuecos value={{ lateral: 24, reservado: 100, cabecera: null, tapadoArriba: 90 }}>
        <Desplazable>
          <Tramo seTrae>{null}</Tramo>
        </Desplazable>
      </ContextoHuecos>,
    );
    const cuerpo = screen.UNSAFE_getByType(ScrollView);
    const bajar = jest.spyOn(cuerpo.instance as ScrollView, 'scrollTo').mockReturnValue();
    fireEvent(cuerpo, 'layout', { nativeEvent: { layout: { height: 600 } } });
    const tramo = screen.UNSAFE_getByType(Tramo).findByType(View);
    fireEvent(tramo, 'layout', { nativeEvent: { layout: { y: 700, height: 900 } } });
    expect(bajar.mock.calls).toEqual([[{ y: 594, animated: true }]]);
  });

  it('al cerrarlo tampoco se mueve', () => {
    const { bajar } = montar();
    abrir();
    colocar(600, 450);
    abrir();
    colocar(600, 80);

    expect(bajar).toHaveBeenCalledTimes(1);
  });
});
