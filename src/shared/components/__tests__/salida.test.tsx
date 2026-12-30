// Salir de una pantalla con algo a medio escribir: se salga por donde se salga,
// se pregunta antes, y solo si hay algo que perder.
import {
  createNavigationContainerRef,
  NavigationContainer,
  StackActions,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { Keyboard, KeyboardAvoidingView } from 'react-native';
import { create } from 'zustand';

import { ProveedorALaVista } from '@shared/navigation/atras';
import { useHayCambios } from '@shared/navigation/salida';
import { simularBotonAtras } from '@shared/testing/botonAtras';
import { renderizar } from '@shared/testing/renderizar';

import { BotonDeSalida } from '../BotonDeSalida';
import { CampoTexto } from '../CampoTexto';
import type { Encima } from '../CapaEncima';
import { PantallaBase } from '../PantallaBase';
import { Texto } from '../Texto';

const alVolver = jest.fn();
let atras: ReturnType<typeof simularBotonAtras>;

beforeEach(() => {
  alVolver.mockClear();
  atras = simularBotonAtras();
});
afterEach(() => jest.restoreAllMocks());

function Formulario({ inactivo = false }: { readonly inactivo?: boolean }) {
  const [texto, setTexto] = useState('Lo de ayer');
  return (
    <PantallaBase
      titulo="Nota"
      alVolver={alVolver}
      volverInactivo={inactivo}
      sinGuardar={useHayCambios({ texto })}
    >
      <CampoTexto etiqueta="Texto" value={texto} onChangeText={setTexto} />
      <BotonDeSalida etiqueta="Cancelar" onPress={alVolver} />
    </PantallaBase>
  );
}

const escribir = (texto: string): void =>
  fireEvent.changeText(screen.getByLabelText('Texto'), texto);
const pulsar = (nombre: string): void =>
  fireEvent.press(screen.getByRole('button', { name: nombre }));
const pregunta = () => screen.queryByText('¿Salir sin guardar?');

const SALIDAS: readonly (readonly [string, () => Promise<void> | void])[] = [
  ['la flecha', () => pulsar('Volver')],
  ['«Cancelar»', () => pulsar('Cancelar')],
  ['el botón de Android', () => atras.pulsar()],
];

describe.each(SALIDAS)('al salir con %s', (_nombre, salir) => {
  it('sin haber cambiado nada, sale y no pregunta', async () => {
    renderizar(<Formulario />);

    await salir();

    expect(alVolver).toHaveBeenCalledTimes(1);
    expect(pregunta()).toBeNull();
  });

  it('con algo escrito, pregunta antes', async () => {
    renderizar(<Formulario />);
    escribir('Lo de hoy');

    await salir();

    expect(pregunta()).toBeTruthy();
    expect(alVolver).not.toHaveBeenCalled();
  });

  it('quien sigue editando lo encuentra como estaba', async () => {
    renderizar(<Formulario />);
    escribir('Lo de hoy');
    await salir();

    pulsar('Seguir editando');

    expect(pregunta()).toBeNull();
    expect(screen.getByDisplayValue('Lo de hoy')).toBeTruthy();
    expect(alVolver).not.toHaveBeenCalled();
  });

  it('quien confirma, sale', async () => {
    renderizar(<Formulario />);
    escribir('Lo de hoy');
    await salir();

    pulsar('Salir sin guardar');

    expect(alVolver).toHaveBeenCalledTimes(1);
    expect(pregunta()).toBeNull();
  });
});

describe('la pregunta', () => {
  it('deshacer lo escrito la hace innecesaria', () => {
    renderizar(<Formulario />);
    escribir('Lo de hoy');
    escribir('Lo de ayer');

    pulsar('Volver');

    expect(alVolver).toHaveBeenCalledTimes(1);
  });

  it('baja el teclado, que la taparía', () => {
    const bajar = jest.spyOn(Keyboard, 'dismiss');
    renderizar(<Formulario />);
    escribir('Lo de hoy');

    pulsar('Volver');

    expect(bajar).toHaveBeenCalledTimes(1);
  });

  it('el botón de Android la cierra sin salir', async () => {
    renderizar(<Formulario />);
    escribir('Lo de hoy');
    await atras.pulsar();
    await atras.pulsar();

    expect(pregunta()).toBeNull();
    expect(alVolver).not.toHaveBeenCalled();
    expect(atras.salirDeLaAplicacion).not.toHaveBeenCalled();
  });

  it('el gesto de volver de VoiceOver es seguir editando', () => {
    renderizar(<Formulario />);
    escribir('Lo de hoy');
    pulsar('Volver');
    fireEvent(screen.getByText('¿Salir sin guardar?'), 'accessibilityEscape');

    expect(pregunta()).toBeNull();
    expect(alVolver).not.toHaveBeenCalled();
  });

  it('mientras está, el lector de pantalla no llega a lo de detrás', () => {
    renderizar(<Formulario />);
    escribir('Lo de hoy');
    pulsar('Volver');

    expect(screen.queryByRole('button', { name: 'Cancelar' })).toBeNull();
    // Cada sistema mira la suya.
    expect(screen.UNSAFE_getByType(KeyboardAvoidingView).props).toMatchObject({
      accessibilityElementsHidden: true,
      importantForAccessibility: 'no-hide-descendants',
    });
    pulsar('Seguir editando');
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeTruthy();
  });

  it('se retira sola si se guarda mientras tanto, y no vuelve por su cuenta', () => {
    const useSinGuardar = create(() => ({ sinGuardar: true }));
    const Pantalla = () => (
      <PantallaBase titulo="Nota" alVolver={alVolver} sinGuardar={useSinGuardar().sinGuardar} />
    );
    renderizar(<Pantalla />);
    pulsar('Volver');
    expect(pregunta()).toBeTruthy();

    act(() => useSinGuardar.setState({ sinGuardar: false }));
    expect(pregunta()).toBeNull();
    act(() => useSinGuardar.setState({ sinGuardar: true }));

    expect(pregunta()).toBeNull();
    expect(alVolver).not.toHaveBeenCalled();
  });

  it('un botón que hace otra cosa y sale también pasa por ella', () => {
    const archivar = jest.fn();
    renderizar(
      <PantallaBase titulo="Nota" alVolver={alVolver} sinGuardar>
        <BotonDeSalida etiqueta="Archivar" onPress={archivar} />
      </PantallaBase>,
    );

    pulsar('Archivar');
    expect(archivar).not.toHaveBeenCalled();
    pulsar('Salir sin guardar');

    expect(archivar).toHaveBeenCalledTimes(1);
    expect(alVolver).not.toHaveBeenCalled();
  });
});

describe('algo abierto encima', () => {
  const alCerrar = jest.fn();
  beforeEach(() => alCerrar.mockClear());

  const abrir = (sinGuardar = false) =>
    renderizar(
      <PantallaBase
        titulo="Nota"
        alVolver={alVolver}
        sinGuardar={sinGuardar}
        encima={{ titulo: 'Foto 1 de 2', alCerrar, contenido: <Texto>La foto</Texto> }}
      >
        <Texto>Lo que se escribía</Texto>
      </PantallaBase>,
    );

  it('se ve con su título, y lo de debajo sigue montado sin que se pueda leer', () => {
    abrir();

    expect(screen.getByRole('header', { name: 'Foto 1 de 2' })).toBeTruthy();
    expect(screen.getByText('La foto')).toBeTruthy();
    expect(screen.queryByText('Lo que se escribía')).toBeNull();
    expect(screen.getByText('Lo que se escribía', { includeHiddenElements: true })).toBeTruthy();
    // Cada sistema mira la suya.
    expect(screen.UNSAFE_getAllByType(KeyboardAvoidingView)[0]?.props).toMatchObject({
      accessibilityElementsHidden: true,
      importantForAccessibility: 'no-hide-descendants',
    });
  });

  it('se aparta del teclado: si no, lo último quedaría detrás', () => {
    abrir();
    const [debajo, encima] = screen.UNSAFE_getAllByType(KeyboardAvoidingView);
    // Un respiro más: aquí no hay barra, y cuenta con lo que deja libre abajo.
    expect(encima?.props).toMatchObject({
      behavior: 'padding',
      keyboardVerticalOffset: debajo?.props.keyboardVerticalOffset - 8,
    });
  });

  it.each([
    ['volver atrás', () => atras.pulsar()],
    [
      'el gesto de volver de VoiceOver',
      () => fireEvent(screen.getByText('La foto'), 'accessibilityEscape'),
    ],
  ])('%s lo cierra, sin salir y sin preguntar por lo que hay debajo', async (_como, vuelve) => {
    abrir(true);

    await vuelve();

    expect(alCerrar).toHaveBeenCalledTimes(1);
    expect(alVolver).not.toHaveBeenCalled();
    expect(pregunta()).toBeNull();
  });

  it('tiene su propio botón de cerrar', () => {
    abrir();
    pulsar('Cerrar');
    expect(alCerrar).toHaveBeenCalledTimes(1);
  });
});

describe('el botón de Android', () => {
  it('no saca de lo que no se puede dejar a medias', async () => {
    renderizar(<Formulario inactivo />);

    await atras.pulsar();

    expect(alVolver).not.toHaveBeenCalled();
    expect(atras.salirDeLaAplicacion).not.toHaveBeenCalled();
  });

  it('no mueve lo que está tapado', async () => {
    renderizar(
      <ProveedorALaVista value={false}>
        <Formulario />
      </ProveedorALaVista>,
    );

    await atras.pulsar();

    expect(alVolver).not.toHaveBeenCalled();
  });

  it('sin a dónde volver, se lo deja al sistema', async () => {
    renderizar(<PantallaBase titulo="Inicio" />);

    await atras.pulsar();

    expect(atras.salirDeLaAplicacion).toHaveBeenCalledTimes(1);
  });

  it('deja de responder al cerrarse la pantalla', async () => {
    renderizar(<Formulario />).unmount();

    await atras.pulsar();

    expect(alVolver).not.toHaveBeenCalled();
  });
});

describe('dentro de la pila', () => {
  type Rutas = { Portada: undefined; Nota: undefined };
  const Pila = createNativeStackNavigator<Rutas>();
  const navegacion = createNavigationContainerRef<Rutas>();
  interface Caso {
    readonly sinGuardar?: boolean;
    readonly volverInactivo?: boolean;
    readonly alVolver?: () => void;
    readonly encima?: Encima;
  }
  const useCaso = create<Caso>(() => ({}));
  const intentar = jest.fn();

  const Portada = () => <PantallaBase titulo="Portada" />;
  const Nota = () => (
    <PantallaBase titulo="Nota" {...useCaso()}>
      <BotonDeSalida etiqueta="Archivar" onPress={intentar} />
    </PantallaBase>
  );

  function abrirNota(caso: Caso): void {
    intentar.mockClear();
    useCaso.setState(caso, true);
    renderizar(
      <NavigationContainer ref={navegacion}>
        <Pila.Navigator screenOptions={{ headerShown: false }}>
          <Pila.Screen name="Portada" component={Portada} />
          <Pila.Screen name="Nota" component={Nota} />
        </Pila.Navigator>
      </NavigationContainer>,
    );
    act(() => navegacion.navigate('Nota'));
  }
  const donde = () => navegacion.getCurrentRoute()?.name;

  it.each([
    ['deslizar', () => navegacion.dispatch(StackActions.pop(1))],
    ['volver', () => navegacion.goBack()],
  ] as const)('%s no saca de lo que no se puede dejar a medias', (_nombre, atrasEnLaPila) => {
    abrirNota({ volverInactivo: true });

    act(atrasEnLaPila);
    expect(donde()).toBe('Nota');

    act(() => useCaso.setState({ volverInactivo: false }));
    act(atrasEnLaPila);
    expect(donde()).toBe('Portada');
  });

  it.each([
    ['deslizar', () => navegacion.dispatch(StackActions.pop(1))],
    ['volver', () => navegacion.goBack()],
  ] as const)('%s desde un formulario va a donde lleva su flecha', (_nombre, atrasEnLaPila) => {
    abrirNota({ alVolver });

    act(atrasEnLaPila);

    expect(alVolver).toHaveBeenCalledTimes(1);
    expect(donde()).toBe('Nota');
  });

  it.each([
    ['deslizar', () => navegacion.dispatch(StackActions.pop(1))],
    ['volver', () => navegacion.goBack()],
  ] as const)('%s con algo abierto encima lo cierra, y se sigue aquí', (_nombre, atrasEnLaPila) => {
    const alCerrar = jest.fn();
    abrirNota({ sinGuardar: true, encima: { titulo: 'Foto', contenido: null, alCerrar } });

    act(atrasEnLaPila);

    expect(alCerrar).toHaveBeenCalledTimes(1);
    expect(pregunta()).toBeNull();
    expect(donde()).toBe('Nota');
  });

  it('una salida que no llega a salir no deja la puerta abierta', () => {
    // Archivar puede fallar, y entonces se sigue aquí con lo escrito.
    abrirNota({ sinGuardar: true });
    pulsar('Archivar');
    pulsar('Salir sin guardar');
    expect(intentar).toHaveBeenCalledTimes(1);

    act(() => navegacion.dispatch(StackActions.pop(1)));

    expect(pregunta()).toBeTruthy();
    expect(donde()).toBe('Nota');
  });
});
