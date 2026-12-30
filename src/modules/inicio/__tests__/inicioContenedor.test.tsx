// Lo que Inicio toma de la agenda, con el cifrado de verdad.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import type { BorradorApunte } from '@modules/agenda/models/apunte';
import { crearRepositorioAgenda } from '@modules/agenda/repositories/repositorioAgenda';
import { guardarApunte } from '@modules/agenda/use-cases/gestionAgenda';
import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { AJUSTES_POR_DEFECTO } from '@modules/perfil/use-cases/gestionPerfil';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { moverDia } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';
import es from '@shared/i18n/locales/es.json';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import {
  notificacionesNoDisponibles,
  type Permiso,
} from '@shared/services/notificaciones/puertoNotificaciones';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { InicioContenedor } from '../screens/InicioContenedor';

let mockAjustes = AJUSTES_POR_DEFECTO;
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  ...jest.requireActual<object>('@modules/perfil/hooks/usePerfil'),
  useAjustes: () => ({ data: mockAjustes }),
}));

const USUARIO = 'usuario-1';
const sinIglesia = { misIglesias: async () => [], misMembresias: async () => [] } as never;
const avisos = crearServicioNotificaciones(notificacionesNoDisponibles);
const nada = () => undefined;

let sincronizacion: Sincronizacion;
beforeEach(async () => {
  mockAjustes = AJUSTES_POR_DEFECTO;
  useEstadoSesion
    .getState()
    .abrirSesion({ id: USUARIO, correo: 'ana@ejemplo.invalid' }, 'dispositivo-1');
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  sincronizacion = crearSincronizacionDePrueba({
    usuarioId: USUARIO,
    remoto: crearServidorEnMemoria(),
  });
});
afterEach(() => useEstadoSesion.getState().cerrarSesion());

const apuntar = (borrador: Partial<BorradorApunte>) =>
  guardarApunte(
    crearRepositorioAgenda({
      ...sincronizacion,
      claveAgenda: () => claveDeDominio('agenda'),
      claveHash: () => clavesDerivadas().claveHash,
    }),
    {
      clase: 'cita',
      titulo: '',
      fecha: null,
      hora: null,
      fechaFin: null,
      horaFin: null,
      lugar: '',
      personas: [],
      notas: '',
      aviso: null,
      repeticion: null,
      acuerdoDe: '',
      encargadaA: '',
      ...borrador,
    },
  );

// Siempre la misma: con una función nueva en cada render, la sincronización vuelve a empezar y
// por un momento no hay nada en la lista, tampoco la vigilia.
const construir = async (): Promise<Sincronizacion> => sincronizacion;

const inicioA = (cuando: string, servicio = avisos) => (
  <ProveedorSincronizacion
    usuarioId={USUARIO}
    dispositivoId="dispositivo-1"
    construir={construir}
    sincronizarEnSegundoPlano={false}
  >
    <ProveedorNotificaciones servicio={servicio}>
      <InicioContenedor
        ahora={new Date(`${cuando}:00`)}
        repositorioIglesia={sinIglesia}
        alAbrir={nada}
        alAbrirPerfil={nada}
        alAbrirPulso={nada}
        alBuscar={nada}
        alAbrirPorDecidir={nada}
        alAbrirDelDia={nada}
        alVerAgenda={nada}
        alSeguir={nada}
        alLeer={nada}
      />
    </ProveedorNotificaciones>
  </ProveedorSincronizacion>
);

it('la vigilia que empezó anoche sigue a la vista hasta que acaba', async () => {
  const vigilia = { fecha: '2026-12-29', hora: '22:00', horaFin: '02:00' };
  await apuntar({ ...vigilia, titulo: 'Vigilia' });
  await apuntar({ titulo: 'Ensayo', fecha: '2026-12-29', hora: '19:00', horaFin: '20:00' });
  await apuntar({ titulo: 'Café', fecha: '2026-12-30', hora: '17:00' });

  const { rerender } = renderizar(inicioA('2026-12-30T00:30'));
  expect(await screen.findByText('Café')).toBeTruthy();
  expect(screen.getByText('Vigilia')).toBeTruthy();
  expect(screen.queryByText('Ensayo')).toBeNull();

  await act(async () => rerender(inicioA('2026-12-30T02:01')));
  expect(await screen.findByText('Café')).toBeTruthy();
  expect(screen.queryByText('Vigilia')).toBeNull();
});

describe('en un teléfono estrenado, con las citas ya bajadas de la nube', () => {
  const nota = es.recordatorio.situacion.sinPreguntar;
  const dentroDeUnMes = () => moverDia(diaDe(new Date().toISOString()), 30);
  const montarCon = (permiso: Permiso) => {
    const telefono = puertoDePrueba(permiso);
    renderizar(inicioA(`${dentroDeUnMes()}T08:00`, crearServicioNotificaciones(telefono.puerto)));
    return telefono;
  };
  const cita = (aviso: number | null) =>
    apuntar({ titulo: 'Café', fecha: dentroDeUnMes(), hora: '17:00', aviso });

  it('dice que no van a sonar, pregunta al pulsarlo y se va', async () => {
    await cita(30);
    const { telefono } = montarCon('sinDecidir');
    expect(await screen.findByText(nota)).toBeTruthy();
    // El teléfono solo deja preguntar una vez: nunca sin que lo pidan.
    expect(telefono.preguntas).toBe(0);

    fireEvent.press(screen.getByRole('button', { name: es.recordatorio.permitir }));
    await waitFor(() => expect(screen.queryByText(nota)).toBeNull());
    expect(telefono.preguntas).toBe(1);
  });

  it('con los avisos apagados no dice nada: quien los apagó no los espera', async () => {
    mockAjustes = { ...AJUSTES_POR_DEFECTO, notificaciones: false };
    await cita(30);
    montarCon('sinDecidir');
    expect(await screen.findByText('Café')).toBeTruthy();
    expect(screen.queryByText(nota)).toBeNull();
  });

  it.each([
    ['nada que avisar', null, 'sinDecidir'],
    ['el permiso dado', 30, 'concedido'],
    ['un no ya dicho', 30, 'denegado'],
    // Android, la primera vez, deja volver a preguntar. Pero ya se contestó.
    ['un no que se puede cambiar', 30, 'aplazado'],
  ] as const)('con %s no dice nada', async (_caso, aviso, permiso) => {
    await cita(aviso);
    montarCon(permiso);
    expect(await screen.findByText('Café')).toBeTruthy();
    expect(screen.queryByText(nota)).toBeNull();
  });
});
