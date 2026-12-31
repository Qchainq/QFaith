// Los componentes con los que se elige, se escribe o se confirma algo sin salir de donde
// se está. De cada uno, lo que se rompe sin que se note a la vista.
import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { useState } from 'react';
import { Keyboard, Switch } from 'react-native';

import { diaDe } from '@shared/i18n/fechas';
import es from '@shared/i18n/locales/es.json';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { simularBotonAtras } from '@shared/testing/botonAtras';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { renderizar } from '@shared/testing/renderizar';

import { AvisoPulsable } from '../AvisoPulsable';
import { CampoDeDia } from '../CampoDeDia';
import { CampoDeNombres, nombresDe } from '../CampoDeNombres';
import { Elecciones } from '../Elecciones';
import { Fila } from '../Fila';
import { FilaDesplegable } from '../FilaDesplegable';
import { GrupoFilas } from '../GrupoFilas';
import { HojaInferior } from '../HojaInferior';
import { Interruptor } from '../Interruptor';
import { Opciones } from '../Opciones';
import { Segmentos } from '../Segmentos';
import { Texto } from '../Texto';

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const pulsar = (name: string, papel: 'button' | 'radio' | 'tab' = 'button') =>
  fireEvent.press(screen.getByRole(papel, { name }));
const sePuedeUsar = (raiz: Parameters<typeof interactivosDe>[0]): void => {
  const interactivos = interactivosDe(raiz);
  expect(interactivos.length).toBeGreaterThan(0);
  expect(sinNombre(interactivos)).toEqual([]);
  expect(sinRol(interactivos)).toEqual([]);
  expect(demasiadoPequenos(interactivos)).toEqual([]);
};

describe('Opciones', () => {
  it('se lee el nombre entero de cada una, y no lo abreviado que se ve', () => {
    const alElegir = jest.fn();
    renderizar(
      <Opciones
        titulo="Cuánto rato"
        opciones={[
          { valor: 5, etiqueta: '5 min', nombre: '5 minutos' },
          { valor: 60, etiqueta: 'Una hora' },
        ]}
        valor={60}
        alElegir={alElegir}
      />,
    );
    expect(screen.getByRole('button', { name: 'Cuánto rato: Una hora' })).toBeSelected();
    pulsar('Cuánto rato: 5 minutos');
    expect(alElegir).toHaveBeenCalledWith(5);
  });
});

describe('CampoDeNombres', () => {
  /** Lo último que se habría guardado. */
  let linea = '';
  function Personas({ de = '' }: { readonly de?: string }) {
    const [valor, setValor] = useState(de);
    linea = valor;
    return (
      <CampoDeNombres
        etiqueta="Por quién"
        anadir="Persona"
        campo="Nombre"
        quitar={(nombre) => `Quitar a ${nombre}`}
        valor={valor}
        alCambiar={setValor}
      />
    );
  }
  const campo = () => screen.getByLabelText('Nombre');
  const puestos = () =>
    screen
      .queryAllByRole('button', { name: /^Quitar a / })
      .map((uno) => uno.props.accessibilityLabel);

  it('se ponen varios seguidos, y se quitan de uno en uno', () => {
    const { UNSAFE_root } = renderizar(<Personas de="Ana" />);
    sePuedeUsar(UNSAFE_root);
    pulsar('Nombre');
    fireEvent.changeText(campo(), 'Luis');
    fireEvent(campo(), 'submitEditing');
    fireEvent.changeText(campo(), 'Marta');
    fireEvent(campo(), 'submitEditing');
    expect(puestos()).toEqual(['Quitar a Ana', 'Quitar a Luis', 'Quitar a Marta']);
    expect(campo().props.value).toBe('');

    pulsar('Quitar a Luis');
    expect(nombresDe(linea)).toEqual(['Ana', 'Marta']);
  });

  it('lo que se deja escrito sin decir que ya está también cuenta', () => {
    renderizar(<Personas />);
    pulsar('Nombre');
    fireEvent.changeText(campo(), 'Ana');
    // Todavía con el cursor dentro: así se guarda si se pulsa «Guardar».
    expect(nombresDe(linea)).toEqual(['Ana']);
    fireEvent(campo(), 'blur');
    expect(puestos()).toEqual(['Quitar a Ana']);
  });

  it('quitar otro mientras se escribe no se lleva lo escrito', () => {
    renderizar(<Personas de="Ana, Luis" />);
    pulsar('Nombre');
    fireEvent.changeText(campo(), 'Mar');
    pulsar('Quitar a Ana');
    expect(campo().props.value).toBe('Mar');
    expect(nombresDe(linea)).toEqual(['Luis', 'Mar']);
  });

  it('propone los que ya se conocen, sin los que ya están', () => {
    function ConConocidos() {
      const [valor, setValor] = useState('Marta Ruiz');
      linea = valor;
      return (
        <CampoDeNombres
          etiqueta="Con quién"
          anadir="Persona"
          campo="Nombre"
          quitar={(nombre) => `Quitar a ${nombre}`}
          conocidos={['Álvaro', 'Marta Ruiz', 'Mario', 'Rosa']}
          valor={valor}
          alCambiar={setValor}
        />
      );
    }
    const { UNSAFE_root } = renderizar(<ConConocidos />);
    expect(screen.queryByRole('button', { name: 'Rosa' })).toBeNull();
    pulsar('Nombre');
    fireEvent.changeText(campo(), 'al');
    sePuedeUsar(UNSAFE_root);
    pulsar('Álvaro');
    // Se puede seguir con otro, y el que se ha puesto ya no se propone.
    fireEvent.changeText(campo(), 'Mar');
    expect(screen.queryByText('Rosa')).toBeNull();
    // Solo su ficha, la de quitarla.
    expect(screen.getAllByText('Marta Ruiz')).toHaveLength(1);
    pulsar('Mario');
    fireEvent(campo(), 'blur');
    expect(nombresDe(linea)).toEqual(['Marta Ruiz', 'Álvaro', 'Mario']);
  });

  it('la misma persona no sale dos veces, ni un nombre vacío', () => {
    renderizar(<Personas de="Ana" />);
    pulsar('Nombre');
    fireEvent.changeText(campo(), 'ana');
    fireEvent(campo(), 'submitEditing');
    fireEvent.changeText(campo(), '   ');
    fireEvent(campo(), 'submitEditing');
    fireEvent(campo(), 'blur');
    expect(puestos()).toEqual(['Quitar a Ana']);
  });
});

describe('Elecciones', () => {
  const alElegir = jest.fn();
  beforeEach(() => alElegir.mockClear());
  const OPCIONES = [
    { valor: 'solo', titulo: 'Solo yo' },
    { valor: 'grupo', titulo: 'Mi grupo', detalle: 'Doce personas' },
  ] as const;

  it('de cada una se oye su nombre, lo que la explica y si es la elegida', () => {
    const { UNSAFE_root } = renderizar(
      <Elecciones titulo="Quién la ve" opciones={OPCIONES} valor="solo" alElegir={alElegir} />,
    );
    sePuedeUsar(UNSAFE_root);
    expect(screen.getByRole('radio', { name: 'Solo yo' }).props.accessibilityState.checked).toBe(
      true,
    );
    const otra = screen.getByRole('radio', { name: 'Mi grupo, Doce personas' });
    expect(otra.props.accessibilityState.checked).toBe(false);
    fireEvent.press(otra);
    expect(alElegir).toHaveBeenCalledWith('grupo');
  });

  it('deshabilitadas no actúan y lo anuncian', () => {
    renderizar(
      <Elecciones
        titulo="Quién la ve"
        opciones={OPCIONES}
        valor={null}
        alElegir={alElegir}
        deshabilitado
      />,
    );
    pulsar('Solo yo', 'radio');
    expect(alElegir).not.toHaveBeenCalled();
    expect(screen.getByRole('radio', { name: 'Solo yo' }).props.accessibilityState.disabled).toBe(
      true,
    );
  });
});

describe('Segmentos', () => {
  const OPCIONES = [
    { valor: 'dia', etiqueta: 'Día' },
    { valor: 'mes', etiqueta: 'Mes', nombre: 'Mes entero' },
  ] as const;

  it('como formas de ver lo mismo, son pestañas', () => {
    const alElegir = jest.fn();
    renderizar(<Segmentos nombre="Ver" opciones={OPCIONES} valor="dia" alElegir={alElegir} />);
    expect(screen.getByRole('tab', { name: 'Día' }).props.accessibilityState.selected).toBe(true);
    pulsar('Mes entero', 'tab');
    expect(alElegir).toHaveBeenCalledWith('mes');
  });

  it('como ajuste, son opciones y se dice cuál está puesta', () => {
    renderizar(
      <Segmentos nombre="Ver" opciones={OPCIONES} valor="mes" alElegir={jest.fn()} esAjuste />,
    );
    expect(screen.queryAllByRole('tab')).toEqual([]);
    expect(screen.getAllByRole('radio').map((uno) => uno.props.accessibilityState.checked)).toEqual(
      [false, true],
    );
  });
});

describe('HojaInferior', () => {
  const alCerrar = jest.fn();
  beforeEach(() => alCerrar.mockClear());
  const montar = () =>
    renderizar(
      <HojaInferior titulo="Elige" alCerrar={alCerrar}>
        <Texto>Lo de dentro</Texto>
      </HojaInferior>,
    );

  it('se cierra con su botón, que se puede tocar y tiene nombre', () => {
    const { UNSAFE_root } = montar();
    sePuedeUsar(UNSAFE_root);
    expect(screen.getByRole('header', { name: 'Elige' })).toBeTruthy();
    pulsar(es.comun.cerrar);
    expect(alCerrar).toHaveBeenCalledTimes(1);
  });

  it('y con el botón del teléfono, sin salir de la pantalla de debajo', () => {
    const atras = simularBotonAtras();
    montar();
    atras.pulsar();
    expect(alCerrar).toHaveBeenCalledTimes(1);
    expect(atras.salirDeLaAplicacion).not.toHaveBeenCalled();
  });

  it('y con el gesto de volver de VoiceOver', () => {
    montar();
    fireEvent(screen.getByText('Lo de dentro'), 'accessibilityEscape');
    expect(alCerrar).toHaveBeenCalledTimes(1);
  });
});

describe('Interruptor', () => {
  it('lo que hace se lee debajo, y el nombre es solo el nombre', () => {
    const alCambiar = jest.fn();
    renderizar(
      <Interruptor
        etiqueta="Copia cifrada"
        explicacion="Solo tú puedes abrirla."
        valor={false}
        alCambiar={alCambiar}
      />,
    );
    expect(screen.getByText('Solo tú puedes abrirla.')).toBeTruthy();
    const interruptor = screen.UNSAFE_getByType(Switch);
    expect(interruptor.props.accessibilityLabel).toBe('Copia cifrada');
    fireEvent(interruptor, 'valueChange', true);
    expect(alCambiar).toHaveBeenCalledWith(true);
  });
});

it('un aviso que lleva a otro sitio es un botón con lo que dice', () => {
  const alPulsar = jest.fn();
  const { UNSAFE_root } = renderizar(
    <AvisoPulsable texto="Tienes 1 cambio por decidir" icono="aviso" alPulsar={alPulsar} />,
  );
  sePuedeUsar(UNSAFE_root);
  pulsar('Tienes 1 cambio por decidir');
  expect(alPulsar).toHaveBeenCalledTimes(1);
});

it('en una lista donde se elige, se dice cuál está elegida; en las demás, nada', () => {
  renderizar(
    <GrupoFilas>
      <Fila titulo="Colombia" elegida alPulsar={jest.fn()} />
      <Fila titulo="Perú" elegida={false} alPulsar={jest.fn()} />
      <Fila titulo="Ayuda" alPulsar={jest.fn()} />
    </GrupoFilas>,
  );
  const estado = (name: string) =>
    screen.getByRole('button', { name }).props.accessibilityState?.selected;
  expect(['Colombia', 'Perú', 'Ayuda'].map(estado)).toEqual([true, false, undefined]);
});

it('una fila que se abre dice si lo está, y guarda el teclado al tocarla', () => {
  const guardar = jest.spyOn(Keyboard, 'dismiss');
  const alAlternar = jest.fn();
  const fila = (abierta: boolean, valor = '30 minutos antes') => (
    <FilaDesplegable
      icono="aviso"
      nombre="Aviso"
      valor={valor}
      abierta={abierta}
      alAlternar={alAlternar}
    >
      <Texto>Lo de dentro</Texto>
    </FilaDesplegable>
  );
  const { rerender } = renderizar(fila(false));
  expect(screen.queryByText('Lo de dentro')).toBeNull();
  pulsar('Aviso: 30 minutos antes');
  expect(alAlternar).toHaveBeenCalledTimes(1);
  expect(guardar).toHaveBeenCalled();

  rerender(fila(true, 'Aviso: 30 minutos antes'));
  // Lo que ya empieza por su nombre no lo repite.
  const boton = screen.getByRole('button', { name: 'Aviso: 30 minutos antes' });
  expect(boton.props.accessibilityState.expanded).toBe(true);
  expect(screen.getByText('Lo de dentro')).toBeTruthy();
});

describe('CampoDeDia', () => {
  function Dia({ de = '' }: { readonly de?: string }) {
    const [valor, setValor] = useState(de);
    return (
      <>
        <CampoDeDia etiqueta="Para cuándo" valor={valor} alCambiar={setValor} />
        <Texto testID="valor">{valor}</Texto>
      </>
    );
  }
  const valor = () => within(screen.getByTestId('valor')).queryByText(/./)?.props.children ?? '';

  it('hoy y mañana, de un toque; y otro toque lo quita', () => {
    // Un miércoles por la tarde en Bogotá.
    fingirHoy('2026-07-15T20:00:00.000Z');
    renderizar(<Dia />);
    const hoy = es.calendario.desdeHoy.hoy;
    const boton = () => screen.getByRole('button', { name: `Para cuándo ${hoy}` });
    fireEvent.press(boton());
    expect(screen.getByTestId('valor').props.children).toBe(diaDe('2026-07-15T20:00:00.000Z'));
    fireEvent.press(boton());
    expect(screen.getByTestId('valor').props.children).toBe('');
  });

  it('uno lejano se dice con su fecha', () => {
    fingirHoy('2026-07-15T20:00:00.000Z');
    renderizar(<Dia de="2026-09-03" />);
    act(() => undefined);
    expect(valor()).toBe('2026-09-03');
    expect(screen.getAllByText(/3 .*sep/i).length).toBeGreaterThan(0);
  });
});
