// Que algo no se pueda dibujar, con la aplicación entera.
//
// El fallo que esto vigila: una sola pantalla que fallaba dejaba la aplicación en blanco. Y
// el que podría traer arreglarlo: que un fallo sirviera para saltarse el bloqueo.
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { inspect } from 'node:util';

import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { act, screen } from '@testing-library/react-native';
import * as AlmacenSeguro from 'expo-secure-store';
import type { ComponentType } from 'react';
import { AccessibilityInfo, AppState, type AppStateStatus } from 'react-native';
import { create } from 'zustand';

import { ErrorApp } from '@shared/errores/erroresApp';
import es from '@shared/i18n/locales/es.json';
import { guardarCuentaLocal } from '@shared/services/auth/cuentaLocal';
import {
  bloquear,
  estaDesbloqueada,
  inicializarCuenta,
} from '@shared/services/keys/servicioClaves';
import { guardarAjustesBloqueo } from '@shared/services/seguridad/ajustesBloqueo';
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

import { Arranque } from '../Arranque';
import { RescateDeRaiz } from '../Rescate';
import { abrir, crear, desbloquear, enInicio, escribir, irA, pulsar } from './laAppEntera';

const { borradores, comun, diario, rescate, seguridad } = es;
const mockUsuario = { id: 'usuario-1', correo: 'ana@ejemplo.invalid' };
const ESCRITO = 'Hoy he dado gracias';

// La barra está fuera de las pantallas, y la puerta, fuera de la navegación: si fallan ellas,
// solo queda la red de la raíz.
type Sitio = 'diario' | 'agenda' | 'barra' | 'puerta';
const mockRoto = create<Partial<Record<Sitio, () => unknown>>>(() => ({}));
const mockVeces = { dibujado: 0 };

/** La de verdad, hasta que se rompe. */
function mockConFallo<P extends object>(Real: ComponentType<P>, sitio: Sitio) {
  return function QuePuedeFallar(props: P) {
    const fallo = mockRoto((rotos) => rotos[sitio]);
    if (fallo !== undefined) {
      mockVeces.dibujado += 1;
      throw fallo();
    }
    return <Real {...props} />;
  };
}
jest.mock('@modules/diario/screens/DiarioContenedor', () => {
  const real = jest.requireActual('@modules/diario/screens/DiarioContenedor');
  return { ...real, DiarioContenedor: mockConFallo(real.DiarioContenedor, 'diario') };
});
jest.mock('@modules/agenda/screens/AgendaContenedor', () => {
  const real = jest.requireActual('@modules/agenda/screens/AgendaContenedor');
  return { ...real, AgendaContenedor: mockConFallo(real.AgendaContenedor, 'agenda') };
});
jest.mock('../BarraDePestanas', () => {
  const real = jest.requireActual('../BarraDePestanas');
  return { ...real, BarraDePestanas: mockConFallo(real.BarraDePestanas, 'barra') };
});
jest.mock('@modules/autenticacion/screens/PantallaDesbloqueo', () => {
  const real = jest.requireActual('@modules/autenticacion/screens/PantallaDesbloqueo');
  return { ...real, PantallaDesbloqueo: mockConFallo(real.PantallaDesbloqueo, 'puerta') };
});

jest.mock('@shared/services/auth/servicioAutenticacion', () => ({
  sesionActual: async () => mockUsuario,
  comprobarSesion: async () => ({ tipo: 'sinRespuesta' }),
  tokenAcceso: async () => null,
  cerrarSesion: async () => undefined,
}));

// La misma cada vez que se abre, como el archivo de un teléfono.
let mockBase: DatabaseSync;
jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: async () => ({
    execAsync: async (sql: string) =>
      mockBase.exec(sql.replace(/pragma journal_mode = WAL;?/i, '')),
    runAsync: async (sql: string, valores: SQLInputValue[] = []) =>
      mockBase.prepare(sql).run(...valores),
    getAllAsync: async (sql: string, valores: SQLInputValue[] = []) =>
      mockBase.prepare(sql).all(...valores),
    getFirstAsync: async (sql: string, valores: SQLInputValue[] = []) =>
      mockBase.prepare(sql).get(...valores) ?? null,
    closeAsync: async () => undefined,
  }),
}));

const oyentes = new Set<(estado: AppStateStatus) => void>();
let consola: jest.SpyInstance[];
let anuncios: jest.SpyInstance;

beforeEach(async () => {
  (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen.clear();
  mockBase = new DatabaseSync(':memory:');
  mockRoto.setState({}, true);
  mockVeces.dibujado = 0;
  oyentes.clear();
  jest.mocked(AppState.addEventListener).mockImplementation((_tipo, oyente) => {
    oyentes.add(oyente);
    return { remove: () => oyentes.delete(oyente) };
  });
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('sin red'));
  // React cuenta en ella cada fallo que recoge una red.
  consola = (['error', 'warn', 'log', 'info', 'debug'] as const).map((nivel) =>
    jest.spyOn(console, nivel).mockImplementation(() => undefined),
  );
  anuncios = jest
    .spyOn(AccessibilityInfo, 'announceForAccessibility')
    .mockImplementation(() => undefined);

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

const romper = (sitio: Sitio, fallo: () => unknown = () => new Error('no se dibuja')) =>
  act(async () => mockRoto.setState({ [sitio]: fallo }));
const arreglar = (sitio: Sitio) => act(async () => mockRoto.setState({ [sitio]: undefined }));

let consultas: QueryClient;
function Sonda() {
  consultas = useQueryClient();
  return null;
}
const montar = () =>
  renderizar(
    <>
      <Sonda />
      <RescateDeRaiz>
        <Arranque />
      </RescateDeRaiz>
    </>,
  );

async function entrar(): Promise<void> {
  montar();
  await screen.findByText(seguridad.bloqueado);
  await desbloquear();
  await enInicio();
}

const sinBloqueo = () =>
  guardarAjustesBloqueo(mockUsuario.id, { pedirAlAbrir: false, segundosDeEspera: 0 });

async function unRatoFuera(): Promise<void> {
  const emitir = (estado: AppStateStatus): void => oyentes.forEach((oyente) => oyente(estado));
  await act(async () => emitir('background'));
  const reloj = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 61_000);
  await act(async () => emitir('active'));
  reloj.mockRestore();
}

const contenido = () => screen.queryByTestId('contenido-privado', { includeHiddenElements: true });
const pestanas = () => screen.queryAllByRole('tab');

describe('una pantalla que falla', () => {
  it('no se lleva las demás ni la barra', async () => {
    await entrar();
    await abrir('diario');
    await romper('diario');

    expect(screen.getByText(rescate.titulo)).toBeTruthy();
    // Dice cuál es: la cabecera sigue siendo la suya.
    expect(screen.getByRole('header', { name: diario.titulo })).toBeTruthy();
    expect(pestanas()).toHaveLength(4);
    await irA('oracion');
    expect((await screen.findAllByText(es.oracion.titulo)).length).toBeGreaterThan(0);
    expect(screen.queryByText(rescate.titulo)).toBeNull();
    // Nadie ha cerrado nada.
    expect(estaDesbloqueada()).toBe(true);
  });

  it('se recupera al volver a intentarlo', async () => {
    await entrar();
    await abrir('diario');
    await romper('diario');
    await arreglar('diario');
    // Sola no: quien la ve decide cuándo.
    expect(screen.getByText(rescate.titulo)).toBeTruthy();

    await pulsar(comun.reintentar);

    expect(await screen.findByText(diario.sinEntradas)).toBeTruthy();
    expect(screen.queryByText(rescate.titulo)).toBeNull();
  });

  it('si vuelve a fallar lo dice, y espera a que se le pida otra vez', async () => {
    await entrar();
    await abrir('diario');
    await romper('diario');
    expect(screen.getByText(rescate.texto)).toBeTruthy();
    const porIntento = mockVeces.dibujado;

    await pulsar(comun.reintentar);

    expect(screen.getByText(rescate.otraVez)).toBeTruthy();
    expect(screen.queryByText(rescate.texto)).toBeNull();
    // Lo que tarda en rendirse React, y nada más.
    expect(mockVeces.dibujado).toBeLessThanOrEqual(2 * porIntento);
    const hasta = mockVeces.dibujado;
    await act(async () => new Promise((listo) => setTimeout(listo, 300)));
    expect(mockVeces.dibujado).toBe(hasta);
  });

  it.each([
    ['la flecha', () => pulsar(comun.volver)],
    ['el botón de Android', async (atras: ReturnType<typeof simularBotonAtras>) => atras.pulsar()],
  ] as const)('se deja con %s', async (_como, volver) => {
    const atras = simularBotonAtras();
    await entrar();
    await abrir('diario');
    await romper('diario');

    await volver(atras);

    expect(await enInicio()).toBeTruthy();
    expect(screen.queryByText(rescate.titulo)).toBeNull();
    expect(atras.salirDeLaAplicacion).not.toHaveBeenCalled();
  });

  it('lo que se estaba escribiendo se encuentra al volver a abrirlo', async () => {
    await entrar();
    await crear('diario');
    await escribir(diario.campoCuerpo, ESCRITO);
    // En el acto: todavía no ha dado tiempo a la copia de cada poco.
    await romper('diario');
    // Escribiendo no había barra. Ahora hace falta para salir.
    expect(pestanas()).toHaveLength(4);
    await arreglar('diario');
    await pulsar(comun.volver);
    await pulsar(borradores.seguir.journal_entries);

    expect(await screen.findByDisplayValue(ESCRITO)).toBeTruthy();
  });

  it('una pestaña se intenta sola con lo siguiente que se le pide', async () => {
    await entrar();
    await irA('agenda');
    await romper('agenda');
    expect(screen.getByText(rescate.titulo)).toBeTruthy();
    // En la primera de una pestaña no hay a dónde volver.
    expect(screen.queryByRole('button', { name: comun.volver })).toBeNull();
    await irA('inicio');
    await arreglar('agenda');

    await crear('agenda');

    expect(screen.queryByText(rescate.titulo)).toBeNull();
    expect(await screen.findByRole('button', { name: comun.guardar })).toBeTruthy();
  });
});

describe('si falla lo que hay alrededor', () => {
  it('en el acto no queda nada abierto, y al seguir pasa por el bloqueo', async () => {
    await entrar();
    await abrir('diario');
    await screen.findByText(diario.sinEntradas);
    expect(consultas.getQueryCache().getAll()).not.toHaveLength(0);

    await romper('barra');

    expect(screen.getByText(rescate.titulo)).toBeTruthy();
    expect(contenido()).toBeNull();
    expect(estaDesbloqueada()).toBe(false);
    expect(consultas.getQueryCache().getAll()).toHaveLength(0);
    expect(useEstadoSesion.getState()).toMatchObject({
      fase: 'comprobando',
      usuario: null,
      dispositivoId: null,
    });

    await arreglar('barra');
    await pulsar(rescate.abrir);

    expect(await screen.findByText(seguridad.bloqueado)).toBeTruthy();
    expect(estaDesbloqueada()).toBe(false);
    expect(contenido()).toBeNull();

    await desbloquear();
    expect(await enInicio()).toBeTruthy();
    expect(pestanas()).toHaveLength(4);
  });

  it('con la puerta delante, sigue haciendo falta abrirla', async () => {
    await entrar();
    await unRatoFuera();
    expect(screen.getByText(seguridad.bloqueado)).toBeTruthy();

    await romper('puerta');
    expect(screen.getByText(rescate.titulo)).toBeTruthy();
    expect(contenido()).toBeNull();
    await arreglar('puerta');
    await pulsar(rescate.abrir);

    expect(await screen.findByText(seguridad.bloqueado)).toBeTruthy();
    expect(contenido()).toBeNull();
    expect(estaDesbloqueada()).toBe(false);
  });

  it('lo que se abriera con el rescate delante se vuelve a cerrar al seguir', async () => {
    await entrar();
    await romper('barra');
    // Alguien se estaba identificando, y el teléfono contesta tarde.
    const { reanudarSesion } = jest.requireActual<
      typeof import('@modules/autenticacion/use-cases/accesoACuenta')
    >('@modules/autenticacion/use-cases/accesoACuenta');
    await act(async () => {
      await reanudarSesion({ identificado: true });
      useEstadoSesion.getState().abrirSesion(mockUsuario, 'dispositivo-1');
    });
    expect(estaDesbloqueada()).toBe(true);
    await arreglar('barra');

    await pulsar(rescate.abrir);

    expect(await screen.findByText(seguridad.bloqueado)).toBeTruthy();
    expect(estaDesbloqueada()).toBe(false);
  });

  it('sin bloqueo puesto entra directo', async () => {
    await sinBloqueo();
    montar();
    await enInicio();
    await romper('barra');
    await arreglar('barra');

    await pulsar(rescate.abrir);

    expect(await enInicio()).toBeTruthy();
    expect(estaDesbloqueada()).toBe(true);
  });

  it('lo que se escribía se guarda antes de cerrar las claves', async () => {
    await sinBloqueo();
    montar();
    await enInicio();
    await crear('diario');
    await escribir(diario.campoCuerpo, ESCRITO);
    await romper('barra');
    expect(estaDesbloqueada()).toBe(false);
    await arreglar('barra');

    await pulsar(rescate.abrir);
    await enInicio();
    await pulsar(borradores.seguir.journal_entries);

    expect(await screen.findByDisplayValue(ESCRITO)).toBeTruthy();
  });

  it('si no se arregla, no da vueltas', async () => {
    await sinBloqueo();
    montar();
    await enInicio();
    await romper('barra');

    await pulsar(rescate.abrir);

    expect(await screen.findByText(rescate.otraVez)).toBeTruthy();
    const hasta = mockVeces.dibujado;
    await act(async () => new Promise((listo) => setTimeout(listo, 300)));
    expect(mockVeces.dibujado).toBe(hasta);
    expect(estaDesbloqueada()).toBe(false);
  });
});

describe('del fallo no se cuenta nada', () => {
  const SECRETO = 'lo que solo sabía mi diario';
  const conSecreto = {
    'el mensaje': () => new Error(SECRETO),
    'la causa': () => new Error('no se dibuja', { cause: new Error(SECRETO) }),
    'lo que lleve además': () =>
      new ErrorApp({
        codigo: 'X',
        categoria: 'cifrado',
        claveMensaje: 'errores.cargar',
        puedeReintentarse: false,
        contexto: { valor: SECRETO },
      }),
  };
  const mundo = globalThis as { __DEV__?: boolean };

  afterEach(() => {
    mundo.__DEV__ = true;
  });

  it.each(
    Object.entries(conSecreto).flatMap(([que, fallo]) =>
      (['diario', 'barra'] as const).map((sitio) => [que, sitio, fallo] as const),
    ),
  )('%s no sale ni en pantalla ni en la consola (%s)', async (_que, sitio, fallo) => {
    await entrar();
    await abrir('diario');
    mundo.__DEV__ = false;

    await romper(sitio, fallo);

    expect(screen.getByText(rescate.titulo)).toBeTruthy();
    expect(JSON.stringify(screen.toJSON())).not.toContain(SECRETO);
    const contado = consola.flatMap((nivel) => nivel.mock.calls as unknown[][]);
    // React sí lo cuenta: si no, esto no estaría mirando nada.
    expect(contado).not.toHaveLength(0);
    expect(inspect(contado, { depth: 8, showHidden: true })).not.toContain(SECRETO);
  });
});

describe('quien no ve la pantalla', () => {
  it('se entera de lo que ha pasado, y de que ha vuelto a pasar', async () => {
    await entrar();
    await abrir('diario');
    anuncios.mockClear();

    await romper('diario');
    expect(anuncios).toHaveBeenLastCalledWith(`${rescate.titulo}. ${rescate.texto}`);
    await pulsar(comun.reintentar);
    expect(anuncios).toHaveBeenLastCalledWith(`${rescate.titulo}. ${rescate.otraVez}`);

    await pulsar(comun.volver);
    await arreglar('diario');
    await romper('barra');
    expect(anuncios).toHaveBeenLastCalledWith(`${rescate.titulo}. ${rescate.texto}`);
    for (const malos of [sinNombre, sinRol, demasiadoPequenos]) {
      expect(malos(interactivosDe(screen.UNSAFE_root))).toEqual([]);
    }
  });

  it('con el bloqueo delante no oye lo que pasa debajo', async () => {
    await entrar();
    await abrir('diario');
    await unRatoFuera();
    anuncios.mockClear();

    await romper('diario');
    expect(anuncios).not.toHaveBeenCalled();
    expect(screen.queryByText(rescate.titulo)).toBeNull();

    // Al abrir es lo que se encuentra.
    await desbloquear();
    expect(await screen.findByText(rescate.titulo)).toBeTruthy();
    expect(anuncios).toHaveBeenCalledWith(`${rescate.titulo}. ${rescate.texto}`);
  });
});
