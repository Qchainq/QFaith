// Con la copia en la nube apagada no sale nada del teléfono.
//
// Quien la apaga cree exactamente eso, y durante un tiempo no fue verdad: el
// interruptor se guardaba y se seguía subiendo todo.
import { act, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { create } from 'zustand';

import type { AlmacenLocal } from '@shared/database/tipos';
import type { MotorSincronizacion } from '@shared/services/sync/motorSincronizacion';
import { useEstadoSincronizacion } from '@shared/state/estadoSincronizacion';
import { renderizar } from '@shared/testing/renderizar';

import { ProveedorSincronizacion, type Sincronizacion } from '../services/contextoSincronizacion';

const PARTIDA = { seSabe: true, encendida: false, soloConWifi: false, hayWifi: false };
const mockAjustes = create(() => PARTIDA);
jest.mock('@modules/perfil/hooks/usePerfil', () => ({ useCopiaEnLaNube: () => mockAjustes() }));
jest.mock('@shared/services/red/wifi', () => ({
  useHayWifi: (mirar: boolean) => mockAjustes().hayWifi && mirar,
}));

const mockSubirArchivos = jest.fn(async (_seguir: () => boolean) => ({ porSubir: 0 }));
jest.mock('@modules/archivos/repositories/repositorioArchivos', () => ({
  crearRepositorioArchivos: () => ({ subirPendientes: mockSubirArchivos }),
}));

const RESUMEN = { enviados: 0, recibidos: 0, conflictos: 0, rechazados: 0 };
const sincronizar = jest.fn();
const sincronizacion = {
  usuarioId: 'ana',
  almacen: { seTrajoTodo: async () => true } as unknown as AlmacenLocal,
  motor: {
    sincronizar,
    conflictosPendientes: async () => ['uno'],
    rechazadosPendientes: async () => ['dos'],
    quedaPorSubir: async () => false,
    alEscribir: () => () => undefined,
    alLlegar: () => () => undefined,
    parar: () => undefined,
    estaParado: () => false,
  } as unknown as MotorSincronizacion,
} as Sincronizacion;
const construir = async () => sincronizacion;

const asentar = () => act(async () => new Promise((resolver) => setTimeout(resolver, 20)));

const cambiar = (nuevo: Partial<typeof PARTIDA>) => act(() => mockAjustes.setState(nuevo));

async function montar(ajustes: Partial<typeof PARTIDA>): Promise<void> {
  mockAjustes.setState(ajustes);
  renderizar(
    <ProveedorSincronizacion usuarioId="ana" dispositivoId="d1" construir={construir}>
      <Text>contenido</Text>
    </ProveedorSincronizacion>,
  );
  await screen.findByText('contenido');
  await asentar();
}

beforeEach(() => {
  jest.clearAllMocks();
  mockAjustes.setState(PARTIDA);
  sincronizar.mockResolvedValue(RESUMEN);
  useEstadoSincronizacion.getState().reiniciar();
});

it.each([
  ['la copia apagada', {}],
  ['solo wifi y sin wifi', { encendida: true, soloConWifi: true }],
])('con %s no se habla con el servidor', async (_, ajustes) => {
  await montar(ajustes);

  expect(sincronizar).not.toHaveBeenCalled();
  expect(mockSubirArchivos).not.toHaveBeenCalled();
  // Lo que ya esperaba una decisión se sigue pudiendo decidir.
  expect(useEstadoSincronizacion.getState().porDecidir).toBe(2);
});

it('al encenderla sube en el momento, archivos incluidos', async () => {
  await montar({});
  cambiar({ encendida: true });

  await waitFor(() => expect(mockSubirArchivos).toHaveBeenCalledTimes(1));
  expect(sincronizar).toHaveBeenCalledTimes(1);
});

it('esperando a una wifi, sube en cuanto llega', async () => {
  await montar({ encendida: true, soloConWifi: true });
  cambiar({ hayWifi: true });

  await waitFor(() => expect(sincronizar).toHaveBeenCalledTimes(1));
});

it('si se apaga con una vuelta en marcha, los archivos ya no salen', async () => {
  let terminar: (resumen: typeof RESUMEN) => void = () => undefined;
  sincronizar.mockReturnValue(new Promise((resolver) => (terminar = resolver)));
  await montar({ encendida: true });
  cambiar({ encendida: false });
  await act(async () => terminar(RESUMEN));
  await asentar();

  expect(sincronizar).toHaveBeenCalledTimes(1);
  // Se le pregunta antes de cada archivo.
  expect(mockSubirArchivos.mock.calls.map(([seguir]) => seguir())).toEqual([false]);
});

it('una foto que no se pudo subir cuenta como algo por subir', async () => {
  mockSubirArchivos.mockResolvedValueOnce({ porSubir: 1 });
  await montar({ encendida: true });
  expect(useEstadoSincronizacion.getState().porSubir).toBe(true);
});
