// La portada, con la aplicación entera y sin conexión: lo que se hace enciende la semana, y
// desde ella se llega a cada sitio y se vuelve.
import { DatabaseSync } from 'node:sqlite';

import { screen, waitFor } from '@testing-library/react-native';
import * as AlmacenSeguro from 'expo-secure-store';
import { AccessibilityInfo } from 'react-native';

import { olvidarPorDondeSeIba } from '@modules/pulso/hooks/usePorDondeSeVa';
import es from '@shared/i18n/locales/es.json';
import { guardarCuentaLocal } from '@shared/services/auth/cuentaLocal';
import { bloquear, inicializarCuenta } from '@shared/services/keys/servicioClaves';
import { guardarAjustesBloqueo } from '@shared/services/seguridad/ajustesBloqueo';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { simularBotonAtras } from '@shared/testing/botonAtras';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { Arranque } from '../Arranque';
import { crear, enInicio, escribir, pulsar } from './laAppEntera';

const { comun, diario, metas, miInicio, progreso, pulso, semana } = es;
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
  // Sin transiciones: aquí se mira a dónde se llega, no cómo.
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

const titulo = (name: string | RegExp) => screen.findByRole('header', { name });
const volverAInicio = async () => {
  await atras.pulsar();
  await enInicio();
};

it('la primera vez pregunta para qué la quiere, y después qué cuidar: una cosa cada vez', async () => {
  expect(await titulo(miInicio.pregunta.titulo)).toBeTruthy();
  expect(screen.queryByText(metas.invita.titulo)).toBeNull();
  await pulsar(new RegExp(miInicio.experiencias.espiritual.nombre));

  expect(await titulo(metas.invita.titulo)).toBeTruthy();
  expect(screen.queryByText(miInicio.pregunta.titulo)).toBeNull();
  // Sin nada hecho no hay cifras que enseñar.
  expect(screen.getByText(semana.vacia)).toBeTruthy();
  await pulsar('Meta: Leer la Biblia');
  expect(await screen.findByText('Leer la Biblia 4 días por semana')).toBeTruthy();
  await pulsar(metas.escribir.guardar);

  // Guardada, se vuelve a la portada, y ya está en ella sin que falte nada.
  await enInicio();
  await waitFor(() => expect(screen.queryByText(metas.invita.titulo)).toBeNull());
  await pulsar(/^Leer la Biblia 4 días por semana/);
  await volverAInicio();
});

describe('decir cómo se está', () => {
  // La misma cuenta el mismo día es la misma respuesta: sin esto, una prueba seguiría por
  // donde se quedó la otra.
  beforeEach(olvidarPorDondeSeIba);
  const parte = (cual: number) =>
    screen.findByLabelText(
      pulso.recorrido.cual.replace('{{cual}}', String(cual)).replace('{{de}}', '6'),
    );
  beforeEach(async () => {
    await pulsar(pulso.estados.ansioso);
    await pulsar(pulso.guardar);
    await parte(1);
  });

  it('se recorre entero y, al terminar, se está en Inicio y no en la parte de antes', async () => {
    await pulsar(pulso.recorrido.seguir);
    await parte(2);
    await pulsar(pulso.recorrido.seguir);
    await parte(3);
    for (const uno of [pulso.recorrido.seguir, pulso.recorrido.seguir, pulso.orar.amen]) {
      await pulsar(uno);
    }
    await parte(4);
    await pulsar(pulso.recorrido.seguir);
    await parte(5);
    await pulsar(pulso.recorrido.seguir);
    await parte(6);
    await pulsar(pulso.ahora.opciones.mejor, 'radio');
    await screen.findByText(pulso.ahora.respuesta.mejor.texto);
    await pulsar(pulso.ahora.terminar);
    await enInicio();
    // De cómo se sentía después, en Inicio no se dice nada.
    await pulsar(pulso.hoy.ansioso);
    expect(await screen.findByText(pulso.todo.mejor)).toBeTruthy();
  });

  it('el aspa cierra desde cualquier parte, y «atrás» va a la de antes', async () => {
    await pulsar(pulso.recorrido.seguir);
    await parte(2);
    await atras.pulsar();
    await parte(1);
    await pulsar(pulso.recorrido.seguir);
    await parte(2);
    await pulsar(comun.cerrar);
    await enInicio();
    await waitFor(() => expect(screen.queryByText(pulso.recorrido.paraQuedarse)).toBeNull());
    // Al volver, se sigue por donde se iba.
    await pulsar(pulso.hoy.ansioso);
    await parte(2);
  });
});

it('lo que se hace se cuenta en la semana, y desde ella se llega a todo y se vuelve', async () => {
  await crear('diario');
  await escribir(diario.campoTitulo, 'Un día largo');
  await pulsar(comun.guardar);
  // Desde el «+», al guardar se vuelve a donde se estaba.
  await enInicio();

  await pulsar(semana.verDetalleNombre);
  expect(await titulo(progreso.titulo)).toBeTruthy();
  await volverAInicio();

  await pulsar(/1 en tu diario|vez en tu diario/);
  expect(await titulo(diario.titulo)).toBeTruthy();
  await volverAInicio();

  await pulsar(semana.elegirQueCuidar);
  expect(await titulo(metas.escribir.nueva)).toBeTruthy();
  await volverAInicio();
});
