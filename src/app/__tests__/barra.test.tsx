// La barra de pestañas, en su sitio y legible.
//
// El fallo que esto vigila solo se veía en un teléfono: allí ganaban los
// `start: 0` y `end: 0` de React Navigation, y la barra iba de borde a borde.
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as AlmacenSeguro from 'expo-secure-store';
import { Platform, StyleSheet, type ViewStyle } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';

import es from '@shared/i18n/locales/es.json';
import { guardarCuentaLocal } from '@shared/services/auth/cuentaLocal';
import { bloquear, inicializarCuenta } from '@shared/services/keys/servicioClaves';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { simularBotonAtras } from '@shared/testing/botonAtras';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';
import { BARRA_PESTANAS } from '@shared/theme/dimensiones';
import { coloresClaro } from '@shared/theme/tokens';

import { Arranque } from '../Arranque';
import { crear, desbloquear, enInicio, escribir, estaEn, irA, pulsar } from './laAppEntera';

const mockUsuario = { id: 'usuario-1', correo: 'ana@ejemplo.invalid' };

jest.mock('@shared/services/auth/servicioAutenticacion', () => ({
  sesionActual: async () => mockUsuario,
  comprobarSesion: async () => ({ tipo: 'sinRespuesta' }),
  tokenAcceso: async () => null,
  cerrarSesion: async () => undefined,
}));

const estiloDe = (nodo: ReactTestInstance): ViewStyle =>
  StyleSheet.flatten(nodo.props.style as ViewStyle) ?? {};

/** De la pestaña hacia fuera, hasta lo que flota. */
function barra(): ReactTestInstance {
  let nodo: ReactTestInstance | null = screen.getByRole('tab', { name: es.navegacion.biblia });
  while (nodo !== null && estiloDe(nodo).height !== BARRA_PESTANAS.alto) nodo = nodo.parent;
  if (nodo === null) throw new Error('No se encuentra la barra');
  return nodo;
}

const colores = (nodo: ReactTestInstance): unknown[] =>
  nodo.findAll((n) => typeof n.type === 'string').map((n) => estiloDe(n).backgroundColor);

beforeEach(async () => {
  (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen.clear();
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('sin red'));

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

async function entrar(): Promise<void> {
  renderizar(<Arranque />);
  await desbloquear();
  await enInicio();
}

it('se separa de los dos bordes también en un teléfono', async () => {
  await entrar();

  const estilo = estiloDe(barra());
  expect(estilo.left).toBe(BARRA_PESTANAS.margenLateral);
  expect(estilo.right).toBe(BARRA_PESTANAS.margenLateral);
});

it.each([
  ['android', coloresClaro.barraNitida],
  ['ios', coloresClaro.barra],
] as const)('en %s lleva el cristal que le toca', async (sistema, cristal) => {
  jest.replaceProperty(Platform, 'OS', sistema);
  await entrar();

  expect(colores(barra())).toContain(cristal);
});

const { agenda, comun, diario, navegacion, oracion } = es;
const nombres = Object.values(navegacion);

it('son cuatro pestañas, y se dice en cuál se está', async () => {
  await entrar();
  expect(screen.getAllByRole('tab').map(({ props }) => props.accessibilityLabel)).toEqual(nombres);
  await irA('oracion');
  await estaEn('oracion');
  expect(
    nombres.filter(
      (name) => screen.getByRole('tab', { name }).props.accessibilityState.selected === true,
    ),
  ).toEqual([navegacion.oracion]);
});

it('mientras se escribe no está: ahí se guarda o se cierra', async () => {
  await entrar();
  await crear('diario');
  await screen.findByLabelText(diario.campoTitulo);
  await waitFor(() => expect(screen.queryByRole('tab', { name: navegacion.biblia })).toBeNull());
  await pulsar(comun.cerrar);
  expect(await screen.findByRole('tab', { name: navegacion.biblia })).toBeTruthy();
});

describe('el «+»', () => {
  const opciones = Object.values(es.crear)
    .flatMap((una) => (typeof una === 'string' || !('titulo' in una) ? [] : [una.titulo]))
    // Un sitio, y no algo que se empiece: con sus dos botones dentro.
    .concat(es.finanzas.titulo);
  const abierto = () => screen.queryByRole('button', { name: opciones[0]! }) !== null;

  it('enseña todo lo que se puede empezar, y se cierra sin elegir nada', async () => {
    const atras = simularBotonAtras();
    await entrar();
    expect(abierto()).toBe(false);
    await pulsar(es.crear.abrir);
    // Por lo que se oye: debajo, Inicio tiene ideas de metas con las mismas palabras a la vista.
    for (const nombre of opciones) expect(screen.getByLabelText(nombre)).toBeTruthy();
    for (const malos of [sinNombre, sinRol, demasiadoPequenos]) {
      expect(malos(interactivosDe(screen.UNSAFE_root))).toEqual([]);
    }
    // El mismo botón lo cierra, y lo dice.
    await pulsar(comun.cerrar);
    expect(abierto()).toBe(false);

    await pulsar(es.crear.abrir);
    await atras.pulsar();
    expect(abierto()).toBe(false);
    expect(atras.salirDeLaAplicacion).not.toHaveBeenCalled();

    // Y el gesto de volver de VoiceOver.
    await pulsar(es.crear.abrir);
    fireEvent(screen.getByRole('button', { name: opciones[0]! }), 'accessibilityEscape');
    expect(abierto()).toBe(false);

    // Y tocar una pestaña, también.
    await pulsar(es.crear.abrir);
    await irA('agenda');
    expect(abierto()).toBe(false);
    await estaEn('agenda');
  });

  it.each([
    ['agenda', agenda.escribir.frase],
    ['diario', diario.campoTitulo],
    ['peticion', oracion.campoTitulo],
    ['habito', es.habitos.campoTitulo],
    ['recuerdo', es.memorial.campoTitulo],
    ['sermon', es.sermones.campoTexto],
  ] as const)('«%s» se abre en blanco, y al cerrarlo se vuelve a Inicio', async (que, campo) => {
    await entrar();
    await crear(que);
    expect((await screen.findByLabelText(campo)).props.value).toBe('');
    await pulsar(comun.cerrar);
    await estaEn('inicio');
    await waitFor(() => expect(screen.queryByLabelText(campo)).toBeNull());
    await enInicio();
  });

  it('desde otra pestaña se vuelve a ella, también al guardar', async () => {
    await entrar();
    await irA('agenda');
    await crear('peticion');
    await escribir(oracion.campoTitulo, 'Por el viaje');
    await pulsar(comun.guardar);
    await estaEn('agenda');

    // Desde su propia lista, a la lista.
    await irA('oracion');
    expect(await screen.findByText('Por el viaje')).toBeTruthy();
    await crear('peticion');
    await screen.findByLabelText(oracion.campoTitulo);
    await pulsar(comun.cerrar);
    await estaEn('oracion');

    // Y lo que cuelga de Inicio, igual.
    await crear('diario');
    await screen.findByLabelText(diario.campoTitulo);
    await pulsar(comun.cerrar);
    await estaEn('oracion');
    await irA('inicio');
    await enInicio();
  });

  it('las cuentas se abren desde él, y al salir se vuelve a donde se estaba', async () => {
    const atras = simularBotonAtras();
    await entrar();
    await irA('biblia');
    await pulsar(es.crear.abrir);
    await pulsar(es.finanzas.titulo);
    expect(
      await screen.findByRole('header', { name: es.finanzas.empezar.moneda.titulo }),
    ).toBeTruthy();
    await atras.pulsar();
    await estaEn('biblia');
  });
});
