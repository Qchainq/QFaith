// Lo que pasa alrededor de cada ronda: qué se ve de lo que llega, y qué si algo no va.
import { act, fireEvent, screen } from '@testing-library/react-native';
import { useQuery } from '@tanstack/react-query';
import { addNetworkStateListener, getNetworkStateAsync, type NetworkState } from 'expo-network';
import { createRef } from 'react';
import { Text } from 'react-native';

import { EstadoVacio } from '@shared/components/EstadoVacio';
import { configuracion } from '@shared/constants/configuracion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import { crearAlmacenSqlite } from '@shared/database/almacenSqlite';
import { abrirBaseCifrada, descartarBaseSinClave } from '@shared/database/baseCifrada';
import type { EjecutorSql } from '@shared/database/ejecutorSql';
import type { SobreCifrado } from '@shared/services/crypto/tipos';
import {
  crearPostgrestEnMemoria,
  filaDe,
  USUARIO,
} from '@shared/services/supabase/__tests__/postgrestEnMemoria';
import { crearMotorSincronizacion } from '@shared/services/sync/motorSincronizacion';
import type { PuertoRemoto } from '@shared/services/sync/puertoRemoto';
import {
  crearServidorEnMemoria,
  type ServidorEnMemoria,
} from '@shared/services/sync/__tests__/servidorEnMemoria';
import es from '@shared/i18n/locales/es.json';
import { useEstadoSincronizacion } from '@shared/state/estadoSincronizacion';
import { crearEjecutorNodeSqlite } from '@shared/testing/ejecutorNodeSqlite';
import { renderizar } from '@shared/testing/renderizar';
import { crearTelefono } from '@shared/testing/telefonoConBase';

import {
  ProveedorSincronizacion,
  useSincronizacion,
  type ControlDeSincronizacion,
  type Sincronizacion,
} from '../services/contextoSincronizacion';
import { crearSincronizacionDePrueba } from './sincronizacionDePrueba';

const mockCopia = { seSabe: true, encendida: true, soloConWifi: false };
jest.mock('@modules/perfil/hooks/usePerfil', () => ({ useCopiaEnLaNube: () => mockCopia }));

jest.mock('@shared/services/auth/servicioAutenticacion', () => ({ tokenAcceso: async () => 't' }));
let mockEjecutor: EjecutorSql;
const mockBase = { abrir: async () => mockEjecutor, empezarOtra: async () => undefined as void };
jest.mock('@shared/database/ejecutorExpo', () => ({
  crearEjecutorExpo: () => mockBase.abrir(),
  empezarOtraBase: () => mockBase.empezarOtra(),
}));

const sobre = (texto: string): SobreCifrado => ({
  encryptedPayload: texto,
  encryptionVersion: 1,
  keyId: 'k',
  nonce: `n-${texto}`,
  contentHash: texto,
});

let servidor: ServidorEnMemoria;

const { fetch } = globalThis;
afterEach(() => void (globalThis.fetch = fetch));

beforeEach(() => {
  mockEjecutor = crearEjecutorNodeSqlite();
  mockBase.abrir = async () => mockEjecutor;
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

describe('lo guardado en el teléfono', () => {
  const { sinBase } = es.sincronizacion;
  const pulsar = (name: string) =>
    act(async () => void fireEvent.press(screen.getByRole('button', { name })));

  it('si no se abre, se dice, y se puede volver a probar o salir', async () => {
    const abierta = crearSincronizacionDePrueba({ usuarioId: 'ana', remoto: servidor });
    const construir = jest
      .fn(async () => abierta)
      .mockRejectedValueOnce(new Error('database or disk is full'))
      .mockRejectedValueOnce(new Error('database or disk is full'));
    const alCerrarSesion = jest.fn();
    renderizar(
      <ProveedorSincronizacion
        usuarioId="ana"
        dispositivoId="movil"
        construir={construir}
        alCerrarSesion={alCerrarSesion}
      >
        <CuantasSeVen />
      </ProveedorSincronizacion>,
    );
    expect(await screen.findByText(sinBase.titulo)).toBeTruthy();

    await pulsar(es.perfil.cerrarSesion);
    expect(alCerrarSesion).toHaveBeenCalledTimes(1);

    await pulsar(es.comun.reintentar);
    expect(await screen.findByText(sinBase.titulo)).toBeTruthy();
    await pulsar(es.comun.reintentar);
    expect(await screen.findByText('se ven 0')).toBeTruthy();
    expect(screen.queryByText(sinBase.titulo)).toBeNull();
  });

  describe('si falta la clave con la que se abre', () => {
    const { sinLlave } = sinBase;
    let telefono: ReturnType<typeof crearTelefono>;
    beforeEach(async () => {
      const { transporte, escribir } = crearPostgrestEnMemoria();
      escribir('prayers', filaDe(1, 'una oración'));
      globalThis.fetch = transporte;

      telefono = crearTelefono();
      mockBase.abrir = () => abrirBaseCifrada(telefono.abrirAplicacion().piezas);
      mockBase.empezarOtra = () => descartarBaseSinClave(telefono.abrirAplicacion().piezas);
      await crearAlmacenSqlite(await mockBase.abrir(), USUARIO);
    });
    afterEach(() => telefono.tirar());

    const alAbrir = () =>
      renderizar(
        <ProveedorSincronizacion usuarioId={USUARIO} dispositivoId="movil">
          <CuantasSeVen />
        </ProveedorSincronizacion>,
      );

    it('se cuenta qué se pierde, y solo entonces se empieza otra', async () => {
      telefono.llavero.clave = null;
      const antes = telefono.leer('qfaith.db');
      alAbrir();
      expect(await screen.findByText(sinLlave.titulo)).toBeTruthy();

      await pulsar(es.comun.reintentar);
      expect(await screen.findByText(sinLlave.mensaje)).toBeTruthy();
      await pulsar(sinLlave.empezar);
      expect(screen.getByText(sinLlave.pregunta)).toBeTruthy();
      expect(telefono.leer('qfaith.db')).toEqual(antes);

      await pulsar(sinLlave.confirmar);
      // Lo que había en la cuenta, que ha vuelto a bajar.
      expect(await screen.findByText('se ven 1')).toBeTruthy();
      expect(telefono.leer('qfaith.db')).not.toEqual(antes);
    });

    it('si no se ha podido quitar, se vuelve a ofrecer', async () => {
      telefono.llavero.clave = null;
      mockBase.empezarOtra = async () => Promise.reject(new Error('no se puede'));
      alAbrir();
      await screen.findByText(sinLlave.titulo);

      await pulsar(sinLlave.empezar);
      await pulsar(sinLlave.confirmar);

      expect(await screen.findByRole('button', { name: sinLlave.empezar })).toBeTruthy();
    });

    it('si es otra cosa, no se ofrece', async () => {
      telefono.llavero.clave = 'b'.repeat(64);
      alAbrir();

      expect(await screen.findByText(sinBase.titulo)).toBeTruthy();
      expect(screen.queryByRole('button', { name: sinLlave.empezar })).toBeNull();
    });
  });

  it('al estrenar un tipo se pide lo que ya hubiera de él', async () => {
    // Por donde iba la versión anterior, que no decía qué tipos conocía.
    const { transporte, escribir } = crearPostgrestEnMemoria();
    escribir('prayers', filaDe(1, 'una oración'));
    globalThis.fetch = transporte;
    const deAntes = await crearAlmacenSqlite(mockEjecutor, USUARIO);
    await deAntes.escribirCursorSincronizacion(1);

    renderizar(
      <ProveedorSincronizacion usuarioId={USUARIO} dispositivoId="movil">
        <CuantasSeVen />
      </ProveedorSincronizacion>,
    );

    expect(await screen.findByText('se ven 1')).toBeTruthy();
  });
});

describe('lo que se acaba de escribir', () => {
  const { trasEscribirMs, ultimaRondaMs } = configuracion.sincronizacion;
  const pasan = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));
  const enElServidor = () => servidor.filas().map((fila) => fila.sobre.encryptedPayload);

  /** La aplicación abierta y al día, con algo recién guardado. */
  async function trasEscribir(remoto: PuertoRemoto = servidor) {
    const deAqui = crearSincronizacionDePrueba({ usuarioId: 'ana', remoto });
    const control = createRef<ControlDeSincronizacion>();
    const construir = async () => deAqui;
    const { unmount } = renderizar(
      <ProveedorSincronizacion
        ref={control}
        usuarioId="ana"
        dispositivoId="movil"
        construir={construir}
      >
        <CuantasSeVen />
      </ProveedorSincronizacion>,
    );
    await pasan(0);
    await deAqui.motor.registrarCambioLocal({ tipoEntidad: 'prayers', sobre: sobre('nueva') });
    return { ...deAqui, control: control.current!, unmount };
  }

  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    mockCopia.encendida = true;
    jest.useRealTimers();
  });

  it('sube en unos segundos, sin esperar a la ronda siguiente', async () => {
    await trasEscribir();
    expect(enElServidor()).toEqual([]);
    await pasan(trasEscribirMs);
    expect(enElServidor()).toEqual(['nueva']);
    expect(useEstadoSincronizacion.getState().porSubir).toBe(false);
  });

  it('sube al cerrar la sesión, aunque la pantalla ya no esté', async () => {
    const { control, motor, unmount } = await trasEscribir();
    const ultima = control.ultimaRonda();
    unmount();
    await pasan(0);
    await ultima;

    expect(enElServidor()).toEqual(['nueva']);
    expect(motor.estaParado()).toBe(true);
  });

  it('si el servidor no contesta, no se espera más de la cuenta', async () => {
    let contesta = true;
    const { control, motor, unmount } = await trasEscribir({
      ...servidor,
      enviar: (cambios) => (contesta ? servidor.enviar(cambios) : new Promise(() => undefined)),
    });
    contesta = false;
    const terminada = jest.fn();
    void control.ultimaRonda().then(terminada);
    unmount();

    await pasan(ultimaRondaMs - 1);
    expect(terminada).not.toHaveBeenCalled();
    await pasan(1);
    expect(terminada).toHaveBeenCalled();
    expect(motor.estaParado()).toBe(true);
  });

  it('con la copia apagada no sale nada, tampoco al cerrar la sesión', async () => {
    mockCopia.encendida = false;
    const { control, unmount } = await trasEscribir();
    const ultima = control.ultimaRonda();
    unmount();
    await pasan(ultimaRondaMs);
    await ultima;
    expect(enElServidor()).toEqual([]);
  });

  it('si todo está arriba, cerrar la sesión no espera a nadie', async () => {
    const { control, motor, unmount } = await trasEscribir();
    await pasan(trasEscribirMs);
    servidor.desconectar();
    const sincronizar = jest.spyOn(motor, 'sincronizar');
    const ultima = control.ultimaRonda();
    unmount();
    await ultima;
    expect(sincronizar).not.toHaveBeenCalled();
  });
});

describe('un teléfono nuevo', () => {
  const { reintentoMs } = configuracion.sincronizacion;
  const { porTraer } = es.sincronizacion;
  const pasan = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));
  const abrir = async (remoto: PuertoRemoto = servidor) => {
    const deAqui = crearSincronizacionDePrueba({ usuarioId: 'ana', remoto });
    const construir = async () => deAqui;
    renderizar(
      <ProveedorSincronizacion usuarioId="ana" dispositivoId="movil" construir={construir}>
        <CuantasSeVen />
        <EstadoVacio loTuyo icono="oracion" mensaje="Aún no has escrito nada" />
        <EstadoVacio icono="buscar" mensaje="No hay resultados" />
      </ProveedorSincronizacion>,
    );
    await pasan(0);
    return deAqui;
  };

  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    mockCopia.encendida = true;
    mockCopia.soloConWifi = false;
    jest.useRealTimers();
  });

  it('si se corta la primera descarga no dice que no hay nada, y vuelve a probar enseguida', async () => {
    await desdeOtro(1);
    servidor.desconectar();
    const { almacen } = await abrir();
    expect(screen.getByText(porTraer.titulo)).toBeTruthy();
    expect(screen.getByText(porTraer.fallo)).toBeTruthy();
    expect(screen.queryByText('Aún no has escrito nada')).toBeNull();
    // Lo que no es suyo se queda como estaba.
    expect(screen.getByText('No hay resultados')).toBeTruthy();

    servidor.conectar();
    await pasan(reintentoMs);
    expect(await screen.findByText('se ven 1')).toBeTruthy();
    expect(screen.queryByText(porTraer.titulo)).toBeNull();
    expect(await almacen.seTrajoTodo()).toBe(true);
  });

  it('cuando tarda, dice que está llegando; cuando no, no dice nada', async () => {
    let contestar: () => void = () => undefined;
    const cuandoConteste = new Promise<void>((resolver) => (contestar = resolver));
    await abrir({
      ...servidor,
      descargar: async (pedido) => {
        await cuandoConteste;
        return servidor.descargar(pedido);
      },
    });
    expect(screen.queryByText(porTraer.titulo)).toBeNull();
    await pasan(1500);
    expect(screen.getByText(porTraer.llegando)).toBeTruthy();
    await act(async () => contestar());
    await pasan(0);
    expect(screen.getByText('Aún no has escrito nada')).toBeTruthy();
  });

  it('con la copia apagada, o esperando a una wifi, dice dónde está lo suyo', async () => {
    mockCopia.encendida = false;
    await abrir();
    expect(screen.getByText(porTraer.apagada)).toBeTruthy();
    screen.unmount();

    Object.assign(mockCopia, { encendida: true, soloConWifi: true });
    const conDatos = { type: 'CELLULAR' } as NetworkState;
    // Lo preguntan dos: quien sincroniza y quien lo cuenta.
    jest.mocked(getNetworkStateAsync).mockResolvedValueOnce(conDatos);
    jest.mocked(getNetworkStateAsync).mockResolvedValueOnce(conDatos);
    await abrir();
    expect(screen.getByText(porTraer.esperaWifi)).toBeTruthy();
  });

  it('al volver la red se entera de lo del otro, sin esperar a la ronda siguiente', async () => {
    let red: (estado: NetworkState) => void = () => undefined;
    jest.mocked(addNetworkStateListener).mockImplementation((avisar) => {
      red = avisar;
      return { remove: () => undefined } as ReturnType<typeof addNetworkStateListener>;
    });
    await abrir();
    await desdeOtro(2);
    await act(async () => red({ isConnected: false }));
    await pasan(reintentoMs);
    expect(screen.getByText('se ven 0')).toBeTruthy();
    await act(async () => red({ isConnected: true }));
    await pasan(0);
    expect(screen.getByText('se ven 2')).toBeTruthy();
  });
});
