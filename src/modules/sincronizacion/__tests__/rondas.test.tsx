// Lo que pasa alrededor de cada ronda: qué se ve de lo que llega, y qué si algo no va.
import { act, screen } from '@testing-library/react-native';
import { useQuery } from '@tanstack/react-query';
import { Text } from 'react-native';

import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import type { SobreCifrado } from '@shared/services/crypto/tipos';
import { crearMotorSincronizacion } from '@shared/services/sync/motorSincronizacion';
import {
  crearServidorEnMemoria,
  type ServidorEnMemoria,
} from '@shared/services/sync/__tests__/servidorEnMemoria';
import { useEstadoSincronizacion } from '@shared/state/estadoSincronizacion';
import { renderizar } from '@shared/testing/renderizar';

import {
  ProveedorSincronizacion,
  useSincronizacion,
  type Sincronizacion,
} from '../services/contextoSincronizacion';
import { crearSincronizacionDePrueba } from './sincronizacionDePrueba';

jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  useCopiaEnLaNube: () => ({ seSabe: true, encendida: true, soloConWifi: false }),
}));

const sobre = (texto: string): SobreCifrado => ({
  encryptedPayload: texto,
  encryptionVersion: 1,
  keyId: 'k',
  nonce: `n-${texto}`,
  contentHash: texto,
});

let servidor: ServidorEnMemoria;

beforeEach(() => {
  servidor = crearServidorEnMemoria();
  useEstadoSincronizacion.getState().reiniciar();
});

/** Otro teléfono de la misma persona sube algo. */
async function desdeOtro(cuantas: number): Promise<void> {
  const { motor } = crearSincronizacionDePrueba({
    usuarioId: 'ana',
    remoto: servidor,
    dispositivoId: 'tableta',
  });
  for (let n = 0; n < cuantas; n += 1) {
    await motor.registrarCambioLocal({ tipoEntidad: 'prayers', sobre: sobre(`oración ${n}`) });
  }
  await motor.sincronizar();
}

function CuantasSeVen() {
  const { almacen } = useSincronizacion();
  const { data } = useQuery({
    queryKey: ['oraciones'],
    queryFn: async () => (await almacen.listar('prayers')).length,
    staleTime: Infinity,
  });
  return <Text>{`se ven ${data}`}</Text>;
}

const montar = (construir: () => Promise<Sincronizacion>) =>
  renderizar(
    <ProveedorSincronizacion usuarioId="ana" dispositivoId="movil" construir={construir}>
      <CuantasSeVen />
    </ProveedorSincronizacion>,
  );

it('lo que llegó antes de cortarse la red se ve sin volver a abrir', async () => {
  await desdeOtro(3);
  const almacen = crearAlmacenEnMemoria();
  let seguir: () => void = () => undefined;
  const cuandoSeSiga = new Promise<void>((resolver) => (seguir = resolver));
  let lotes = 0;
  const motor = crearMotorSincronizacion({
    almacen,
    remoto: {
      ...servidor,
      descargar: async (pedido) => {
        lotes += 1;
        await cuandoSeSiga;
        // Llega el primer lote, y en el segundo se va la red.
        if (lotes > 1) servidor.desconectar();
        return servidor.descargar(pedido);
      },
    },
    usuarioId: 'ana',
    dispositivoId: 'movil',
    tamanoLote: 2,
  });
  const deAqui = crearSincronizacionDePrueba({ usuarioId: 'ana', remoto: servidor, almacen });
  montar(async () => ({ ...deAqui, motor }));
  await screen.findByText('se ven 0');

  await act(async () => seguir());

  expect(await screen.findByText('se ven 2')).toBeTruthy();
  expect(useEstadoSincronizacion.getState().fase).toBe('error');
});

it('una ronda que acaba con la sesión ya cerrada no deja nada', async () => {
  await desdeOtro(1);
  const almacen = crearAlmacenEnMemoria();
  let contestar: () => void = () => undefined;
  const cuandoConteste = new Promise<void>((resolver) => (contestar = resolver));
  const deAqui = crearSincronizacionDePrueba({
    usuarioId: 'ana',
    almacen,
    remoto: {
      ...servidor,
      descargar: async (pedido) => {
        await cuandoConteste;
        return servidor.descargar(pedido);
      },
    },
  });
  await deAqui.motor.registrarCambioLocal({ tipoEntidad: 'prayers', sobre: sobre('de aquí') });
  const { unmount } = montar(async () => deAqui);
  await screen.findByText('se ven 1');

  // Lo que hace el arranque al cerrar sesión.
  unmount();
  useEstadoSincronizacion.getState().reiniciar();
  const alSalir = useEstadoSincronizacion.getState();
  await act(async () => contestar());
  await act(async () => new Promise((resolver) => setTimeout(resolver, 20)));

  expect(await almacen.listar('prayers')).toHaveLength(1);
  expect(await almacen.leerCursorSincronizacion()).toBe(0);
  expect(useEstadoSincronizacion.getState()).toEqual(alSalir);
});
