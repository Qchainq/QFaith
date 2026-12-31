// Las personas, desde la oración y el memorial: pedir por alguien, y que su nombre se
// proponga al escribirlo.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { MemorialContenedor } from '@modules/memorial/screens/MemorialContenedor';
import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { crearRepositorioOracion } from '@modules/oracion/repositories/repositorioOracion';
import { OracionContenedor } from '@modules/oracion/screens/OracionContenedor';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import es from '@shared/i18n/locales/es.json';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { campoAbierto, personasPuestas } from '@shared/testing/fichas';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { crearRepositorioPersonas } from '../repositories/repositorioPersonas';

const { oracion, memorial, comun, salida, borradores } = es;
const USUARIO = 'usuario-1';

let sincronizacion: Sincronizacion;
const oyentes = new Set<(estado: AppStateStatus) => void>();

beforeEach(async () => {
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  sincronizacion = crearSincronizacionDePrueba({
    usuarioId: USUARIO,
    remoto: crearServidorEnMemoria(),
  });
  useEstadoSesion
    .getState()
    .abrirSesion({ id: USUARIO, correo: 'ana@ejemplo.invalid' }, 'dispositivo-1');
  oyentes.clear();
  jest.mocked(AppState.addEventListener).mockImplementation((_tipo, oyente) => {
    oyentes.add(oyente);
    return { remove: () => oyentes.delete(oyente) };
  });
});
afterEach(() => jest.restoreAllMocks());
afterAll(() => useEstadoSesion.getState().cerrarSesion());

const deSesion = () => ({
  motor: sincronizacion.motor,
  almacen: sincronizacion.almacen,
  usuarioId: USUARIO,
  claveHash: () => clavesDerivadas().claveHash,
});
const ponerPersona = (nombre: string) =>
  crearRepositorioPersonas({ ...deSesion(), clave: () => claveDeDominio('agenda') }).guardar({
    contenido: {
      nombre,
      nombresDeAntes: [],
      cumple: null,
      avisoDeCumple: false,
      cadaCuanto: null,
      notas: '',
    },
  });
const peticiones = async () =>
  (
    await crearRepositorioOracion({
      ...deSesion(),
      claveOracion: () => claveDeDominio('oracion'),
    }).listar()
  ).peticiones;

const construir = async () => sincronizacion;
const montar = (pantalla: ReactElement) =>
  renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="dispositivo-1"
      construir={construir}
      sincronizarEnSegundoPlano={false}
    >
      <ProveedorNotificaciones servicio={crearServicioNotificaciones(puertoDePrueba().puerto)}>
        {pantalla}
      </ProveedorNotificaciones>
    </ProveedorSincronizacion>,
  );
const alRegresar = jest.fn();
beforeEach(() => alRegresar.mockClear());
/** Lo que hace «Pedir por ella» en su ficha. */
const pedirPor = (con: string) =>
  montar(
    <OracionContenedor
      porSeguir={{ clave: 'nuevo', regresar: true, con }}
      alRegresar={alRegresar}
    />,
  );
const pulsar = async (name: string): Promise<void> => {
  const uno = await screen.findByRole('button', { name });
  await act(async () => void fireEvent.press(uno));
};
const escribirTitulo = async (titulo: string): Promise<void> => {
  fireEvent.changeText(await screen.findByLabelText(oracion.campoTitulo), titulo);
};

describe('pedir por alguien', () => {
  it('abre una nueva con su nombre puesto, y al guardarla se vuelve a la ficha', async () => {
    pedirPor('Rosa Díaz');
    await escribirTitulo('Por su viaje');
    expect(personasPuestas(oracion.campoPersonas)).toBe('Rosa Díaz');
    await pulsar(oracion.guardar);
    await waitFor(() => expect(alRegresar).toHaveBeenCalledTimes(1));
    expect(await peticiones()).toMatchObject([{ titulo: 'Por su viaje', personas: ['Rosa Díaz'] }]);
  });

  it('sin escribir nada se cierra sin preguntar', async () => {
    pedirPor('Rosa');
    await screen.findByLabelText(oracion.campoTitulo);
    await pulsar(comun.cerrar);
    expect(screen.queryByText(salida.titulo)).toBeNull();
    await waitFor(() => expect(alRegresar).toHaveBeenCalledTimes(1));
    expect(await peticiones()).toEqual([]);
  });

  it('si había otra a medio escribir no se pierde: se le añade, una sola vez', async () => {
    const alMorir = async (montada: ReturnType<typeof montar>): Promise<void> => {
      await act(async () => oyentes.forEach((oyente) => oyente('background')));
      montada.unmount();
    };
    const primera = pedirPor('Luis');
    await escribirTitulo('Por el trabajo');
    await alMorir(primera);

    for (const con of ['Rosa', 'rosa']) {
      const otra = pedirPor(con);
      expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
      expect(screen.getByLabelText(oracion.campoTitulo).props.value).toBe('Por el trabajo');
      expect(personasPuestas(oracion.campoPersonas)).toBe('Luis, Rosa');
      await alMorir(otra);
    }
  });
});

describe('a quien se acompaña se la propone por su nombre', () => {
  it.each([
    ['la oración', <OracionContenedor key="o" porSeguir={{ clave: 'nuevo' }} />, oracion],
    ['el memorial', <MemorialContenedor key="m" porSeguir={{ clave: 'nuevo' }} />, memorial],
  ])('en %s', async (_donde, pantalla, { campoPersonas }) => {
    await ponerPersona('Rosa Díaz');
    await ponerPersona('Luis');
    montar(pantalla);
    await pulsar(oracion.nombreDePersona);
    expect(await screen.findByRole('button', { name: 'Luis' })).toBeTruthy();
    fireEvent.changeText(campoAbierto(oracion.nombreDePersona), 'ros');
    expect(screen.queryByRole('button', { name: 'Luis' })).toBeNull();
    await pulsar('Rosa Díaz');
    expect(personasPuestas(campoPersonas).replace(/, $/, '')).toBe('Rosa Díaz');
  });
});
