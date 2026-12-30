// Cuándo salta el bloqueo y qué se ve mientras tanto.
//
// El reloj y el estado de la aplicación se mueven a mano: son justo las dos
// cosas que en un teléfono fallan sin que nadie se entere.
import { act, fireEvent, screen } from '@testing-library/react-native';
import * as SinApagarse from 'expo-keep-awake';
import * as AutenticacionLocal from 'expo-local-authentication';
import * as AlmacenSeguro from 'expo-secure-store';
import { AppState, StyleSheet, Text, type AppStateStatus } from 'react-native';

import {
  guardarAjustesBloqueo,
  leerAjustesBloqueo,
} from '@shared/services/seguridad/ajustesBloqueo';
import { registrarActividad } from '@shared/services/seguridad/actividad';
import { useMientrasSeLee, useSinApagarse } from '@shared/services/seguridad/lectura';
import { useAtras } from '@shared/navigation/atras';
import { simularBotonAtras } from '@shared/testing/botonAtras';
import { renderizar } from '@shared/testing/renderizar';

import { VigilanteBloqueo } from '../VigilanteBloqueo';

const mockAjustes: { data: { bloqueoBiometrico: boolean; segundosBloqueo: number } | undefined } = {
  data: undefined,
};
jest.mock('@modules/perfil/hooks/usePerfil', () => ({ useAjustes: () => mockAjustes }));

const oyentes = new Set<(estado: AppStateStatus) => void>();

beforeEach(() => {
  jest.useFakeTimers();
  (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen.clear();
  oyentes.clear();
  jest.mocked(AppState.addEventListener).mockImplementation((_tipo, oyente) => {
    oyentes.add(oyente);
    return { remove: () => oyentes.delete(oyente) };
  });
  mockAjustes.data = { bloqueoBiometrico: false, segundosBloqueo: 60 };
});

afterEach(() => jest.useRealTimers());

const cambiarA = (estado: AppStateStatus): void =>
  act(() => oyentes.forEach((oyente) => oyente(estado)));
const pasan = async (segundos: number): Promise<void> =>
  act(async () => jest.advanceTimersByTimeAsync(segundos * 1000));

function montar(bloqueada = false) {
  const alBloquear = jest.fn();
  const elemento = (tapada: boolean) => (
    <VigilanteBloqueo usuarioId="ana" bloqueada={tapada} alBloquear={alBloquear}>
      <Text>Mi diario</Text>
    </VigilanteBloqueo>
  );
  const vista = renderizar(elemento(bloqueada));
  return { alBloquear, bloquear: (tapada: boolean) => vista.rerender(elemento(tapada)) };
}

const tocar = (): unknown =>
  fireEvent(
    screen.getByTestId('contenido-privado', { includeHiddenElements: true }),
    'startShouldSetResponderCapture',
  );

describe('inactividad', () => {
  it('bloquea al cumplirse el plazo, no antes', async () => {
    const { alBloquear } = montar();

    await pasan(59);
    expect(alBloquear).not.toHaveBeenCalled();
    await pasan(1);
    expect(alBloquear).toHaveBeenCalledTimes(1);
  });

  it('un toque reinicia la cuenta', async () => {
    const { alBloquear } = montar();

    await pasan(50);
    tocar();
    await pasan(50);
    expect(alBloquear).not.toHaveBeenCalled();
    await pasan(10);
    expect(alBloquear).toHaveBeenCalledTimes(1);
  });

  it('escribir sin tocar la pantalla también', async () => {
    const { alBloquear } = montar();

    await pasan(50);
    registrarActividad();
    await pasan(50);

    expect(alBloquear).not.toHaveBeenCalled();
  });

  it('mirar los toques no los intercepta', () => {
    montar();
    expect(tocar()).toBe(false);
  });

  it('con el plazo a cero no bloquea nunca', async () => {
    mockAjustes.data = { bloqueoBiometrico: false, segundosBloqueo: 0 };
    const { alBloquear } = montar();

    await pasan(86_400);

    expect(alBloquear).not.toHaveBeenCalled();
  });

  it('recién desbloqueada empieza a contar de cero', async () => {
    // Si se quedara con la actividad de antes, volvería a bloquearse sola
    // nada más abrirla, y no habría forma de entrar.
    const { alBloquear, bloquear } = montar(true);
    await pasan(600);
    expect(alBloquear).not.toHaveBeenCalled();

    bloquear(false);
    await pasan(59);
    expect(alBloquear).not.toHaveBeenCalled();
    await pasan(1);
    expect(alBloquear).toHaveBeenCalledTimes(1);
  });
});

describe('segundo plano', () => {
  // En un teléfono los temporizadores se detienen. Aquí se imita moviendo solo
  // el reloj, sin dejar que corran.
  const fueraDurante = (segundos: number): void => {
    cambiarA('background');
    jest.setSystemTime(Date.now() + segundos * 1000);
    cambiarA('active');
  };

  it('al volver cuenta el rato que se estuvo fuera', () => {
    const { alBloquear } = montar();
    fueraDurante(61);
    expect(alBloquear).toHaveBeenCalledTimes(1);
  });

  it('salir un momento a mirar un mensaje no bloquea', () => {
    const { alBloquear } = montar();
    fueraDurante(20);
    expect(alBloquear).not.toHaveBeenCalled();
  });

  it.each(['inactive', 'background'] as const)(
    'en %s tapa el contenido, que es lo que se ve en el selector de aplicaciones',
    (estado) => {
      montar();
      expect(screen.queryByTestId('cortina-privacidad')).toBeNull();

      cambiarA(estado);
      expect(screen.getByTestId('cortina-privacidad')).toBeTruthy();

      cambiarA('active');
      expect(screen.queryByTestId('cortina-privacidad')).toBeNull();
    },
  );

  it('decide si bloquear antes de destapar', () => {
    const { alBloquear } = montar();
    let tapadoAlBloquear = false;
    alBloquear.mockImplementation(() => {
      tapadoAlBloquear = screen.queryByTestId('cortina-privacidad') !== null;
    });

    fueraDurante(61);

    expect(tapadoAlBloquear).toBe(true);
  });
});

describe('bloqueada', () => {
  it('oculta el contenido sin desmontarlo', () => {
    montar(true);

    expect(screen.queryByText('Mi diario')).toBeNull();
    expect(screen.getByText('Mi diario', { includeHiddenElements: true })).toBeTruthy();
  });

  it('lo oculta a la vista, no solo al lector de pantalla', () => {
    montar(true);

    const contenido = screen.getByTestId('contenido-privado', { includeHiddenElements: true });
    expect(StyleSheet.flatten(contenido.props.style).display).toBe('none');
  });
});

describe('de dónde sale el plazo', () => {
  it('guarda en el dispositivo lo que dice el servidor, para el próximo arranque', async () => {
    mockAjustes.data = { bloqueoBiometrico: true, segundosBloqueo: 300 };
    montar();
    await pasan(0);

    expect(await leerAjustesBloqueo('ana')).toEqual({ pedirAlAbrir: true, segundosDeEspera: 300 });
  });

  it('sin conexión usa la última copia', async () => {
    mockAjustes.data = undefined;
    await guardarAjustesBloqueo('ana', { pedirAlAbrir: false, segundosDeEspera: 300 });
    const { alBloquear } = montar();
    // Leer la copia es asíncrono; hasta entonces rige el plazo por defecto.
    await pasan(0);

    await pasan(299);
    expect(alBloquear).not.toHaveBeenCalled();
    await pasan(1);
    expect(alBloquear).toHaveBeenCalledTimes(1);
  });

  it('no poder guardar la copia no rompe nada', async () => {
    jest.mocked(AlmacenSeguro.setItemAsync).mockRejectedValueOnce(new Error('no disponible'));
    montar();
    await pasan(0);

    expect(screen.getByText('Mi diario')).toBeTruthy();
  });
});

describe('el botón «atrás» de Android', () => {
  const alVolver = jest.fn(() => true);
  const Pantalla = () => {
    useAtras(alVolver);
    return <Text>Mi diario</Text>;
  };
  const elemento = (bloqueada: boolean, conPantalla: boolean) => (
    <VigilanteBloqueo usuarioId="ana" bloqueada={bloqueada} alBloquear={jest.fn()}>
      {conPantalla ? <Pantalla /> : null}
    </VigilanteBloqueo>
  );
  beforeEach(() => alVolver.mockClear());
  afterEach(() => jest.restoreAllMocks());

  it('bloqueada, deja la aplicación aunque la pantalla de debajo se abra después', async () => {
    const atras = simularBotonAtras();
    const vista = renderizar(elemento(true, false));
    // Al apuntarse la última, sería la primera en responder.
    vista.rerender(elemento(true, true));

    await atras.pulsar();
    expect(alVolver).not.toHaveBeenCalled();
    expect(atras.salirDeLaAplicacion).toHaveBeenCalledTimes(1);

    vista.rerender(elemento(false, true));
    await atras.pulsar();
    expect(alVolver).toHaveBeenCalledTimes(1);
    expect(atras.salirDeLaAplicacion).toHaveBeenCalledTimes(1);
  });
});

// Sin PIN, rostro ni huella no hay nada que pedir: se cerraría y se abriría sola en mitad de
// una lectura.
describe('en un teléfono sin ningún bloqueo', () => {
  const nivel = jest.mocked(AutenticacionLocal.getEnrolledLevelAsync);
  const { NONE, SECRET } = AutenticacionLocal.SecurityLevel;
  afterEach(() => nivel.mockResolvedValue(3 as never));

  it('no se bloquea', async () => {
    nivel.mockResolvedValue(NONE);
    const { alBloquear } = montar();
    await pasan(0);
    await pasan(600);
    expect(alBloquear).not.toHaveBeenCalled();
  });

  it('si al volver ya tiene PIN, cuenta el rato que haya pasado', async () => {
    nivel.mockResolvedValue(NONE);
    const { alBloquear } = montar();
    await pasan(0);
    await pasan(600);
    cambiarA('background');
    nivel.mockResolvedValue(SECRET);
    cambiarA('active');
    await pasan(0);
    expect(alBloquear).toHaveBeenCalledTimes(1);
  });

  it('si el teléfono no contesta, se bloquea igual', async () => {
    nivel.mockRejectedValue(new Error('no contesta'));
    const { alBloquear } = montar();
    await pasan(60);
    expect(alBloquear).toHaveBeenCalledTimes(1);
  });
});

describe('mientras se lee', () => {
  const CLAVE = 'qfaith.lectura';
  const guardado = (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen;
  let elegir: (sinApagarse: boolean) => void = () => undefined;

  function Lectura({ seLee }: { readonly seLee: boolean }) {
    useMientrasSeLee(seLee);
    const [puesto, cambiar] = useSinApagarse();
    elegir = cambiar;
    return <Text>{puesto ? 'sin apagarse' : 'como siempre'}</Text>;
  }

  async function leer(usuarioId = 'ana') {
    const alBloquear = jest.fn();
    const elemento = (seLee: boolean, bloqueada = false) => (
      <VigilanteBloqueo usuarioId={usuarioId} bloqueada={bloqueada} alBloquear={alBloquear}>
        {/* Se abre después que lo de fuera, como en la aplicación. */}
        {seLee ? <Lectura seLee /> : <Text>La lista</Text>}
      </VigilanteBloqueo>
    );
    const vista = renderizar(elemento(false));
    await pasan(0);
    vista.rerender(elemento(true));
    await pasan(0);
    return {
      alBloquear,
      salir: () => vista.rerender(elemento(false)),
      bloquear: () => vista.rerender(elemento(true, true)),
    };
  }
  const elegido = (usuarioId = 'ana') =>
    guardado.set(CLAVE, JSON.stringify({ usuarioId, sinApagarse: true }));

  beforeEach(() => jest.clearAllMocks());

  it('de entrada se bloquea como siempre', async () => {
    const { alBloquear } = await leer();

    await pasan(60);
    expect(alBloquear).toHaveBeenCalledTimes(1);
    expect(SinApagarse.activateKeepAwakeAsync).not.toHaveBeenCalled();
  });

  it('si se elige, espera una hora desde el último toque y entonces bloquea', async () => {
    elegido();
    const { alBloquear, bloquear } = await leer();
    expect(SinApagarse.activateKeepAwakeAsync).toHaveBeenCalledTimes(1);

    await pasan(30 * 60);
    tocar();
    await pasan(59 * 60);
    expect(alBloquear).not.toHaveBeenCalled();
    await pasan(60);
    expect(alBloquear).toHaveBeenCalled();
    bloquear();
    expect(SinApagarse.deactivateKeepAwake).toHaveBeenCalled();
  });

  it('elegirlo leyendo vale desde ese momento, y se recuerda', async () => {
    const { alBloquear } = await leer();
    await pasan(40);

    act(() => elegir(true));
    await pasan(10 * 60);

    expect(alBloquear).not.toHaveBeenCalled();
    expect(JSON.parse(guardado.get(CLAVE) ?? '{}')).toEqual({
      usuarioId: 'ana',
      sinApagarse: true,
    });
  });

  it('lo que eligió una cuenta no vale en otra', async () => {
    elegido('luis');
    const { alBloquear } = await leer('ana');

    await pasan(60);
    expect(alBloquear).toHaveBeenCalledTimes(1);
  });

  it('con lo guardado estropeado se bloquea como siempre', async () => {
    guardado.set(CLAVE, '{roto');
    const { alBloquear } = await leer();

    await pasan(60);
    expect(alBloquear).toHaveBeenCalledTimes(1);
  });

  it('al dejar de leer vuelve a contar el plazo de siempre, desde ahí', async () => {
    elegido();
    const { alBloquear, salir } = await leer();
    await pasan(20 * 60);

    salir();
    expect(alBloquear).not.toHaveBeenCalled();
    expect(SinApagarse.deactivateKeepAwake).toHaveBeenCalledTimes(1);
    await pasan(59);
    expect(alBloquear).not.toHaveBeenCalled();
    await pasan(1);
    expect(alBloquear).toHaveBeenCalledTimes(1);
  });

  it('el rato fuera de la aplicación cuenta con el plazo de siempre', async () => {
    elegido();
    const { alBloquear } = await leer();
    await pasan(20 * 60);

    // Mirar un mensaje no obliga a identificarse a mitad de una predicación.
    cambiarA('background');
    jest.setSystemTime(Date.now() + 30_000);
    cambiarA('active');
    expect(alBloquear).not.toHaveBeenCalled();
    await pasan(20 * 60);
    expect(alBloquear).not.toHaveBeenCalled();

    // Fuera, los relojes de la aplicación no corren.
    cambiarA('background');
    jest.setSystemTime(Date.now() + 60_000);
    cambiarA('active');
    expect(alBloquear).toHaveBeenCalled();
  });

  it('sin bloqueo elegido, tras una hora sin tocarla la pantalla se puede apagar', async () => {
    mockAjustes.data = { bloqueoBiometrico: false, segundosBloqueo: 0 };
    elegido();
    const { alBloquear } = await leer();

    await pasan(61 * 60);
    expect(SinApagarse.deactivateKeepAwake).toHaveBeenCalledTimes(1);
    tocar();
    await pasan(60);
    expect(SinApagarse.activateKeepAwakeAsync).toHaveBeenCalledTimes(2);
    expect(alBloquear).not.toHaveBeenCalled();
  });
});
