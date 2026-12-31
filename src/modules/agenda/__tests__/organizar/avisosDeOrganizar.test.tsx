// Pedir que el teléfono recuerde preparar la semana y el día siguiente, de punta a punta: se
// enciende, se explica, se permite, queda guardado y queda programado.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { AvisosAlDia } from '@modules/notificaciones/services/AvisosAlDia';
import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { AJUSTES_POR_DEFECTO } from '@modules/perfil/use-cases/gestionPerfil';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import es from '@shared/i18n/locales/es.json';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import type { Permiso } from '@shared/services/notificaciones/puertoNotificaciones';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { AvisosDeOrganizar } from '../../components/organizar/AvisosDeOrganizar';
import { useGuardarHorario, useOrganizado } from '../../hooks/useOrganizar';
import { HORARIO_SUPUESTO, type ContenidoSemana } from '../../models/organizacion';
import { crearRepositorioOrganizacion } from '../../repositories/repositorioOrganizacion';

let mockAjustes = AJUSTES_POR_DEFECTO;
const mockEncender = jest.fn();
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  useAjustes: () => ({ data: mockAjustes }),
  useCopiaEnLaNube: () => ({ encendida: true, soloConWifi: false }),
  useGuardarAjustes: () => ({ error: null, reset: () => undefined, mutate: mockEncender }),
}));

const { avisos, semana, manana } = es.agenda.organizar;
const { recordatorio } = es;
const USUARIO = 'usuario-1';
let sincronizacion: Sincronizacion;
const construir = async (): Promise<Sincronizacion> => sincronizacion;

beforeEach(async () => {
  // Martes, a las diez de la mañana en Bogotá.
  fingirHoy('2026-12-29T15:00:00.000Z');
  mockAjustes = AJUSTES_POR_DEFECTO;
  mockEncender.mockReset();
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  useEstadoSesion
    .getState()
    .abrirSesion({ id: USUARIO, correo: 'ana@ejemplo.invalid' }, 'dispositivo-1');
  sincronizacion = crearSincronizacionDePrueba({
    almacen: crearAlmacenEnMemoria(),
    usuarioId: USUARIO,
    remoto: crearServidorEnMemoria(),
  });
});
afterEach(() => jest.useRealTimers());
afterAll(() => useEstadoSesion.getState().cerrarSesion());

const repositorio = () =>
  crearRepositorioOrganizacion({
    motor: sincronizacion.motor,
    almacen: sincronizacion.almacen,
    usuarioId: USUARIO,
    clave: () => claveDeDominio('agenda'),
    claveHash: () => clavesDerivadas().claveHash,
  });
const horarioGuardado = async () => {
  const { todos } = await repositorio().leer();
  return todos.find(({ clase }) => clase === 'horario') ?? null;
};

/** Como «Mi horario»: lo que se cambia se guarda. */
function Horario() {
  const { horario, cargando } = useOrganizado();
  const guardar = useGuardarHorario();
  return cargando ? null : (
    <AvisosDeOrganizar horario={horario} alCambiar={(cambio) => guardar.mutate(cambio)} />
  );
}
async function montar(permiso: Permiso = 'concedido') {
  const telefono = puertoDePrueba(permiso);
  const vista = renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="dispositivo-1"
      construir={construir}
    >
      <ProveedorNotificaciones servicio={crearServicioNotificaciones(telefono.puerto)}>
        <AvisosAlDia />
        <Horario />
      </ProveedorNotificaciones>
    </ProveedorSincronizacion>,
  );
  await screen.findByRole('switch', { name: semana.titulo });
  return { ...telefono, ...vista };
}
const poner = async (nombre: string, encendido: boolean): Promise<void> => {
  const uno = await screen.findByRole('switch', { name: nombre });
  await act(async () => void fireEvent(uno, 'valueChange', encendido));
};

it('empiezan apagados, y dicen para qué son', async () => {
  const { programados } = await montar();
  for (const { titulo } of [semana, manana]) {
    expect(screen.getByRole('switch', { name: titulo }).props.value).toBe(false);
  }
  expect(screen.getByText(avisos.semana.paraQue)).toBeTruthy();
  expect(screen.getByText(avisos.manana.paraQue)).toBeTruthy();
  expect(screen.queryByRole('button', { name: recordatorio.permitir })).toBeNull();
  expect(programados.size).toBe(0);
});

it('al encenderlos se guardan con una hora razonable, dicen cuándo suenan y se programan', async () => {
  const { programados } = await montar();
  await poner(semana.titulo, true);
  await poner(manana.titulo, true);

  expect(await screen.findByText('Cada domingo, 18:00')).toBeTruthy();
  expect(await screen.findByText('El próximo suena el domingo.')).toBeTruthy();
  expect(await screen.findByText('Cada día, 21:00')).toBeTruthy();
  expect(await screen.findByText('El próximo suena hoy.')).toBeTruthy();
  expect(await horarioGuardado()).toMatchObject({ avisoDeSemana: '18:00', avisoDeManana: '21:00' });
  await waitFor(() => expect(programados.size).toBe(2));

  await poner(semana.titulo, false);
  await waitFor(() => expect(programados.size).toBe(1));
  expect(await horarioGuardado()).toMatchObject({ avisoDeSemana: null, avisoDeManana: '21:00' });
});

it('sin permiso explica antes para qué es, y lo pide solo cuando se toca', async () => {
  const { telefono, programados } = await montar('sinDecidir');
  await poner(semana.titulo, true);
  expect(await screen.findByText(recordatorio.situacion.sinPreguntar)).toBeTruthy();
  expect(telefono.preguntas).toBe(0);

  await act(async () =>
    fireEvent.press(screen.getByRole('button', { name: recordatorio.permitir })),
  );
  expect(telefono.preguntas).toBe(1);
  await waitFor(() => expect(programados.size).toBe(1));
  expect(screen.queryByText(recordatorio.situacion.sinPreguntar)).toBeNull();
});

it('si están apagados los de la agenda, lo dice una vez para los dos y los enciende', async () => {
  mockAjustes = { ...AJUSTES_POR_DEFECTO, avisosApagados: ['agenda'] };
  await montar();
  await poner(semana.titulo, true);
  await poner(manana.titulo, true);
  await waitFor(() => expect(screen.getAllByLabelText(/^¿A qué hora/)).toHaveLength(2));
  expect(screen.getAllByText(recordatorio.situacion.apagados_agenda)).toHaveLength(1);
  fireEvent.press(screen.getByRole('button', { name: recordatorio.encenderTipo }));
  expect(mockEncender).toHaveBeenCalledWith({ avisos: { agenda: true } });
});

it('la hora se guarda al dejar de escribirla, y no a cada número', async () => {
  await repositorio().cambiar(HORARIO_SUPUESTO, (suyo) => ({ ...suyo, avisoDeManana: '21:00' }));
  const guardar = jest.spyOn(sincronizacion.motor, 'registrarCambioLocal');
  const { programados } = await montar();
  const campo = await screen.findByLabelText(avisos.manana.hora);
  for (const escrito of ['2', '22', '22:3', '22:30']) {
    await act(async () => void fireEvent.changeText(campo, escrito));
  }
  expect(guardar).not.toHaveBeenCalled();
  await waitFor(
    async () => expect(await horarioGuardado()).toMatchObject({ avisoDeManana: '22:30' }),
    { timeout: 3000 },
  );
  expect(guardar).toHaveBeenCalledTimes(1);
  // Y ahí están sus horas sin avisos: se dice, y no suena.
  expect(await screen.findByText(/^Ese aviso no sonará: tus horas sin avisos/)).toBeTruthy();
  await waitFor(() => expect(programados.size).toBe(0));
});

it('quien se va nada más escribirla no la pierde; quien lo apaga, no lo vuelve a encender', async () => {
  await repositorio().cambiar(HORARIO_SUPUESTO, (suyo) => ({
    ...suyo,
    avisoDeSemana: '18:00',
    avisoDeManana: '21:00',
  }));
  const { unmount } = await montar();
  await act(async () =>
    fireEvent.changeText(await screen.findByLabelText(avisos.semana.hora), '19:15'),
  );
  await act(async () =>
    fireEvent.changeText(await screen.findByLabelText(avisos.manana.hora), '20:20'),
  );
  await poner(manana.titulo, false);
  unmount();
  await waitFor(async () =>
    expect(await horarioGuardado()).toMatchObject({ avisoDeSemana: '19:15', avisoDeManana: null }),
  );
});

it('con la semana ya preparada, esta vez no suena y se dice cuándo es el próximo', async () => {
  await repositorio().cambiar(HORARIO_SUPUESTO, (suyo) => ({ ...suyo, avisoDeSemana: '18:00' }));
  await repositorio().cambiar<ContenidoSemana>(
    { clase: 'semana', lunes: '2027-01-04', preparadaEl: '2026-12-29', apuntes: [] },
    (suya) => suya,
  );
  const { programados } = await montar();
  expect(
    await screen.findByText('Esta vez no hace falta: el próximo suena el 10 de enero.'),
  ).toBeTruthy();
  await waitFor(() => expect(programados.size).toBeGreaterThan(0));
  expect([...programados.values()].map(({ cadencia }) => cadencia)).not.toContainEqual(
    expect.objectContaining({ fecha: '2027-01-03' }),
  );
});
