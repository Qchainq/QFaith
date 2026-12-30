// La agenda y lo que la rodea, con la aplicación entera: se va de Inicio a ella, de ella a
// lo que vive en otros sitios, y siempre se vuelve a donde se estaba.
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import { act, fireEvent, screen } from '@testing-library/react-native';
import * as AlmacenSeguro from 'expo-secure-store';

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
import { abrir, abrirPerfil, crear, enInicio, escribir, estaEn, irA, pulsar } from './laAppEntera';

const { agenda, busqueda, comun, habitos, inicio, oracion, papelera, pulso, sermones } = es;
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

let atras: ReturnType<typeof simularBotonAtras>;

beforeEach(async () => {
  // Martes, a las diez de la mañana en Bogotá.
  fingirHoy('2026-12-29T15:00:00.000Z');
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

const enLaAgenda = () => screen.findByRole('tab', { name: agenda.vistas.dia });
const apuntarDesdeInicio = async (frase: string): Promise<void> => {
  await crear('agenda');
  await escribir(agenda.escribir.frase, frase);
  await pulsar(comun.guardar);
  await esperarQueSeVaya(() => screen.queryByLabelText(agenda.escribir.frase));
  await estaEn('inicio');
};

describe('en Inicio', () => {
  it('se apunta con «+» y, al guardar, se vuelve y ya está en el día', async () => {
    // Sin nada apuntado no se habla de la agenda, que tiene su pestaña.
    expect(screen.queryByText(inicio.tuAgenda)).toBeNull();

    await apuntarDesdeInicio('Café con Julián hoy a las 10:30 de la mañana');
    expect(await screen.findByText(inicio.tuAgenda)).toBeTruthy();
    const destacado = await screen.findByRole('button', { name: 'Café con Julián' });
    expect(destacado.props.accessibilityHint).toMatch(/^En 30 minutos/);
    // La pregunta del día sigue ahí.
    expect(screen.getByText(pulso.pregunta)).toBeTruthy();
    await pulsar(inicio.verAgenda);
    await estaEn('agenda');
    expect(await screen.findByRole('button', { name: /^10:30, Café con Julián/ })).toBeTruthy();
  });

  it('«+» y volver sin escribir nada deja en Inicio', async () => {
    await crear('agenda');
    await screen.findByLabelText(agenda.escribir.frase);
    await atras.pulsar();
    await esperarQueSeVaya(() => screen.queryByLabelText(agenda.escribir.frase));
    await estaEn('inicio');
    expect(atras.salirDeLaAplicacion).not.toHaveBeenCalled();
  });

  it('lo de hoy se marca ahí, y se abre donde vive', async () => {
    await apuntarDesdeInicio('Comprar el pan hoy');
    const casilla = await screen.findByRole('checkbox', { name: 'Comprar el pan' });
    await act(async () => void fireEvent.press(casilla));
    expect(
      await screen.findByRole('checkbox', { name: 'Comprar el pan', checked: true }),
    ).toBeTruthy();

    await pulsar('Comprar el pan');
    expect(await screen.findByRole('button', { name: agenda.detalle.desmarcar })).toBeTruthy();
    await pulsar(comun.volver);
    await enInicio();
  });
});

describe('desde la agenda', () => {
  /** Un hábito, una petición y algo de un sermón, los tres con hora y para hoy. */
  const algoDeCada = {
    habito: async () => {
      await crear('habito');
      await escribir(habitos.campoTitulo, 'Leer un salmo');
      await pulsar(comun.guardar);
      await estaEn('inicio');
      expect(await screen.findByRole('checkbox', { name: /Leer un salmo/ })).toBeTruthy();
    },
    sermon: async () => {
      await abrir('sermones');
      await pulsar(sermones.acciones.nueva);
      await escribir(sermones.acciones.campoTexto, 'Llamar a mi hermano');
      await pulsar(`${sermones.acciones.campoFecha} ${es.agenda.cuando.hoy}`);
      await pulsar(comun.guardar);
      await screen.findByText('Llamar a mi hermano');
      await pulsar(comun.volver);
      await enInicio();
    },
  };

  it.each([
    [
      'un hábito',
      algoDeCada.habito,
      'Leer un salmo',
      () => screen.findByText(habitos.dias.ayuda),
      comun.volver,
    ],
    [
      'algo de un sermón',
      algoDeCada.sermon,
      'Llamar a mi hermano',
      () => screen.findByLabelText(sermones.acciones.campoTexto),
      comun.cerrar,
    ],
  ])('%s se abre en su sitio, y se vuelve a la agenda', async (_q, alta, titulo, suyo, cerrar) => {
    await alta();
    await irA('agenda');
    await enLaAgenda();
    await pulsar(new RegExp(`(^|, )${titulo}$`));
    expect(await suyo()).toBeTruthy();
    await pulsar(cerrar);
    await estaEn('agenda');
    // E Inicio queda como estaba, sin nada abierto encima.
    await irA('inicio');
    await enInicio();
  });

  it('se busca, se abre lo encontrado y se deshace el camino', async () => {
    await apuntarDesdeInicio('Café con Julián el lunes a las 5');
    await irA('agenda');
    await pulsar(agenda.buscar);
    await escribir(busqueda.campo, 'julian');
    await pulsar(/^Café con Julián/);
    expect(await screen.findByText('Lunes, 4 de enero')).toBeTruthy();
    await pulsar(comun.volver);
    expect((await screen.findByLabelText(busqueda.campo)).props.value).toBe('julian');
    await pulsar(comun.volver);
    await enLaAgenda();
    await irA('inicio');
    await enInicio();
  });
});

describe('las reuniones', () => {
  const { encuentro } = agenda;

  it('lo que se habló se encuentra al buscar aunque la cita ya no esté, y se vuelve', async () => {
    await apuntarDesdeInicio('Café con Julián hoy a las 11 de la mañana');
    await pulsar('Café con Julián');
    await pulsar(encuentro.escribirNotas);
    await escribir(encuentro.queHablaron, 'El viaje de mayo');
    await pulsar(comun.guardar);
    await screen.findByText('El viaje de mayo');
    await pulsar(comun.masOpciones);
    await pulsar(agenda.detalle.borrar);
    await enInicio();

    await irA('agenda');
    await enLaAgenda();
    await pulsar(agenda.buscar);
    await escribir(busqueda.campo, 'viaje');
    await pulsar(/^Café con Julián/);
    expect(await screen.findByRole('button', { name: encuentro.anadirAcuerdo })).toBeTruthy();
    await pulsar(comun.volver);
    expect((await screen.findByLabelText(busqueda.campo)).props.value).toBe('viaje');
  });

  it('lo que falta por tratar se ve en Inicio, y se sigue diciendo dónde es', async () => {
    await crear('agenda');
    await escribir(agenda.escribir.frase, 'Reunión con Julián hoy a las 11 de la mañana');
    await pulsar(/^Lugar:/);
    await escribir(agenda.escribir.lugar, 'La oficina');
    await pulsar(comun.guardar);
    await enInicio();
    await pulsar(/^Reunión/);
    await pulsar(encuentro.anadirPunto);
    await escribir(encuentro.punto, 'El presupuesto');
    await pulsar(comun.volver);
    await enInicio();
    expect(await screen.findByText(/oficina · 1 punto por tratar$/)).toBeTruthy();
  });

  it('de la agenda se va a las personas y a las predicaciones', async () => {
    await irA('agenda');
    await enLaAgenda();
    await pulsar(es.personas.titulo);
    expect(await screen.findByRole('header', { name: es.personas.titulo })).toBeTruthy();
    await atras.pulsar();
    await irA('agenda');
    await pulsar(es.predicaciones.titulo);
    expect(await screen.findByRole('header', { name: es.predicaciones.titulo })).toBeTruthy();
  });
});

it('una petición está en la agenda si tiene aviso, se abre en su pestaña y se vuelve', async () => {
  const peticion = async (titulo: string, conAviso: boolean): Promise<void> => {
    await crear('peticion');
    await escribir(oracion.campoTitulo, titulo);
    if (conAviso) {
      const aviso = await screen.findByRole('switch');
      await act(async () => void fireEvent(aviso, 'valueChange', true));
      await escribir(es.recordatorio.hora, '21:30');
    }
    await pulsar(comun.guardar);
    await screen.findByRole('button', { name: titulo });
  };
  await irA('oracion');
  await peticion('Por el viaje', false);
  await peticion('Por Rosa', true);

  await irA('agenda');
  await pulsar('21:30, Por Rosa');
  await estaEn('oracion');
  expect(await screen.findByRole('button', { name: oracion.marcarRespondida })).toBeTruthy();
  await pulsar(comun.volver);
  await estaEn('agenda');
  await screen.findByRole('button', { name: '21:30, Por Rosa' });
  expect(screen.queryByRole('button', { name: /, Por el viaje$/ })).toBeNull();
  // Lo que se abra luego en su pestaña ya no viene de la agenda.
  await irA('oracion');
  await pulsar('Por el viaje');
  await screen.findByRole('button', { name: oracion.marcarRespondida });
  await pulsar(comun.volver);
  await estaEn('oracion');
});

it('lo borrado se restaura desde la papelera y vuelve a su día', async () => {
  await apuntarDesdeInicio('Café con Julián mañana a las 10');
  await irA('agenda');
  // Se abre por el día de lo que se acaba de apuntar.
  await pulsar('10:00, Café con Julián');
  await pulsar(comun.masOpciones);
  await pulsar(agenda.detalle.borrar);
  await enLaAgenda();
  await esperarQueSeVaya(() => screen.queryByRole('button', { name: '10:00, Café con Julián' }));

  await irA('inicio');
  await abrirPerfil();
  await pulsar(new RegExp(`^${papelera.titulo}`));
  expect(await screen.findByText('Café con Julián')).toBeTruthy();
  await pulsar(papelera.restaurarCual.replace('{{titulo}}', 'Café con Julián'));
  await screen.findByText(papelera.restaurado);

  await irA('agenda');
  expect(await screen.findByRole('button', { name: '10:00, Café con Julián' })).toBeTruthy();
});
