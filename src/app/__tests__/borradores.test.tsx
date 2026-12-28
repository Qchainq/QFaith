// Encontrar en Inicio lo que se dejó a medias, con la aplicación entera.
//
// La base es la misma cada vez que se abre, como el archivo de un teléfono: lo
// que aparezca al volver tiene que haber pasado por ella.
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as AlmacenSeguro from 'expo-secure-store';
import { AppState, type AppStateStatus } from 'react-native';

import type { Pendiente } from '@modules/borradores/models/borrador';
import { crearRepositorioBorradores } from '@modules/borradores/repositories/repositorioBorradores';
import { crearAlmacenSqlite } from '@shared/database/almacenSqlite';
import { crearEjecutorExpo } from '@shared/database/ejecutorExpo';
import es from '@shared/i18n/locales/es.json';
import { guardarCuentaLocal } from '@shared/services/auth/cuentaLocal';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
} from '@shared/services/keys/servicioClaves';
import { guardarAjustesBloqueo } from '@shared/services/seguridad/ajustesBloqueo';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { Arranque } from '../Arranque';

const { borradores, diario, oracion, salida } = es;
const mockUsuario = { id: 'usuario-1', correo: 'ana@ejemplo.invalid' };

jest.mock('@shared/services/auth/servicioAutenticacion', () => ({
  sesionActual: async () => mockUsuario,
  comprobarSesion: async () => ({ tipo: 'sinRespuesta' }),
  tokenAcceso: async () => null,
  cerrarSesion: async () => undefined,
}));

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

async function dejarLaCuentaEnElTelefono(): Promise<void> {
  const material = await inicializarCuenta({ usuarioId: mockUsuario.id, llave: llaveDePrueba() });
  await guardarCuentaLocal({
    usuario: mockUsuario,
    dispositivoId: 'dispositivo-1',
    sobres: material.sobresClaves,
    sobrePorSubir: null,
    correoPorCambiar: null,
  });
}

beforeEach(async () => {
  (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen.clear();
  mockBase = new DatabaseSync(':memory:');
  oyentes.clear();
  jest.mocked(AppState.addEventListener).mockImplementation((_tipo, oyente) => {
    oyentes.add(oyente);
    return { remove: () => oyentes.delete(oyente) };
  });
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('sin red'));
  await guardarAjustesBloqueo(mockUsuario.id, { pedirAlAbrir: false, segundosDeEspera: 0 });
  await dejarLaCuentaEnElTelefono();
});
afterEach(() => jest.restoreAllMocks());

function abrirDesdeCero(): { cerrar: () => void } {
  bloquear();
  useEstadoSesion.setState({ fase: 'comprobando', usuario: null, dispositivoId: null });
  const { unmount } = renderizar(<Arranque />);
  return { cerrar: () => unmount() };
}
const enElTelefono = () => mockBase.prepare('select tipo, clave, sobre from borradores').all();
const pulsar = async (nombre: string | RegExp): Promise<void> => {
  fireEvent.press((await screen.findAllByRole('button', { name: nombre })).at(-1)!);
};
const inicio = () => screen.findByRole('button', { name: 'Diario espiritual' });
const escribir = async (etiqueta: string, texto: string): Promise<void> => {
  fireEvent.changeText(await screen.findByLabelText(etiqueta), texto);
};
const pasarASegundoPlano = async (): Promise<void> => {
  const antes = enElTelefono().length;
  await act(async () => oyentes.forEach((oyente) => oyente('background')));
  await waitFor(() => expect(enElTelefono().length).toBeGreaterThan(antes));
};
async function dejarAMedias(enDiario: boolean, enOracion: boolean): Promise<void> {
  const abierta = abrirDesdeCero();
  await inicio();
  if (enDiario) {
    await pulsar('Diario espiritual');
    await pulsar(diario.nueva);
    await escribir(diario.campoTitulo, 'Un día largo');
    await pasarASegundoPlano();
  }
  abierta.cerrar();
  if (!enOracion) return;
  const otra = abrirDesdeCero();
  await inicio();
  await pulsar(/^Oración/);
  await pulsar(oracion.nueva);
  await escribir(oracion.campoTitulo, 'Por el viaje');
  await pasarASegundoPlano();
  otra.cerrar();
}

it('Inicio lo ofrece sin contar qué es, y lleva derecho a terminarlo', async () => {
  await dejarAMedias(true, false);
  expect(JSON.stringify(enElTelefono())).not.toContain('Un día largo');

  abrirDesdeCero();
  expect(await screen.findByText(borradores.pendiente)).toBeTruthy();
  expect(screen.queryByText(/Un día largo/)).toBeNull();
  await pulsar(borradores.seguir.journal_entries);

  expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
  expect(screen.getByLabelText(diario.campoTitulo).props.value).toBe('Un día largo');
  await escribir(diario.campoCuerpo, 'Hasta el río.');
  await pulsar('Guardar');
  expect(await screen.findByText('Un día largo')).toBeTruthy();
  await pulsar('Volver');
  await inicio();
  await esperarQueSeVaya(() => screen.queryByText(borradores.pendiente));
  expect(enElTelefono()).toEqual([]);
});

it('una petición se abre en su pestaña, también si ya estaba abierta', async () => {
  await dejarAMedias(false, true);
  abrirDesdeCero();
  await inicio();
  // La pestaña ya montada, con su lista delante.
  await pulsar(/^Oración/);
  await screen.findByRole('button', { name: oracion.nueva });
  await pulsar(/^Inicio/);

  await pulsar(borradores.seguir.prayers);
  expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
  expect(screen.getByLabelText(oracion.campoTitulo).props.value).toBe('Por el viaje');

  // Pedir lo mismo otra vez vuelve a abrirlo.
  await pulsar(/^Inicio/);
  await pulsar(borradores.seguir.prayers);
  await waitFor(() =>
    expect(screen.getByLabelText(oracion.campoTitulo).props.value).toBe('Por el viaje'),
  );
});

describe('con otra petición abierta en su pestaña', () => {
  beforeEach(async () => {
    const primera = abrirDesdeCero();
    await inicio();
    await pulsar(/^Oración/);
    await pulsar(oracion.nueva);
    await escribir(oracion.campoTitulo, 'La de siempre');
    await pulsar('Guardar');
    await screen.findByText('La de siempre');
    primera.cerrar();
    await dejarAMedias(false, true);

    abrirDesdeCero();
    await inicio();
    await pulsar(/^Oración/);
    fireEvent.press(await screen.findByText('La de siempre'));
    await screen.findByRole('button', { name: 'Eliminar' });
  });
  const abierta = (): string => screen.getByLabelText(oracion.campoTitulo).props.value;

  it('si solo se estaba leyendo, se cambia por la que se dejó a medias', async () => {
    await pulsar(/^Inicio/);
    await pulsar(borradores.seguir.prayers);

    expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
    expect(abierta()).toBe('Por el viaje');
    // Es la nueva, no la otra con otro texto.
    expect(screen.queryByRole('button', { name: 'Eliminar' })).toBeNull();
    await pulsar('Guardar');
    expect(await screen.findByText('Por el viaje')).toBeTruthy();
    expect(screen.getByText('La de siempre')).toBeTruthy();
  });

  it('si tiene algo escrito, sigue ahí', async () => {
    await escribir(oracion.campoTitulo, 'La de siempre, con más');
    await pulsar(/^Inicio/);
    await pulsar(borradores.seguir.prayers);

    await act(async () => new Promise((seguir) => setTimeout(seguir, 50)));
    expect(abierta()).toBe('La de siempre, con más');
  });
});

it.each<{ tipo: Pendiente['tipo']; clave: string; valores: Record<string, unknown>; seVe: string }>(
  [
    {
      tipo: 'spiritual_pulses',
      clave: '2026-08-03',
      valores: { estado: 'triste', nota: 'Ha sido una semana larga.' },
      seVe: '3 de agosto de 2026',
    },
    {
      tipo: 'reading_progress',
      clave: 'plan-1:2',
      valores: { reflexion: 'Ha sido una semana larga.' },
      seVe: 'Ha sido una semana larga.',
    },
    {
      tipo: 'bible_notes',
      clave: 'traduccion-1:PSA:23',
      valores: { texto: 'Ha sido una semana larga.' },
      seVe: 'Salmos 23',
    },
    {
      tipo: 'sermon_actions',
      clave: 'accion',
      valores: { texto: 'Ha sido una semana larga.', fecha: '' },
      seVe: 'Añadir algo que quieras hacer',
    },
  ],
)('desde Inicio se llega a lo que se dejó en $tipo', async ({ tipo, clave, valores, seVe }) => {
  const vacio = Object.fromEntries(
    Object.keys(valores).map((campo) => [campo, campo === 'estado' ? null : '']),
  );
  const base = await crearAlmacenSqlite(await crearEjecutorExpo(), mockUsuario.id);
  await crearRepositorioBorradores({
    almacen: base,
    usuarioId: mockUsuario.id,
    claveDeDominio,
    claveHash: () => clavesDerivadas().claveHash,
  }).guardar({ tipo, clave }, { partida: vacio, valores });

  abrirDesdeCero();
  await screen.findByText(borradores.pendiente);
  expect(screen.queryByText(/semana larga/)).toBeNull();
  await pulsar(borradores.seguir[tipo]);

  expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
  expect(screen.getByText(seVe)).toBeTruthy();
  expect(JSON.stringify(screen.toJSON())).toContain('Ha sido una semana larga.');
});

it('con varias cosas a medias hay un botón para cada una', async () => {
  await dejarAMedias(true, true);

  abrirDesdeCero();

  expect(await screen.findByRole('button', { name: borradores.seguir.prayers })).toBeTruthy();
  expect(screen.getByRole('button', { name: borradores.seguir.journal_entries })).toBeTruthy();
  expect(screen.getAllByText(borradores.pendiente)).toHaveLength(1);
});

it('sin nada a medias, Inicio no dice nada', async () => {
  abrirDesdeCero();
  await inicio();
  await act(async () => new Promise((seguir) => setTimeout(seguir, 50)));

  expect(screen.queryByText(borradores.pendiente)).toBeNull();
});

it('quien sale sin guardar deja de verlo en Inicio', async () => {
  await dejarAMedias(true, false);
  abrirDesdeCero();
  await pulsar(borradores.seguir.journal_entries);
  await screen.findByText(borradores.recuperado);

  await pulsar('Volver');
  await pulsar(salida.salir);
  await pulsar('Volver');

  await inicio();
  await esperarQueSeVaya(() => screen.queryByText(borradores.pendiente));
  expect(enElTelefono()).toEqual([]);
});

it('lo que se deja escribiendo aparece en Inicio sin reabrir la aplicación', async () => {
  abrirDesdeCero();
  await inicio();
  await pulsar(/^Oración/);
  await pulsar(oracion.nueva);
  await escribir(oracion.campoTitulo, 'Por el viaje');
  await pasarASegundoPlano();
  await act(async () => oyentes.forEach((oyente) => oyente('active')));

  await pulsar(/^Inicio/);

  expect(await screen.findByRole('button', { name: borradores.seguir.prayers })).toBeTruthy();
});

it('cerrar la sesión no se lo lleva, y sigue sin poder leerse', async () => {
  await dejarAMedias(true, false);
  abrirDesdeCero();
  await inicio();
  await pulsar(/^Perfil/);
  await pulsar('Cerrar sesión');
  await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('sinSesion'));

  expect(enElTelefono()).toHaveLength(1);
  expect(JSON.stringify(enElTelefono())).not.toContain('Un día largo');
});
