// Volver atrás en la aplicación de verdad, con su navegación.
//
// El fallo que esto vigila: desde un formulario, el botón de Android saltaba a
// la portada y lo escrito se perdía sin preguntar.
import { act, screen, waitFor } from '@testing-library/react-native';
import { StackActions, TabActions } from '@react-navigation/native';
import * as AlmacenSeguro from 'expo-secure-store';
import { AppState, type AppStateStatus } from 'react-native';

import es from '@shared/i18n/locales/es.json';
import { guardarCuentaLocal } from '@shared/services/auth/cuentaLocal';
import { bloquear, inicializarCuenta } from '@shared/services/keys/servicioClaves';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { simularBotonAtras } from '@shared/testing/botonAtras';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { Arranque } from '../Arranque';
import { abrir, crear, desbloquear, enInicio, escribir, irA, pulsar } from './laAppEntera';

const { diario, pulso, seguridad } = es;

const mockUsuario = { id: 'usuario-1', correo: 'ana@ejemplo.invalid' };

/** La navegación de dentro, para hacerle lo que hace el gesto del iPhone. */
const mockNavegacion: { current: { dispatch: (accion: unknown) => void } | null } = {
  current: null,
};
jest.mock('@react-navigation/native', () => {
  const real = jest.requireActual('@react-navigation/native');
  return {
    ...real,
    useNavigationContainerRef: () => {
      mockNavegacion.current = real.createNavigationContainerRef();
      const { useState } = jest.requireActual('react');
      const [referencia] = useState(mockNavegacion.current);
      mockNavegacion.current = referencia;
      return referencia;
    },
  };
});
jest.mock('@shared/services/auth/servicioAutenticacion', () => ({
  sesionActual: async () => mockUsuario,
  comprobarSesion: async () => ({ tipo: 'sinRespuesta' }),
  tokenAcceso: async () => null,
  cerrarSesion: async () => undefined,
}));

const oyentes = new Set<(estado: AppStateStatus) => void>();
let atras: ReturnType<typeof simularBotonAtras>;

beforeEach(async () => {
  (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen.clear();
  oyentes.clear();
  jest.mocked(AppState.addEventListener).mockImplementation((_tipo, oyente) => {
    oyentes.add(oyente);
    return { remove: () => oyentes.delete(oyente) };
  });
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('sin red'));
  atras = simularBotonAtras();

  const material = await inicializarCuenta({ usuarioId: mockUsuario.id, llave: llaveDePrueba() });
  await guardarCuentaLocal({
    usuario: mockUsuario,
    dispositivoId: 'dispositivo-1',
    sobres: material.sobresClaves,
    sobrePorSubir: null,
    correoPorCambiar: null,
  });
  bloquear();
  useEstadoSesion.setState({ fase: 'comprobando', usuario: null, dispositivoId: null });
});

afterEach(() => jest.restoreAllMocks());

const escrito = () => screen.queryByDisplayValue('Hoy he dado gracias');
const pregunta = () => screen.queryByText(es.salida.titulo);
const enLaLista = () => screen.findByText(diario.sinEntradas);
const enLaPortada = enInicio;

async function entrar(): Promise<void> {
  renderizar(<Arranque />);
  await desbloquear();
  await enLaPortada();
}

async function abrirElDiario({ escribiendo }: { readonly escribiendo: boolean }): Promise<void> {
  await entrar();
  await abrir('diario');
  await enLaLista();
  await crear('diario');
  await screen.findByLabelText(diario.campoCuerpo);
  if (escribiendo) await escribir(diario.campoCuerpo, 'Hoy he dado gracias');
}

/** Lo que manda la pila nativa cuando se desliza desde el borde. */
const deslizar = (): Promise<void> =>
  act(async () => mockNavegacion.current?.dispatch(StackActions.pop(1)));

describe.each([
  ['el botón de Android', () => atras.pulsar()],
  ['el gesto del iPhone', deslizar],
] as const)('%s', (_nombre, volver) => {
  it('desde un formulario vuelve a su lista, y desde ella a la portada', async () => {
    await abrirElDiario({ escribiendo: false });

    await volver();
    expect(await enLaLista()).toBeTruthy();
    expect(screen.queryByRole('button', { name: es.inicio.abrirPerfil })).toBeNull();

    await volver();
    expect(await enLaPortada()).toBeTruthy();
  });

  it('con algo escrito pregunta, y quien sigue lo tiene todo ahí', async () => {
    await abrirElDiario({ escribiendo: true });

    await volver();
    expect(pregunta()).toBeTruthy();
    await pulsar('Seguir editando');

    expect(escrito()).toBeTruthy();
  });

  it('quien sale sin guardar llega a la lista, no a la portada', async () => {
    await abrirElDiario({ escribiendo: true });

    await volver();
    await pulsar('Salir sin guardar');

    expect(await enLaLista()).toBeTruthy();
  });

  it('una pantalla de la pila que es ella misma un formulario también pregunta', async () => {
    await entrar();
    await pulsar(pulso.masRespuestas);
    await escribir(new RegExp(pulso.campoNota), 'Ha sido un día largo');

    await volver();
    expect(pregunta()).toBeTruthy();
    await pulsar('Salir sin guardar');

    expect(await enLaPortada()).toBeTruthy();
  });
});

it('tocar la pestaña en la que ya se está lleva a la portada', async () => {
  await entrar();
  await abrir('diario');
  await enLaLista();

  await irA('inicio');

  expect(await enLaPortada()).toBeTruthy();
});

describe('lo que no se ve no responde', () => {
  it('un formulario de otra pestaña se queda como estaba', async () => {
    await abrirElDiario({ escribiendo: true });
    // Mientras se escribe no hay barra, pero tocar un aviso sí cambia de pestaña.
    await act(async () => mockNavegacion.current?.dispatch(TabActions.jumpTo('Agenda')));
    await screen.findByRole('tab', { name: es.agenda.vistas.dia });

    await atras.pulsar();

    // De vuelta en Inicio, con lo escrito y sin que nadie haya preguntado nada.
    expect(escrito()).toBeTruthy();
    expect(pregunta()).toBeNull();
    expect(atras.salirDeLaAplicacion).not.toHaveBeenCalled();
  });

  it('bloqueada, sale de la aplicación y no toca lo de debajo', async () => {
    await abrirElDiario({ escribiendo: true });
    await act(async () => oyentes.forEach((oyente) => oyente('background')));
    const reloj = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 61_000);
    await act(async () => oyentes.forEach((oyente) => oyente('active')));
    reloj.mockRestore();
    expect(screen.getByText(seguridad.bloqueado)).toBeTruthy();

    await atras.pulsar();
    expect(atras.salirDeLaAplicacion).toHaveBeenCalledTimes(1);
    await desbloquear();

    await waitFor(() => expect(escrito()).toBeTruthy());
    expect(pregunta()).toBeNull();
    // Ya abierta, vuelve a mandar la pantalla.
    await atras.pulsar();
    expect(pregunta()).toBeTruthy();
    expect(atras.salirDeLaAplicacion).toHaveBeenCalledTimes(1);
  });
});
