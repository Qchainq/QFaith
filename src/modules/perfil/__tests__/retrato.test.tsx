// La foto de perfil: ponerla, cambiarla y quitarla desde el retrato, y que nadie más la vea.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Image } from 'react-native';

import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { ErrorApp } from '@shared/errores/erroresApp';
import es from '@shared/i18n/locales/es.json';
import {
  bloquear,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import type { RepositorioPerfil } from '@shared/services/supabase/repositorioPerfil';
import {
  crearServidorEnMemoria,
  type ServidorEnMemoria,
} from '@shared/services/sync/__tests__/servidorEnMemoria';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { ACCIONES_DEL_PERFIL } from '@shared/testing/accionesDelPerfil';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { PerfilContenedor } from '../screens/PerfilContenedor';

const USUARIO = 'usuario-1';
const CORREO = 'ana@ejemplo.invalid';
const UNA = Buffer.from('una cara que no es de nadie').toString('base64');
const OTRA = Buffer.from('otra cara, tampoco de nadie').toString('base64');

const mockElegir = jest.fn<Promise<string | null>, [string]>();
jest.mock('@shared/services/storage/selectorDeArchivosExpo', () => ({
  elegirRetrato: (deDonde: string) => mockElegir(deDonde),
}));

/** Sin conexión: el perfil no llega nunca. La foto no lo espera. */
const sinRed = new Proxy({} as RepositorioPerfil, {
  get: () => async () => Promise.reject(new Error('sin red')),
});

let servidor: ServidorEnMemoria;
let sincronizacion: Sincronizacion;

const abrirSesion = (): void =>
  useEstadoSesion.getState().abrirSesion({ id: USUARIO, correo: CORREO }, 'dispositivo-1');

beforeEach(async () => {
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  abrirSesion();
  mockElegir.mockReset().mockResolvedValue(null);
  servidor = crearServidorEnMemoria();
  sincronizacion = crearSincronizacionDePrueba({ usuarioId: USUARIO, remoto: servidor });
});
afterAll(() => useEstadoSesion.getState().cerrarSesion());

const montar = (construir: () => Sincronizacion = () => sincronizacion) =>
  renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="dispositivo-1"
      construir={async () => construir()}
      sincronizarEnSegundoPlano={false}
    >
      <PerfilContenedor
        repositorio={sinRed}
        {...ACCIONES_DEL_PERFIL}
        alCambiarContrasena={async () => 'hecho'}
        alAbrirProgreso={jest.fn()}
      />
    </ProveedorSincronizacion>,
  );

const pulsar = async (name: string): Promise<void> => {
  const uno = await screen.findByRole('button', { name });
  await act(async () => void fireEvent.press(uno));
};
const { retrato } = es.perfil;
const quePone = () => screen.UNSAFE_queryAllByType(Image).map(({ props }) => props.source.uri);
const enBase64 = (foto: string): string => `data:image/jpeg;base64,${foto}`;
const laHoja = () => screen.queryByRole('header', { name: retrato.titulo });

async function poner(foto: string): Promise<void> {
  mockElegir.mockResolvedValueOnce(foto);
  await pulsar(retrato.elegir);
  await waitFor(() => expect(quePone()).toEqual([enBase64(foto)]));
}

it('sin ninguna se ve la inicial, y al tocarla se dice quién la vería', async () => {
  montar();
  await pulsar(retrato.poner);

  expect(laHoja()).toBeTruthy();
  expect(screen.getByText(retrato.soloTu)).toBeTruthy();
  expect(screen.getByRole('button', { name: retrato.hacer })).toBeTruthy();
  // No hay nada que quitar.
  expect(screen.queryByRole('button', { name: retrato.quitar })).toBeNull();
  expect(quePone()).toEqual([]);

  await pulsar(es.comun.cerrar);
  expect(laHoja()).toBeNull();
});

it('se pone sin conexión, se cambia con la cámara y se quita', async () => {
  montar();
  await pulsar(retrato.poner);
  await poner(UNA);
  expect(mockElegir).toHaveBeenLastCalledWith('fotos');
  expect(laHoja()).toBeNull();

  mockElegir.mockResolvedValueOnce(OTRA);
  await pulsar(retrato.cambiar);
  await pulsar(retrato.hacer);
  await waitFor(() => expect(quePone()).toEqual([enBase64(OTRA)]));
  expect(mockElegir).toHaveBeenLastCalledWith('camara');

  await pulsar(retrato.cambiar);
  await pulsar(retrato.quitar);
  expect(await screen.findByRole('button', { name: retrato.poner })).toBeTruthy();
  expect(quePone()).toEqual([]);
  expect(mockElegir).toHaveBeenCalledTimes(2);
});

it('cerrar sin elegir deja la que había, y la hoja para probar de otra forma', async () => {
  montar();
  await pulsar(retrato.poner);
  await poner(UNA);

  await pulsar(retrato.cambiar);
  await pulsar(retrato.elegir);
  expect(laHoja()).toBeTruthy();
  expect(quePone()).toEqual([enBase64(UNA)]);
  expect(screen.queryByText(retrato.error)).toBeNull();
});

it('sin permiso para la cámara se dice qué pasa, y elegir una sigue valiendo', async () => {
  montar();
  await pulsar(retrato.poner);
  mockElegir.mockRejectedValueOnce(
    new ErrorApp({
      codigo: 'SIN_PERMISO_DE_CAMARA',
      categoria: 'validacion',
      claveMensaje: 'errores.archivos.sinCamara',
      puedeReintentarse: false,
    }),
  );
  await pulsar(retrato.hacer);
  expect(await screen.findByText(es.errores.archivos.sinCamara)).toBeTruthy();

  await poner(UNA);
  expect(screen.queryByText(es.errores.archivos.sinCamara)).toBeNull();
});

it.each([
  ['el sistema falla', () => mockElegir.mockRejectedValueOnce(new Error('/ruta/privada.jpg'))],
  ['lo que llega no es una foto', () => mockElegir.mockResolvedValueOnce('file:///no/es')],
])('si %s se dice sin detalles, y la que había sigue', async (_, preparar) => {
  montar();
  await pulsar(retrato.poner);
  await poner(UNA);
  await pulsar(retrato.cambiar);
  preparar();
  await pulsar(retrato.elegir);

  expect(await screen.findByText(retrato.error)).toBeTruthy();
  expect(screen.queryByText(/privada/)).toBeNull();
  expect(quePone()).toEqual([enBase64(UNA)]);
});

it('si la aplicación se bloquea mientras se elige, se guarda al volver a abrirla', async () => {
  montar();
  await pulsar(retrato.poner);
  let entregar: (foto: string) => void = () => undefined;
  mockElegir.mockReturnValueOnce(new Promise((seguir) => (entregar = seguir)));
  await pulsar(retrato.elegir);
  act(() => useEstadoSesion.getState().bloquear());
  await act(async () => entregar(UNA));
  expect(await sincronizacion.almacen.listar('agenda_plans')).toHaveLength(0);

  act(abrirSesion);
  await waitFor(async () =>
    expect(await sincronizacion.almacen.listar('agenda_plans')).toHaveLength(1),
  );
});

it('ni en el teléfono ni en el servidor queda la foto a la vista, y llega al otro teléfono', async () => {
  const { unmount } = montar();
  await pulsar(retrato.poner);
  await poner(UNA);
  await sincronizacion.motor.sincronizar();

  const guardados = await sincronizacion.almacen.listar('agenda_plans');
  const enLaNube = servidor.filas();
  expect(guardados).toHaveLength(1);
  expect(enLaNube).toHaveLength(1);
  expect(guardados[0]?.metadatos).toEqual({});
  for (const escrito of [guardados, enLaNube]) {
    const todo = JSON.stringify(escrito);
    expect(todo).not.toContain(UNA);
    expect(todo).not.toContain('retrato');
  }
  unmount();

  const otro = crearSincronizacionDePrueba({
    usuarioId: USUARIO,
    remoto: servidor,
    dispositivoId: 'tableta',
  });
  await otro.motor.sincronizar();
  montar(() => otro);
  await waitFor(() => expect(quePone()).toEqual([enBase64(UNA)]));
});
