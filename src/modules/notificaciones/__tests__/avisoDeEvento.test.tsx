// El recorrido entero: apuntarse a algo de la iglesia, pedir que avise, y que el teléfono lo
// tenga puesto. Y que deje de tenerlo cuando se cancela o se deja la plaza.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { AppState } from 'react-native';

import { IglesiaContenedor } from '@modules/iglesia/screens/IglesiaContenedor';
import type { Ajustes } from '@modules/perfil/models/perfil';
import { AJUSTES_POR_DEFECTO } from '@modules/perfil/use-cases/gestionPerfil';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import es from '@shared/i18n/locales/es.json';
import {
  bloquear,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import type { FilaEvento, RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { crearIglesiaEnMemoria, type IglesiaEnMemoria } from '@shared/testing/iglesiaEnMemoria';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { AvisosAlDia } from '../services/AvisosAlDia';
import { ProveedorNotificaciones } from '../services/contextoNotificaciones';

const MARTA = 'usuario-marta';
const { eventos } = es.iglesia;
const { aviso } = eventos;

const mockPerfil: { ajustes: Ajustes } = { ajustes: AJUSTES_POR_DEFECTO };
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  usePerfil: () => ({ data: { nombre: 'Marta' } }),
  useAjustes: () => ({ data: mockPerfil.ajustes }),
  useGuardarAjustes: () => ({ error: null, reset: () => undefined, mutate: () => undefined }),
  useCopiaEnLaNube: () => ({ encendida: true, soloConWifi: false }),
}));

// Quien mantiene los avisos al día pregunta por su cuenta, con el repositorio de verdad.
const mockIglesia: { repositorio?: RepositorioIglesia } = {};
jest.mock('@shared/services/supabase/repositorioIglesia', () => ({
  crearRepositorioIglesia: () => mockIglesia.repositorio,
}));

let iglesia: IglesiaEnMemoria;
let sincronizacion: Sincronizacion;
let telefono: ReturnType<typeof puertoDePrueba>;

beforeEach(async () => {
  fingirHoy('2026-08-30T17:00:00.000Z');
  mockPerfil.ajustes = { ...AJUSTES_POR_DEFECTO, notificaciones: true };
  iglesia = crearIglesiaEnMemoria();
  mockIglesia.repositorio = iglesia.para(MARTA).iglesia;
  bloquear();
  await olvidarDispositivo(MARTA);
  await inicializarCuenta({ usuarioId: MARTA, llave: llaveDePrueba() });
  useEstadoSesion
    .getState()
    .abrirSesion({ id: MARTA, correo: 'marta@ejemplo.invalid' }, 'dispositivo-1');
  sincronizacion = crearSincronizacionDePrueba({
    usuarioId: MARTA,
    remoto: crearServidorEnMemoria(),
  });
  telefono = puertoDePrueba();
  iglesia.entra(MARTA, 'Marta', 'member');
});
afterEach(() => jest.useRealTimers());
afterAll(() => {
  useEstadoSesion.getState().cerrarSesion();
});

const conEvento = (extra: Partial<FilaEvento> = {}): void =>
  void iglesia.datos.eventos.push({
    id: 'evento-1',
    church_id: 'iglesia-1',
    title: 'Vigilia de oración',
    description: null,
    location: null,
    starts_at: '2026-09-01T19:00:00.000Z',
    ends_at: null,
    capacity: null,
    registration_required: true,
    status: 'scheduled',
    ...extra,
  });
const cambiarElEvento = (cambio: Partial<FilaEvento>): void => {
  iglesia.datos.eventos = iglesia.datos.eventos.map((uno) => ({ ...uno, ...cambio }));
};
const construir = async () => sincronizacion;
const montar = () =>
  renderizar(
    <ProveedorSincronizacion
      usuarioId={MARTA}
      dispositivoId="dispositivo-1"
      construir={construir}
      sincronizarEnSegundoPlano={false}
    >
      <ProveedorNotificaciones servicio={crearServicioNotificaciones(telefono.puerto)}>
        <AvisosAlDia />
        <IglesiaContenedor
          repositorio={iglesia.para(MARTA).iglesia}
          comparticion={iglesia.para(MARTA).comparticion}
        />
      </ProveedorNotificaciones>
    </ProveedorSincronizacion>,
  );
const pulsar = async (name: string): Promise<void> => {
  const uno = await screen.findByRole('button', { name });
  await act(async () => void fireEvent.press(uno));
};
const IR = `${eventos.ir}: Vigilia de oración`;
const VAS = `${eventos.vas}: Vigilia de oración`;
const UN_DIA = `${aviso.titulo}: ${aviso.dia}`;
const UNA_HORA = `${aviso.titulo}: ${aviso.hora}`;
const puestos = () =>
  [...telefono.programados.values()].map(({ cadencia, minutoDelDia }) => [
    'fecha' in cadencia ? cadencia.fecha : cadencia.tipo,
    minutoDelDia / 60,
  ]);
const conAviso = async (cual = UN_DIA): Promise<void> => {
  montar();
  await pulsar(IR);
  await pulsar(cual);
  await waitFor(() => expect(puestos()).toHaveLength(1));
};

it('solo se ofrece a quien va, y se cambia o se quita tocándolo', async () => {
  conEvento();
  montar();
  await screen.findByRole('button', { name: IR });
  expect(screen.queryByRole('button', { name: UN_DIA })).toBeNull();

  await pulsar(IR);
  await pulsar(UN_DIA);
  await waitFor(() => expect(puestos()).toEqual([['2026-08-31', 14]]));
  await screen.findByRole('button', { name: UN_DIA, selected: true });
  // Se dice cuándo es «un día antes», y que el aviso se calla de qué.
  expect(await screen.findByText('Mañana, 14:00')).toBeTruthy();
  expect(screen.getByText(aviso.privacidad)).toBeTruthy();

  await pulsar(UNA_HORA);
  await waitFor(() => expect(puestos()).toEqual([['2026-09-01', 13]]));
  await pulsar(UNA_HORA);
  await waitFor(() => expect(puestos()).toEqual([]));
});

it('en la pantalla bloqueada no se dice de qué es', async () => {
  conEvento();
  await conAviso();

  const [puesto] = telefono.programados.values();
  expect(puesto).toMatchObject({ categoria: 'agenda', ruta: 'Iglesia', entidadId: 'evento-1' });
  expect(JSON.stringify(puesto)).not.toMatch(/vigilia/i);
});

it('al dejar la plaza se quita el aviso, y si se vuelve a ir hay que pedirlo', async () => {
  conEvento();
  await conAviso();

  await pulsar(VAS);
  await waitFor(() => expect(puestos()).toEqual([]));
  await pulsar(IR);
  expect(await screen.findByRole('button', { name: UN_DIA, selected: false })).toBeTruthy();
});

it('si la iglesia lo cancela o lo mueve, al volver a abrir ya está al día', async () => {
  conEvento();
  await conAviso(UNA_HORA);
  await act(async () => screen.unmount());

  cambiarElEvento({ starts_at: '2026-09-05T15:00:00.000Z' });
  montar();
  await waitFor(() => expect(puestos()).toEqual([['2026-09-05', 9]]));
  await act(async () => screen.unmount());

  cambiarElEvento({ status: 'cancelled' });
  montar();
  await waitFor(() => expect(puestos()).toEqual([]));
  expect(screen.queryByRole('button', { name: UN_DIA })).toBeNull();
});

it('y también al regresar a la aplicación, sin haberla cerrado', async () => {
  conEvento();
  await conAviso(UNA_HORA);

  cambiarElEvento({ status: 'cancelled' });
  await act(async () =>
    jest.mocked(AppState.addEventListener).mock.calls.forEach(([, avisar]) => avisar('active')),
  );
  await waitFor(() => expect(puestos()).toEqual([]));
});

it('sin conexión sigue puesto: no saber no es que se haya cancelado', async () => {
  conEvento();
  await conAviso();
  await act(async () => screen.unmount());
  telefono.programados.clear();

  mockIglesia.repositorio = {
    ...iglesia.para(MARTA).iglesia,
    misMembresias: async () => Promise.reject(new Error('sin red')),
    eventos: async () => Promise.reject(new Error('sin red')),
  } as RepositorioIglesia;
  renderizar(
    <ProveedorSincronizacion
      usuarioId={MARTA}
      dispositivoId="dispositivo-1"
      construir={construir}
      sincronizarEnSegundoPlano={false}
    >
      <ProveedorNotificaciones servicio={crearServicioNotificaciones(telefono.puerto)}>
        <AvisosAlDia />
      </ProveedorNotificaciones>
    </ProveedorSincronizacion>,
  );
  await waitFor(() => expect(puestos()).toEqual([['2026-08-31', 14]]));
});

it('se explica para qué es el permiso antes de que el teléfono pregunte', async () => {
  conEvento();
  telefono.telefono.permiso = 'sinDecidir';
  montar();
  await pulsar(IR);

  expect(await screen.findByText(aviso.porPedir)).toBeTruthy();
  expect(telefono.telefono.preguntas).toBe(0);
  await pulsar(UN_DIA);
  await waitFor(() => expect(telefono.telefono.preguntas).toBe(1));
  await waitFor(() => expect(puestos()).toHaveLength(1));
  await esperarQueSeVaya(() => screen.queryByText(aviso.porPedir));
});

it('si va a caer en horario de silencio, se dice', async () => {
  // Las seis de la mañana del 1.
  conEvento({ starts_at: '2026-09-01T11:00:00.000Z' });
  montar();
  await pulsar(IR);
  await pulsar(UNA_HORA);

  expect(await screen.findByText(/tus horas sin avisos van de/)).toBeTruthy();
  expect(puestos()).toEqual([]);
});

it('lo que empieza en un rato ya no ofrece avisar un día antes', async () => {
  conEvento({ starts_at: '2026-08-30T20:00:00.000Z' });
  montar();
  await pulsar(IR);

  expect(await screen.findByRole('button', { name: UNA_HORA })).toBeTruthy();
  expect(screen.queryByRole('button', { name: UN_DIA })).toBeNull();
});
