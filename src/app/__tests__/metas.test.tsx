// Las metas, con la aplicación entera y sin conexión: del «+» al Memorial, y de vuelta.
import { DatabaseSync } from 'node:sqlite';

import { screen, waitFor } from '@testing-library/react-native';
import * as AlmacenSeguro from 'expo-secure-store';
import { AccessibilityInfo } from 'react-native';

import es from '@shared/i18n/locales/es.json';
import { guardarCuentaLocal } from '@shared/services/auth/cuentaLocal';
import { bloquear, inicializarCuenta } from '@shared/services/keys/servicioClaves';
import { guardarAjustesBloqueo } from '@shared/services/seguridad/ajustesBloqueo';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { simularBotonAtras } from '@shared/testing/botonAtras';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { Arranque } from '../Arranque';
import { abrir, abrirPerfil, crear, enInicio, escribir, estaEn, pulsar } from './laAppEntera';

const { busqueda, comun, habitos, inicio, memorial, metas, papelera, progreso } = es;
const { una, escribir: alEscribir } = metas;
const mockUsuario = { id: 'usuario-1', correo: 'ana@ejemplo.invalid' };

jest.mock('@shared/services/auth/servicioAutenticacion', () => ({
  sesionActual: async () => mockUsuario,
  comprobarSesion: async () => ({ tipo: 'sinRespuesta' }),
  tokenAcceso: async () => null,
  cerrarSesion: async () => undefined,
}));
jest.mock('@shared/services/supabase/rest', () => ({
  crearClienteRest: () => ({
    peticion: async () => {
      throw new Error('sin red');
    },
    comoError: () => new Error('fallo del servidor'),
  }),
}));

let mockBase: DatabaseSync;
jest.mock('expo-sqlite', () =>
  jest.requireActual('@shared/testing/expoSqlite').expoSqliteSobre(() => mockBase),
);

let atras: ReturnType<typeof simularBotonAtras>;

beforeEach(async () => {
  // Martes, a las diez de la mañana en Bogotá.
  fingirHoy('2026-12-29T15:00:00.000Z');
  // Con la hora quieta, un anillo que se llena no acabaría nunca de llenarse.
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen.clear();
  mockBase = new DatabaseSync(':memory:');
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('sin red'));
  await guardarAjustesBloqueo(mockUsuario.id, { pedirAlAbrir: false, segundosDeEspera: 0 });
  const material = await inicializarCuenta({ usuarioId: mockUsuario.id, llave: llaveDePrueba() });
  await guardarCuentaLocal({
    usuario: mockUsuario,
    dispositivoId: 'dispositivo-1',
    sobres: material.sobresClaves,
    sobrePorSubir: null,
    correoPorCambiar: null,
  });
  atras = simularBotonAtras();
  bloquear();
  useEstadoSesion.setState({ fase: 'comprobando', usuario: null, dispositivoId: null });
  renderizar(<Arranque />);
  await enInicio();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const dice = (texto: string | RegExp) => screen.findByText(texto);
const seVa = (nombre: string | RegExp) =>
  esperarQueSeVaya(() => screen.queryByRole('button', { name: nombre }));
const enElMenu = async (accion: string) => {
  await pulsar(comun.masOpciones);
  await pulsar(accion);
};
/** A «Tus metas» se entra por Explorar, que queda debajo. */
const volverAInicio = async () => {
  await atras.pulsar();
  await screen.findByRole('header', { name: es.explorar.titulo });
  await atras.pulsar();
  await enInicio();
};
/** Con el «+», una de las que se marcan. */
async function ponerse(idea: string, ventana: keyof typeof alEscribir.ventanas): Promise<void> {
  await crear('meta');
  await pulsar(new RegExp(`^${metas.clases.propia}`));
  await pulsar(idea);
  await pulsar(`${alEscribir.cadaCuanto}: ${alEscribir.ventanas[ventana]}`);
  await pulsar(alEscribir.guardar);
}

it('se pone con el «+», se marca y se cambia sin perder lo que llevaba', async () => {
  await ponerse(metas.ideas.caminar, 'semana');
  await estaEn('inicio');
  await abrir('metas');
  await pulsar(/^Hoy sí: Salir a caminar/);
  await pulsar(/^Salir a caminar, 3 días por semana/);
  await dice('1 de 3 días');

  // Se quita igual que se puso.
  await pulsar(una.hoyYaEsta);
  await dice(metas.cuandoQuieras);
  await pulsar(metas.lista.hoySi);
  await dice('1 de 3 días');

  // Al cambiarla, lo que llevaba sigue.
  await enElMenu(una.cambiar);
  await pulsar(`Uno menos: ${alEscribir.cuantosDias}`);
  await pulsar(alEscribir.guardar);
  expect(
    await screen.findByRole('header', { name: 'Salir a caminar, 2 días por semana' }),
  ).toBeTruthy();
  await dice('1 de 2 días');
});

it('la que se pone se nota en el camino de hoy', async () => {
  const suya = new RegExp(`Para tu meta: ${metas.clases.diario}$`);
  expect(screen.queryByRole('button', { name: suya })).toBeNull();
  await crear('meta');
  await pulsar(new RegExp(`^${metas.clases.diario}`));
  await pulsar(alEscribir.guardar);
  await estaEn('inicio');
  expect(await screen.findByRole('button', { name: suya })).toBeTruthy();
});

it('se deja por ahora, se retoma, y atrás va por donde se vino', async () => {
  await ponerse(metas.ideas.caminar, 'semana');
  await abrir('metas');
  await pulsar(/^Salir a caminar, 3 días por semana/);
  await pulsar(metas.lista.hoySi);
  await enElMenu(una.dejar);
  await dice(una.enPausa);
  expect(screen.queryByRole('button', { name: una.hoyYaEsta })).toBeNull();
  await pulsar(una.retomar);
  await screen.findByRole('button', { name: una.hoyYaEsta });

  await atras.pulsar();
  await screen.findByRole('button', { name: metas.otra });
  await volverAInicio();
});

it('se da por cumplida, se guarda en el Memorial y desde ella se vuelve al recuerdo', async () => {
  await ponerse(metas.ideas.libros, 'total');
  await abrir('metas');
  await pulsar(/^Leer un libro/);
  await pulsar(una.unaMas);
  await dice('1 de 6 veces');
  // No hace falta llegar al número: lo decide quien se la puso.
  await enElMenu(una.cumplir);
  await dice(una.alMemorial);
  await pulsar(una.guardarRecuerdo);
  expect((await screen.findByLabelText(memorial.campoTitulo)).props.value).toBe(
    'Leer un libro, 6 veces',
  );
  await escribir(memorial.campoRelato, 'El de los domingos por la tarde.');
  await pulsar(memorial.guardar);

  await dice(una.yaEnElMemorial);
  await pulsar(una.verRecuerdo);
  await screen.findByDisplayValue('El de los domingos por la tarde.');
  await pulsar(comun.cerrar);
  await dice(una.yaEnElMemorial);
});

it('se encuentra al buscar; eliminada va a la papelera y vuelve con lo que llevaba', async () => {
  await ponerse(metas.ideas.familia, 'mes');
  await abrir('metas');
  await pulsar(/^Hoy sí: Llamar a mi familia/);
  await volverAInicio();

  await pulsar(inicio.buscar);
  await escribir(busqueda.campo, 'familia');
  await pulsar(/^Llamar a mi familia/);
  await dice(/1 de 1 día$/);
  await enElMenu(una.eliminar);
  await dice(una.eliminarDetalle);
  await pulsar(una.eliminar);
  // Sin ella, lo que se buscaba ya no la encuentra.
  await waitFor(() => expect(screen.queryByText(una.eliminarDetalle)).toBeNull());
  for (let i = 0; i < 3 && screen.queryByRole('button', { name: inicio.abrirPerfil }) === null; i++)
    await atras.pulsar();
  await enInicio();
  await esperarQueSeVaya(() => screen.queryByRole('button', { name: /Llamar a mi familia/ }));

  await abrirPerfil();
  await pulsar(new RegExp(`^${papelera.titulo}`));
  await pulsar(new RegExp(`^${papelera.restaurarCual.split('«')[0]!}«Llamar a mi familia`));
  await dice(papelera.restaurado);
  await atras.pulsar();
  await atras.pulsar();
  await enInicio();
  await abrir('metas');
  await dice(/1 de 1 día$/);
});

it('de un hábito: se cuenta con él, y si se elimina se dice y se elige otro', async () => {
  for (const titulo of ['Orar temprano', 'Leer un salmo']) {
    await crear('habito');
    await escribir(habitos.campoTitulo, titulo);
    await pulsar(habitos.guardar);
    await seVa(habitos.guardar);
  }
  await crear('meta');
  await pulsar(new RegExp(`^${metas.clases.habito}`));
  await pulsar(/^Orar temprano/, 'radio');
  await pulsar(alEscribir.guardar);
  await abrir('metas');
  await pulsar(/^Orar temprano, 3 días por semana/);
  // Se va a marcarlo donde vive, y se vuelve a la meta.
  await pulsar(una.hacerlo.habito);
  await pulsar(habitos.editar);
  await pulsar(habitos.eliminar);
  await waitFor(() => expect(screen.queryByRole('button', { name: habitos.eliminar })).toBeNull());
  for (let i = 0; i < 3 && screen.queryByText(metas.sinOrigen.habito) === null; i++)
    await atras.pulsar();
  await dice(metas.sinOrigen.habito);

  await pulsar(una.elegirOtro.habito);
  await pulsar(/^Leer un salmo/, 'radio');
  await pulsar(alEscribir.guardar);
  await screen.findByRole('header', { name: 'Leer un salmo, 3 días por semana' });
  expect(screen.queryByText(metas.sinOrigen.habito)).toBeNull();
});

it('desde el progreso también se llega, y se vuelve', async () => {
  await abrirPerfil();
  await pulsar(new RegExp(`^${progreso.titulo}`));
  await pulsar(new RegExp(`^${metas.titulo}`));
  await dice(metas.lista.queEs);
  // Con una sugerencia, dos toques.
  await pulsar(/Leer la Biblia 4 días por semana/);
  await pulsar(alEscribir.guardar);
  await screen.findByRole('button', { name: /^Leer la Biblia 4 días por semana/ });
  await atras.pulsar();
  await screen.findByRole('header', { name: progreso.titulo });
});
