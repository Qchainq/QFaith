// Encontrar en Inicio lo que se dejó a medias, con la aplicación entera.
//
// La base es la misma cada vez que se abre, como el archivo de un teléfono: lo
// que aparezca al volver tiene que haber pasado por ella.
import { DatabaseSync } from 'node:sqlite';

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
import { cerrarSesion, crear, enInicio, escribir, irA, pulsar } from './laAppEntera';

const { borradores, comun, diario, oracion, salida, sermones } = es;
const mockUsuario = { id: 'usuario-1', correo: 'ana@ejemplo.invalid' };

jest.mock('@shared/services/auth/servicioAutenticacion', () => ({
  sesionActual: async () => mockUsuario,
  comprobarSesion: async () => ({ tipo: 'sinRespuesta' }),
  tokenAcceso: async () => null,
  cerrarSesion: async () => undefined,
}));

let mockBase: DatabaseSync;
jest.mock('expo-sqlite', () =>
  jest.requireActual('@shared/testing/expoSqlite').expoSqliteSobre(() => mockBase),
);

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
const pasarASegundoPlano = async (): Promise<void> => {
  const antes = enElTelefono().length;
  await act(async () => oyentes.forEach((oyente) => oyente('background')));
  await waitFor(() => expect(enElTelefono().length).toBeGreaterThan(antes));
};
/** El botón que lleva a terminarlo, al pie del camino. */
const ofrecido = (tipo: Pendiente['tipo']) =>
  screen.queryByRole('button', { name: borradores.seguir[tipo] });
const loOfrece = (tipo: Pendiente['tipo']) =>
  screen.findByRole('button', { name: borradores.seguir[tipo] });
const variasAMedias = (cuantas: number): string =>
  es.camino.aMedias_other.replace('{{count}}', String(cuantas));

async function dejarAMedias(enDiario: boolean, enOracion: boolean): Promise<void> {
  const abierta = abrirDesdeCero();
  await enInicio();
  if (enDiario) {
    await crear('diario');
    await escribir(diario.campoTitulo, 'Un día largo');
    await pasarASegundoPlano();
  }
  abierta.cerrar();
  if (!enOracion) return;
  const otra = abrirDesdeCero();
  await enInicio();
  await crear('peticion');
  await escribir(oracion.campoTitulo, 'Por el viaje');
  await pasarASegundoPlano();
  otra.cerrar();
}

it('Inicio lo ofrece sin contar qué es, y lleva derecho a terminarlo', async () => {
  await dejarAMedias(true, false);
  expect(JSON.stringify(enElTelefono())).not.toContain('Un día largo');

  abrirDesdeCero();
  await loOfrece('journal_entries');
  expect(screen.queryByText(/Un día largo/)).toBeNull();
  await pulsar(borradores.seguir.journal_entries);

  expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
  expect(screen.getByLabelText(diario.campoTitulo).props.value).toBe('Un día largo');
  await escribir(diario.campoCuerpo, 'Hasta el río.');
  await pulsar(comun.guardar);
  // Se abrió en el diario, y ahí se queda, ya guardado.
  expect(await screen.findByText('Un día largo')).toBeTruthy();
  await pulsar(comun.volver);
  await enInicio();
  await esperarQueSeVaya(() => ofrecido('journal_entries'));
  expect(enElTelefono()).toEqual([]);
});

it('una petición se abre en su pestaña, también si ya estaba abierta', async () => {
  await dejarAMedias(false, true);
  abrirDesdeCero();
  await enInicio();
  // La pestaña ya montada, con su lista delante.
  await irA('oracion');
  await screen.findByText(oracion.sinPeticiones);
  await irA('inicio');

  await pulsar(borradores.seguir.prayers);
  expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
  expect(screen.getByLabelText(oracion.campoTitulo).props.value).toBe('Por el viaje');
});

describe('con otra petición abierta en su pestaña', () => {
  beforeEach(async () => {
    const primera = abrirDesdeCero();
    await enInicio();
    await irA('oracion');
    await crear('peticion');
    await escribir(oracion.campoTitulo, 'La de siempre');
    await pulsar(comun.guardar);
    await screen.findByText('La de siempre');
    primera.cerrar();
    await dejarAMedias(false, true);

    abrirDesdeCero();
    await enInicio();
    await irA('oracion');
    await pulsar('La de siempre');
    await screen.findByRole('button', { name: oracion.marcarRespondida });
  });

  it('se cambia por la que se dejó a medias, que es la nueva y no la otra con otro texto', async () => {
    await irA('inicio');
    await pulsar(borradores.seguir.prayers);

    expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
    expect(screen.getByLabelText(oracion.campoTitulo).props.value).toBe('Por el viaje');
    await pulsar(comun.guardar);
    expect(await screen.findByRole('button', { name: 'Por el viaje' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'La de siempre' })).toBeTruthy();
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
      seVe: 'Salmo 23',
    },
    {
      tipo: 'sermon_actions',
      clave: 'accion',
      valores: { texto: 'Ha sido una semana larga.', fecha: '' },
      seVe: sermones.acciones.nueva,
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
  await loOfrece(tipo);
  expect(screen.queryByText(/semana larga/)).toBeNull();
  await pulsar(borradores.seguir[tipo]);

  expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
  expect(screen.getByText(seVe)).toBeTruthy();
  expect(JSON.stringify(screen.toJSON())).toContain('Ha sido una semana larga.');
});

it('a un hábito y a un avance de una petición también', async () => {
  let abierta = abrirDesdeCero();
  await enInicio();
  await crear('habito');
  await escribir(es.habitos.campoTitulo, 'Leer un salmo');
  await pasarASegundoPlano();
  abierta.cerrar();

  abierta = abrirDesdeCero();
  await pulsar(borradores.seguir.habits);
  expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
  expect(screen.getByLabelText(es.habitos.campoTitulo).props.value).toBe('Leer un salmo');
  abierta.cerrar();

  abierta = abrirDesdeCero();
  await enInicio();
  await crear('peticion');
  await escribir(oracion.campoTitulo, 'Por el viaje');
  await pulsar(comun.guardar);
  await enInicio();
  await irA('oracion');
  await pulsar('Por el viaje');
  await pulsar(oracion.anotar);
  await escribir(oracion.campoAvance, 'Ya tiene fecha');
  await pasarASegundoPlano();
  abierta.cerrar();

  abrirDesdeCero();
  await pulsar(variasAMedias(2));
  await pulsar(borradores.seguir.prayer_updates);
  expect((await screen.findByLabelText(oracion.campoAvance)).props.value).toBe('Ya tiene fecha');
});

it('un gasto sin terminar también, y el teléfono no guarda a la vista ni qué ni cuánto', async () => {
  const { escribir: campos, frase } = es.finanzas.movimientos;
  const { cerrar } = abrirDesdeCero();
  await enInicio();
  await crear('gasto');
  await escribir(frase.campo, 'Gasté 45.000 pesos en mercado');
  await pulsar(frase.cambiar);
  await escribir(campos.descripcion, 'Mercado de la semana');
  await pasarASegundoPlano();
  cerrar();
  expect(JSON.stringify(enElTelefono())).not.toMatch(/Mercado|45000/);

  abrirDesdeCero();
  await loOfrece('finance_records');
  expect(screen.queryByText(/Mercado|45/)).toBeNull();
  await pulsar(borradores.seguir.finance_records);
  expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
  expect(screen.getByLabelText(campos.descripcion).props.value).toBe('Mercado de la semana');
  expect(screen.getByLabelText(campos.cuanto).props.value).toBe('45.000');
});

it('una semana a medio preparar sigue por la pregunta en que se dejó', async () => {
  const { indice, semana } = es.agenda.organizar;
  const { cerrar } = abrirDesdeCero();
  await enInicio();
  await irA('agenda');
  await pulsar(new RegExp(`^${indice.titulo}`));
  await pulsar(new RegExp(`^${semana.titulo}`));
  await screen.findByText(semana.preguntas.compromisos);
  await escribir(semana.compromisos.campo, 'Dentista');
  for (let i = 0; i < 3; i += 1) {
    await pulsar(new RegExp(`^(${semana.siguiente}|${semana.pasar})$`));
  }
  const oracionDeLaSemana = await screen.findByRole('switch', { name: semana.dios.oracion });
  await act(async () => void fireEvent(oracionDeLaSemana, 'valueChange', true));
  await pasarASegundoPlano();
  cerrar();
  expect(JSON.stringify(enElTelefono())).not.toContain('Dentista');

  abrirDesdeCero();
  await pulsar(borradores.seguir.agenda_plans);
  expect(await screen.findByText(semana.preguntas.dios)).toBeTruthy();
  expect(screen.getByText(semana.seguimos)).toBeTruthy();
  expect(screen.getByRole('switch', { name: semana.dios.oracion }).props.value).toBe(true);
  for (let i = 0; i < 3; i += 1) await pulsar(comun.volver);
  expect(await screen.findByText('Dentista')).toBeTruthy();
});

it('con varias cosas a medias dice cuántas son, y al tocarlo hay un botón para cada una', async () => {
  await dejarAMedias(true, true);

  abrirDesdeCero();

  // En una línea: lo principal es el camino.
  await screen.findByRole('button', { name: variasAMedias(2) });
  expect(ofrecido('prayers')).toBeNull();
  await pulsar(variasAMedias(2));
  await loOfrece('prayers');
  await loOfrece('journal_entries');
});

it('sin nada a medias, Inicio no dice nada', async () => {
  abrirDesdeCero();
  await enInicio();
  await act(async () => new Promise((seguir) => setTimeout(seguir, 50)));

  expect(screen.queryByRole('button', { name: /^(Seguir con|Tienes \d+ cosas?) / })).toBeNull();
});

it('quien sale sin guardar deja de verlo en Inicio', async () => {
  await dejarAMedias(true, false);
  abrirDesdeCero();
  await pulsar(borradores.seguir.journal_entries);
  await screen.findByText(borradores.recuperado);

  await pulsar(comun.cerrar);
  await pulsar(salida.salir);
  await pulsar(comun.volver);

  await enInicio();
  await esperarQueSeVaya(() => ofrecido('journal_entries'));
  expect(enElTelefono()).toEqual([]);
});

it('cerrar la sesión no se lo lleva, y sigue sin poder leerse', async () => {
  await dejarAMedias(true, false);
  abrirDesdeCero();
  await enInicio();
  await cerrarSesion();
  await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('sinSesion'));

  expect(enElTelefono()).toHaveLength(1);
  expect(JSON.stringify(enElTelefono())).not.toContain('Un día largo');
});
