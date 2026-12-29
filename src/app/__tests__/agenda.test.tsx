// La agenda y lo que la rodea, con la aplicación entera: se va de Inicio a ella, de ella a
// lo que vive en otros sitios, y siempre se vuelve a donde se estaba.
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import { act, fireEvent, screen, within } from '@testing-library/react-native';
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

const { agenda, busqueda, habitos, inicio, oracion, papelera, pulso, sermones } = es;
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

const enInicio = () => screen.findByRole('button', { name: inicio.buscar });
const enLaAgenda = () => screen.findByRole('tab', { name: agenda.vistas.dia });
const pulsar = async (nombre: string | RegExp): Promise<void> => {
  const uno = (await screen.findAllByRole('button', { name: nombre })).at(-1)!;
  await act(async () => void fireEvent.press(uno));
};
const escribir = async (etiqueta: string, texto: string): Promise<void> => {
  const campo = await screen.findByLabelText(etiqueta);
  await act(async () => void fireEvent.changeText(campo, texto));
};
const apuntarDesdeInicio = async (frase: string): Promise<void> => {
  await pulsar(agenda.apuntar);
  await escribir(agenda.escribir.frase, frase);
  await pulsar('Guardar');
  await esperarQueSeVaya(() => screen.queryByLabelText(agenda.escribir.frase));
  await enInicio();
};

describe('en Inicio', () => {
  it('se apunta con «+» y, al guardar, se vuelve y ya está en el día', async () => {
    expect(await screen.findByText(inicio.diaSinNada)).toBeTruthy();
    // Sin nada próximo, lo destacado es la pregunta del día.
    expect(screen.getByRole('button', { name: new RegExp(`^${pulso.titulo}`) })).toBeTruthy();

    await apuntarDesdeInicio('Café con Julián hoy a las 10:30 de la mañana');
    const destacado = await screen.findByRole('button', { name: /^Lo siguiente · en 30 minutos/ });
    expect(within(destacado).getByText('Café con Julián')).toBeTruthy();
    expect(await screen.findByRole('button', { name: '10:30, Café con Julián' })).toBeTruthy();
    // La pregunta del día no desaparece: baja.
    expect(screen.getByText(pulso.pregunta)).toBeTruthy();
  });

  it('«+» y volver sin escribir nada deja en Inicio', async () => {
    await pulsar(agenda.apuntar);
    await screen.findByLabelText(agenda.escribir.frase);
    await atras.pulsar();
    await esperarQueSeVaya(() => screen.queryByLabelText(agenda.escribir.frase));
    await enInicio();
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
    await pulsar('Volver');
    await enInicio();
  });

  it('el acompañante se abre desde sus espacios, y se vuelve', async () => {
    await pulsar(new RegExp(`^${es.ia.titulo}`));
    expect(await screen.findByLabelText(es.ia.campoMensaje)).toBeTruthy();
    await pulsar('Volver');
    await enInicio();
  });
});

describe('desde la agenda', () => {
  /** Un hábito, una petición y algo de un sermón, los tres con hora y para hoy. */
  const algoDeCada = {
    habito: async () => {
      await pulsar(/^Hábitos/);
      await pulsar(habitos.nuevo);
      await escribir(habitos.campoTitulo, 'Leer un salmo');
      await pulsar('Guardar');
      await screen.findByText('Leer un salmo');
      await pulsar('Volver');
      await enInicio();
    },
    sermon: async () => {
      await pulsar(/^Sermones/);
      await pulsar(sermones.acciones.nueva);
      await escribir(sermones.acciones.campoTexto, 'Llamar a mi hermano');
      await pulsar(/^.Para cuándo/);
      await pulsar(/29 de diciembre de 2026, hoy$/);
      await pulsar('Guardar');
      await screen.findByText('Llamar a mi hermano');
      await pulsar('Volver');
      await enInicio();
    },
  };

  it.each([
    ['un hábito', algoDeCada.habito, 'Leer un salmo', habitos.dias.titulo],
    ['algo de un sermón', algoDeCada.sermon, 'Llamar a mi hermano', sermones.acciones.campoTexto],
  ])('%s se abre en su sitio, y se vuelve a la agenda', async (_que, crear, titulo, suyo) => {
    await crear();
    await pulsar(/^Agenda/);
    await enLaAgenda();
    await pulsar(new RegExp(`(^|, )${titulo}$`));
    expect(
      (await screen.findAllByText(suyo).catch(() => null)) ?? (await screen.findByLabelText(suyo)),
    ).toBeTruthy();
    await pulsar('Volver');
    await enLaAgenda();
    // E Inicio queda como estaba, sin nada abierto encima.
    await pulsar(/^Inicio/);
    await enInicio();
  });

  it('se busca, se abre lo encontrado y se deshace el camino', async () => {
    await apuntarDesdeInicio('Café con Julián el lunes a las 5');
    await pulsar(/^Agenda/);
    await pulsar(agenda.buscar);
    await escribir(busqueda.campo, 'julian');
    await pulsar(/^Café con Julián/);
    expect(await screen.findByText('Lunes, 4 de enero')).toBeTruthy();
    await pulsar('Volver');
    expect((await screen.findByLabelText(busqueda.campo)).props.value).toBe('julian');
    await pulsar('Volver');
    await enLaAgenda();
    await pulsar(/^Inicio/);
    await enInicio();
  });
});

it('una petición está en la agenda si tiene aviso, se abre en su pestaña y se vuelve', async () => {
  const peticion = async (titulo: string, conAviso: boolean): Promise<void> => {
    await pulsar(oracion.nueva);
    await escribir(oracion.campoTitulo, titulo);
    if (conAviso) {
      const aviso = screen.getByRole('switch', { name: es.recordatorio.titulo });
      await act(async () => void fireEvent(aviso, 'valueChange', true));
      await escribir(es.recordatorio.hora, '21:30');
    }
    await pulsar('Guardar');
    await screen.findByText(titulo);
  };
  await pulsar(/^Oración/);
  await peticion('Por el viaje', false);
  await peticion('Por Rosa', true);

  await pulsar(/^Agenda/);
  await pulsar('21:30, Por Rosa');
  expect((await screen.findByLabelText(oracion.campoTitulo)).props.value).toBe('Por Rosa');
  await pulsar('Volver');
  await enLaAgenda();
  await screen.findByRole('button', { name: '21:30, Por Rosa' });
  expect(screen.queryByRole('button', { name: /, Por el viaje$/ })).toBeNull();
  // Lo que se abra luego en su pestaña ya no viene de la agenda.
  await pulsar(/^Oración/);
  await pulsar(/^Por el viaje/);
  await pulsar('Volver');
  expect(await screen.findByRole('button', { name: oracion.nueva })).toBeTruthy();
});

it('lo borrado se restaura desde la papelera y vuelve a su día', async () => {
  await apuntarDesdeInicio('Café con Julián mañana a las 10');
  await pulsar(/^Agenda/);
  await pulsar(/, 30 de diciembre/);
  await pulsar('10:00, Café con Julián');
  await pulsar(agenda.detalle.borrar);
  await pulsar(agenda.detalle.confirmarBorrar);
  await enLaAgenda();
  await esperarQueSeVaya(() => screen.queryByRole('button', { name: '10:00, Café con Julián' }));

  await pulsar(/^Perfil/);
  await pulsar(new RegExp(`^${papelera.titulo}`));
  expect(await screen.findByText('Café con Julián')).toBeTruthy();
  await pulsar(new RegExp(`^${papelera.restaurar}`));
  await screen.findByText(papelera.restaurado);

  await pulsar(/^Agenda/);
  expect(await screen.findByRole('button', { name: '10:00, Café con Julián' })).toBeTruthy();
});
