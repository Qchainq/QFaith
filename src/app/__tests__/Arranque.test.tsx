// El arranque decide si se monta el flujo de acceso o el contenido. Lo que se
// prueba aquí es la traducción de cada paso del caso de uso a una fase, que es
// lo que separa a un usuario de su información privada.
//
// El caso de uso se sustituye por un doble: su lógica tiene sus propias
// pruebas, y aquí interesa el enrutado, no la red.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as AutenticacionLocal from 'expo-local-authentication';

import { ErrorApp } from '@shared/errores/erroresApp';
import es from '@shared/i18n/locales/es.json';
import { guardarAjustesBloqueo } from '@shared/services/seguridad/ajustesBloqueo';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { useEstadoSincronizacion } from '@shared/state/estadoSincronizacion';
import { renderizar } from '@shared/testing/renderizar';

import { Arranque } from '../Arranque';
import { abrirPerfil, pulsar as tocar } from './laAppEntera';

const mockAcceso = {
  crearCuenta: jest.fn(),
  entrarConCuenta: jest.fn(),
  reanudarSesion: jest.fn(),
  reabrirSesion: jest.fn(),
  bloquearSesion: jest.fn(),
  confirmarCuenta: jest.fn(),
  salir: jest.fn(),
  olvidarEsteDispositivo: jest.fn(),
};

jest.mock('@modules/autenticacion/use-cases/accesoACuenta', () => ({
  crearCuenta: (...args: never[]) => mockAcceso.crearCuenta(...args),
  entrarConCuenta: (...args: never[]) => mockAcceso.entrarConCuenta(...args),
  reanudarSesion: (...args: never[]) => mockAcceso.reanudarSesion(...args),
  reabrirSesion: (...args: never[]) => mockAcceso.reabrirSesion(...args),
  bloquearSesion: () => mockAcceso.bloquearSesion(),
  confirmarCuenta: (...args: never[]) => mockAcceso.confirmarCuenta(...args),
  salir: (...args: never[]) => mockAcceso.salir(...args),
  olvidarEsteDispositivo: (...args: never[]) => mockAcceso.olvidarEsteDispositivo(...args),
}));

const mockPuerta = { abiertas: jest.fn(), entrar: jest.fn(), retomar: jest.fn() };
jest.mock('@modules/autenticacion/use-cases/entrarPorPuerta', () => ({
  puertasAbiertas: () => mockPuerta.abiertas(),
  entrarPorPuerta: (_: unknown, puerta: string) => mockPuerta.entrar(puerta),
  retomarGoogle: () => mockPuerta.retomar(),
}));

const mockBorrarTemporales = jest.fn();
jest.mock('@shared/services/storage/temporales', () => ({
  ...jest.requireActual('@shared/services/storage/temporales'),
  borrarTemporales: () => mockBorrarTemporales(),
}));

const mockTerminar = jest.fn();
jest.mock('@modules/autenticacion/use-cases/recuperarContrasena', () => ({
  crearRecuperacionDeContrasena: () => ({ pedirCodigo: jest.fn(), terminar: mockTerminar }),
}));

const mockCambiar = jest.fn();
jest.mock('@modules/autenticacion/use-cases/cambiarContrasena', () => ({
  ...jest.requireActual('@modules/autenticacion/use-cases/cambiarContrasena'),
  cambiarContrasena: (...args: never[]) => mockCambiar(...args),
}));

const mockCorreo = {
  pedir: jest.fn(),
  otro: jest.fn(),
  confirmar: jest.fn(),
  terminar: jest.fn(async (usuario: unknown) => usuario),
};
jest.mock('@modules/autenticacion/use-cases/cambiarCorreo', () => ({
  correoPorConfirmar: async () => null,
  pedirCambioDeCorreo: (...args: never[]) => mockCorreo.pedir(...args),
  pedirOtroCodigo: (...args: never[]) => mockCorreo.otro(...args),
  confirmarCambioDeCorreo: (...args: never[]) => mockCorreo.confirmar(...args),
  terminarCambioDeCorreo: (usuario: unknown) => mockCorreo.terminar(usuario),
}));

const USUARIO = { id: 'abc', correo: 'ana@ejemplo.invalid' };
const CREDENCIALES = { correo: 'ana@ejemplo.invalid', contrasena: 'lámpara violín montaña' };

beforeEach(() => {
  useEstadoSesion.setState({
    fase: 'comprobando',
    usuario: null,
    // Sin esto se filtraba de una prueba a otra y el arranque montaba la
    // sincronización cuando no debía.
    dispositivoId: null,
  });
  mockAcceso.reanudarSesion.mockResolvedValue({ tipo: 'sinSesion' });
  mockAcceso.reabrirSesion.mockResolvedValue({ tipo: 'reabierta' });
  mockPuerta.abiertas.mockResolvedValue([]);
  mockPuerta.retomar.mockResolvedValue(null);
});

const { onboarding, autenticacion, perfil } = es;

function rellenarYEnviar(): void {
  fireEvent.changeText(screen.getByLabelText('Correo electrónico'), CREDENCIALES.correo);
  fireEvent.changeText(screen.getByLabelText('Contraseña'), CREDENCIALES.contrasena);
  fireEvent.press(screen.getByRole('checkbox', { name: autenticacion.yaLaGuarde }));
  fireEvent.press(screen.getByRole('button', { name: autenticacion.crearCuenta }));
}

describe('primer arranque', () => {
  it('borra las copias sin cifrar que quedaran de elegir una foto', () => {
    mockBorrarTemporales.mockClear();
    renderizar(<Arranque />);
    expect(mockBorrarTemporales).toHaveBeenCalledTimes(1);
  });

  it('lleva al onboarding cuando no hay sesión guardada', async () => {
    renderizar(<Arranque />);

    await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('onboarding'));
    expect(screen.getByText(onboarding.bienvenidaTitulo)).toBeTruthy();
  });

  it('con sesión y claves en el dispositivo entra directo', async () => {
    mockAcceso.reanudarSesion.mockResolvedValue({
      tipo: 'listo',
      usuario: USUARIO,
      dispositivoId: 'dispositivo-1',
    });
    renderizar(<Arranque />);

    await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('lista'));
    expect(useEstadoSesion.getState().usuario).toEqual(USUARIO);
  });

  it('con sesión pero sin claves pide la contraseña, con el correo ya puesto', async () => {
    mockAcceso.reanudarSesion.mockResolvedValue({ tipo: 'volverAEntrar', correo: USUARIO.correo });
    renderizar(<Arranque />);

    expect(await screen.findByText(/para abrir tu contenido en este teléfono/)).toBeTruthy();
    expect(screen.getByRole('header', { name: autenticacion.entrarTitulo })).toBeTruthy();
    expect(screen.getByLabelText('Correo electrónico').props.value).toBe(USUARIO.correo);
  });

  it('si la comprobación falla, no deja al usuario en una pantalla de carga', async () => {
    // Sin red, por ejemplo. Se entra por el camino normal (invariante 4).
    mockAcceso.reanudarSesion.mockRejectedValue(new Error('sin red'));
    renderizar(<Arranque />);

    await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('onboarding'));
  });

  it('la comprobación se hace una sola vez', async () => {
    renderizar(<Arranque />);

    await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('onboarding'));
    expect(mockAcceso.reanudarSesion).toHaveBeenCalledTimes(1);
  });
});

describe('cuenta abierta sin preguntar al servidor', () => {
  const PASO = {
    tipo: 'listo',
    usuario: USUARIO,
    dispositivoId: 'dispositivo-1',
    porConfirmar: true,
  };

  it('enseña el contenido sin esperar la respuesta', async () => {
    mockAcceso.reanudarSesion.mockResolvedValue(PASO);
    mockAcceso.confirmarCuenta.mockReturnValue(new Promise(() => undefined));
    renderizar(<Arranque />);

    await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('lista'));
    expect(mockAcceso.confirmarCuenta).toHaveBeenCalledWith(expect.anything(), USUARIO);
  });

  it('si el servidor dice que la sesión está cerrada, sale y lo explica', async () => {
    mockAcceso.reanudarSesion.mockResolvedValue(PASO);
    mockAcceso.confirmarCuenta.mockResolvedValue('cerrada');
    renderizar(<Arranque />);

    expect(await screen.findByText(/Tu sesión ha caducado/)).toBeTruthy();
    expect(useEstadoSesion.getState()).toMatchObject({ fase: 'sinSesion', usuario: null });
    expect(mockAcceso.salir).toHaveBeenCalled();
  });

  it('si se le ha retirado el acceso, además olvida la clave, y dice por qué', async () => {
    mockAcceso.reanudarSesion.mockResolvedValue(PASO);
    mockAcceso.confirmarCuenta.mockResolvedValue('retirada');
    renderizar(<Arranque />);

    expect(await screen.findByText(/Se ha retirado el acceso a este dispositivo/)).toBeTruthy();
    expect(useEstadoSesion.getState()).toMatchObject({ fase: 'sinSesion', usuario: null });
    expect(mockAcceso.olvidarEsteDispositivo).toHaveBeenCalled();
    expect(mockAcceso.salir).not.toHaveBeenCalled();
  });

  it('si el servidor deja de admitir la sesión al sincronizar, lo comprueba', async () => {
    mockAcceso.reanudarSesion.mockResolvedValue({ ...PASO, porConfirmar: false });
    mockAcceso.confirmarCuenta.mockResolvedValue('alDia');
    renderizar(<Arranque />);
    await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('lista'));
    expect(mockAcceso.confirmarCuenta).not.toHaveBeenCalled();
    const { fallar, comenzar } = useEstadoSincronizacion.getState();

    // Sin red, o con el servidor caído, no hay nada que comprobar.
    await act(async () => fallar('errores.sinConexion'));
    expect(mockAcceso.confirmarCuenta).not.toHaveBeenCalled();
    // Y si sigue sin admitirla en la siguiente ronda, se vuelve a preguntar.
    for (const vez of [1, 2]) {
      await act(async () => {
        comenzar();
        fallar('errores.autenticacion');
      });
      await waitFor(() => expect(mockAcceso.confirmarCuenta).toHaveBeenCalledTimes(vez));
      await act(async () => comenzar());
    }
  });

  it('sin respuesta sigue dentro y vuelve a preguntar más tarde', async () => {
    // Sin bloqueo por inactividad, que cortaría la espera.
    await guardarAjustesBloqueo(USUARIO.id, { pedirAlAbrir: false, segundosDeEspera: 0 });
    mockAcceso.reanudarSesion.mockResolvedValue(PASO);
    mockAcceso.confirmarCuenta.mockResolvedValueOnce('sinRespuesta').mockResolvedValueOnce('alDia');
    jest.useFakeTimers();
    try {
      renderizar(<Arranque />);
      await act(async () => jest.advanceTimersByTimeAsync(0));
      expect(useEstadoSesion.getState().fase).toBe('lista');
      expect(mockAcceso.confirmarCuenta).toHaveBeenCalledTimes(1);

      await act(async () => jest.advanceTimersByTimeAsync(5 * 60_000));
      expect(mockAcceso.confirmarCuenta).toHaveBeenCalledTimes(2);

      // Ya contestó: no se le vuelve a preguntar.
      await act(async () => jest.advanceTimersByTimeAsync(30 * 60_000));
      await act(async () => useEstadoSesion.setState({ fase: 'bloqueada' }));
      await act(async () => useEstadoSesion.setState({ fase: 'lista' }));
      expect(mockAcceso.confirmarCuenta).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });

  it('una respuesta tardía no echa a quien entró después', async () => {
    let responder: (estado: string) => void = () => undefined;
    mockAcceso.reanudarSesion.mockResolvedValue(PASO);
    mockAcceso.confirmarCuenta.mockResolvedValue('alDia').mockReturnValueOnce(
      new Promise((resolver) => {
        responder = resolver;
      }),
    );
    renderizar(<Arranque />);
    await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('lista'));

    act(() => useEstadoSesion.setState({ usuario: { id: 'luis', correo: 'luis@x.invalid' } }));
    await act(async () => responder('cerrada'));

    expect(useEstadoSesion.getState().fase).toBe('lista');
    expect(mockAcceso.salir).not.toHaveBeenCalled();
  });
});

describe('cerrar sesión', () => {
  it('quita el contenido al instante y no deja entrar hasta terminar', async () => {
    let terminar: () => void = () => undefined;
    mockAcceso.salir.mockReturnValue(
      new Promise<void>((resolver) => {
        terminar = resolver;
      }),
    );
    useEstadoSesion.setState({ fase: 'bloqueada', usuario: USUARIO });
    renderizar(<Arranque />);

    fireEvent.press(screen.getByRole('button', { name: 'Cerrar sesión' }));
    fireEvent.press(screen.getByRole('button', { name: 'Sí, cerrar sesión' }));

    expect(useEstadoSesion.getState().fase).toBe('sinSesion');
    // Quien sale ya tiene cuenta: no se le ofrece crear otra.
    expect(screen.getByRole('header', { name: autenticacion.entrarTitulo })).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText(autenticacion.correo), CREDENCIALES.correo);
    fireEvent.changeText(screen.getByLabelText(autenticacion.contrasena), CREDENCIALES.contrasena);
    const entrar = () =>
      fireEvent.press(screen.getByRole('button', { name: autenticacion.iniciarSesion }));
    entrar();
    expect(mockAcceso.entrarConCuenta).not.toHaveBeenCalled();

    await act(async () => terminar());
    mockAcceso.entrarConCuenta.mockReturnValue(new Promise(() => undefined));
    entrar();
    expect(mockAcceso.entrarConCuenta).toHaveBeenCalled();
  });
});

describe('cambiar la contraseña desde el Perfil', () => {
  async function cambiar(): Promise<void> {
    mockAcceso.reanudarSesion.mockResolvedValue({
      tipo: 'listo',
      usuario: USUARIO,
      dispositivoId: 'dispositivo-1',
    });
    mockAcceso.confirmarCuenta.mockReset().mockResolvedValue('alDia');
    renderizar(<Arranque />);
    await abrirPerfil();
    await tocar(perfil.cuenta.titulo);
    await tocar(perfil.cuenta.contrasena);
    fireEvent.changeText(screen.getByLabelText('Contraseña actual'), CREDENCIALES.contrasena);
    fireEvent.changeText(screen.getByLabelText('Contraseña nueva'), 'puente cometa naranja');
    fireEvent.press(screen.getByRole('button', { name: 'Cambiar contraseña' }));
    await screen.findByRole('button', { name: 'Listo' });
  }

  it('la cambia la cuenta que está dentro, y no queda nada por hacer', async () => {
    mockCambiar.mockResolvedValue('hecho');
    await cambiar();

    expect(mockCambiar).toHaveBeenCalledWith(expect.anything(), USUARIO, {
      actual: CREDENCIALES.contrasena,
      nueva: 'puente cometa naranja',
    });
    expect(mockAcceso.confirmarCuenta).not.toHaveBeenCalled();
  });

  it.each(['faltaSubir', 'noSeSabe'])('si se queda en «%s», se termina solo', async (como) => {
    mockCambiar.mockResolvedValue(como);
    await cambiar();

    await waitFor(() =>
      expect(mockAcceso.confirmarCuenta).toHaveBeenCalledWith(expect.anything(), USUARIO),
    );
  });
});

describe('cambiar el correo desde el Perfil', () => {
  const YA_CON_EL = { ...USUARIO, correo: 'otra@ejemplo.invalid' };
  const pulsar = async (name: string | RegExp) =>
    fireEvent.press(await screen.findByRole('button', { name }));

  beforeEach(() => {
    mockAcceso.confirmarCuenta.mockReset().mockResolvedValue('alDia');
    mockCorreo.terminar.mockReset().mockImplementation(async (usuario) => usuario);
    mockCorreo.pedir.mockReset().mockResolvedValue({ tipo: 'porConfirmar' });
    mockCorreo.otro.mockReset().mockResolvedValue({ tipo: 'porConfirmar' });
    mockCorreo.confirmar.mockReset();
    mockAcceso.reanudarSesion.mockResolvedValue({
      tipo: 'listo',
      usuario: USUARIO,
      dispositivoId: 'dispositivo-1',
    });
  });

  afterEach(() => mockCorreo.terminar.mockImplementation(async (usuario) => usuario));

  async function hastaElCodigo(): Promise<void> {
    renderizar(<Arranque />);
    await abrirPerfil();
    await tocar(perfil.cuenta.titulo);
    await tocar(perfil.cuenta.correo);
    fireEvent.changeText(await screen.findByLabelText('Correo nuevo'), YA_CON_EL.correo);
    fireEvent.changeText(screen.getByLabelText('Contraseña actual'), CREDENCIALES.contrasena);
    await pulsar('Enviar código');
    fireEvent.changeText(await screen.findByLabelText('Código del correo'), '123456');
  }

  it('la sesión pasa a tener el nuevo, y lo que falta se termina solo', async () => {
    mockCorreo.confirmar.mockResolvedValue({ tipo: 'hecho', usuario: YA_CON_EL });
    await hastaElCodigo();
    expect(mockCorreo.pedir).toHaveBeenCalledWith(expect.anything(), USUARIO, {
      correo: YA_CON_EL.correo,
      contrasena: CREDENCIALES.contrasena,
    });
    expect(mockAcceso.confirmarCuenta).not.toHaveBeenCalled();
    await pulsar('Enviar otro código');
    expect(mockCorreo.otro).toHaveBeenCalledWith(USUARIO);
    fireEvent.changeText(await screen.findByLabelText('Código del correo'), '123456');
    await pulsar('Confirmar');

    expect(await screen.findByText(/^Tu correo ya es otra@ejemplo.invalid/)).toBeTruthy();
    expect(mockCorreo.confirmar).toHaveBeenCalledWith(USUARIO, { en: 'nuevo', codigo: '123456' });
    expect(useEstadoSesion.getState()).toMatchObject({ fase: 'lista', usuario: YA_CON_EL });
    await waitFor(() =>
      expect(mockAcceso.confirmarCuenta).toHaveBeenCalledWith(expect.anything(), YA_CON_EL),
    );
    // Quien lo mira en su cuenta ve ya el nuevo.
    await pulsar('Listo');
    expect((await screen.findAllByText(YA_CON_EL.correo)).length).toBeGreaterThan(0);
  });

  it('si no se pudo terminar, se vuelve a intentar y entonces cambia', async () => {
    mockCorreo.confirmar.mockResolvedValue({ tipo: 'faltaTerminar' });
    mockCorreo.terminar.mockImplementation(async () => YA_CON_EL);
    await hastaElCodigo();
    await pulsar('Confirmar');

    expect(await screen.findByText(/^El correo ya es el nuevo/)).toBeTruthy();
    await waitFor(() => expect(useEstadoSesion.getState().usuario).toEqual(YA_CON_EL));
    // Nunca con el de antes: volvería a apuntarlo.
    expect(mockAcceso.confirmarCuenta.mock.calls.map((datos) => datos[1])).toEqual([YA_CON_EL]);
  });
});

describe('alta de cuenta', () => {
  it('al terminar entra, sin nada más que anotar', async () => {
    mockAcceso.crearCuenta.mockResolvedValue({
      tipo: 'listo',
      usuario: USUARIO,
      dispositivoId: 'dispositivo-1',
    });
    useEstadoSesion.setState({ fase: 'sinSesion' });
    renderizar(<Arranque />);

    rellenarYEnviar();

    await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('lista'));
    expect(mockAcceso.crearCuenta).toHaveBeenCalledWith(expect.anything(), CREDENCIALES);
    // Una cuenta recién creada ya está al día con el servidor.
    expect(mockAcceso.confirmarCuenta).not.toHaveBeenCalled();
  });

  it.each([
    [
      'autenticacion' as const,
      'errores.cuenta.correoYaRegistrado',
      es.errores.cuenta.correoYaRegistrado,
    ],
    // Sin red la cuenta no se ha creado, y no se creará sola más tarde.
    ['conectividad' as const, 'errores.sinConexion', es.errores.cuenta.sinConexion],
  ])('de %s muestra su mensaje, nunca el del proveedor', async (categoria, clave, texto) => {
    mockAcceso.crearCuenta.mockRejectedValue(
      new ErrorApp({ codigo: 'X', categoria, claveMensaje: clave, puedeReintentarse: false }),
    );
    useEstadoSesion.setState({ fase: 'sinSesion' });
    renderizar(<Arranque />);

    rellenarYEnviar();

    expect(await screen.findByText(texto)).toBeTruthy();
  });

  it('un fallo desconocido no filtra su mensaje técnico', async () => {
    mockAcceso.crearCuenta.mockRejectedValue(new Error('connect ECONNREFUSED 10.0.0.4:5432'));
    useEstadoSesion.setState({ fase: 'sinSesion' });
    renderizar(<Arranque />);

    rellenarYEnviar();

    await waitFor(() =>
      expect(screen.getByText('Algo no ha salido bien. Inténtalo de nuevo.')).toBeTruthy(),
    );
    expect(screen.queryByText(/ECONNREFUSED/)).toBeNull();
  });
});

describe('confirmar el correo', () => {
  const { confirmarCorreo, cambiarCorreo } = autenticacion;
  const paso = {
    tipo: 'confirmarCorreo',
    correo: CREDENCIALES.correo,
    enviado: true,
    conCodigo: jest.fn(),
    pedirOtro: jest.fn(),
    yaConfirmado: jest.fn(),
    dejarlo: jest.fn(),
  };
  const DENTRO = { tipo: 'listo', usuario: USUARIO, dispositivoId: 'dispositivo-1' };
  const pulsar = async (name: string) =>
    act(async () => fireEvent.press(screen.getByRole('button', { name })));
  const escribirElCodigo = () =>
    fireEvent.changeText(screen.getByLabelText('Código del correo'), '123456');

  beforeEach(() => {
    paso.conCodigo.mockReset().mockResolvedValue(DENTRO);
    paso.pedirOtro.mockReset().mockResolvedValue(undefined);
    paso.yaConfirmado.mockReset().mockResolvedValue(DENTRO);
    paso.dejarlo.mockReset().mockResolvedValue(undefined);
    mockAcceso.crearCuenta.mockResolvedValue(paso);
    mockAcceso.entrarConCuenta.mockReset();
    useEstadoSesion.setState({ fase: 'sinSesion' });
  });

  async function crearla(): Promise<void> {
    renderizar(<Arranque />);
    rellenarYEnviar();
    await screen.findByRole('header', { name: confirmarCorreo.titulo });
  }

  it('al crear la cuenta pide el código, y con él se entra', async () => {
    await crearla();
    expect(useEstadoSesion.getState().fase).toBe('confirmandoCorreo');
    expect(screen.getByText(new RegExp(CREDENCIALES.correo))).toBeTruthy();

    escribirElCodigo();
    await pulsar('Confirmar');

    expect(paso.conCodigo).toHaveBeenCalledWith('123456');
    expect(useEstadoSesion.getState()).toMatchObject({ fase: 'lista', usuario: USUARIO });
  });

  it('si no vale se dice ahí mismo, y se puede pedir otro', async () => {
    paso.conCodigo.mockRejectedValueOnce(
      new ErrorApp({
        codigo: 'CODIGO_NO_VALIDO',
        categoria: 'autenticacion',
        claveMensaje: 'errores.cuenta.codigoNoValido',
        puedeReintentarse: false,
      }),
    );
    await crearla();
    escribirElCodigo();
    await pulsar('Confirmar');
    expect(screen.getByText(es.errores.cuenta.codigoNoValido)).toBeTruthy();
    expect(useEstadoSesion.getState().fase).toBe('confirmandoCorreo');

    await pulsar('Enviar otro código');

    expect(paso.pedirOtro).toHaveBeenCalledTimes(1);
  });

  it('quien lo confirmó con un enlace lo dice y entra', async () => {
    await crearla();

    await pulsar(confirmarCorreo.yaConfirmado);

    expect(useEstadoSesion.getState().fase).toBe('lista');
  });

  it('al entrar con una que se quedó sin confirmar se llega a lo mismo', async () => {
    mockAcceso.entrarConCuenta.mockResolvedValue(paso);
    renderizar(<Arranque />);
    await pulsar(autenticacion.yaTengoCuenta);
    fireEvent.changeText(screen.getByLabelText(autenticacion.correo), CREDENCIALES.correo);
    fireEvent.changeText(screen.getByLabelText(autenticacion.contrasena), CREDENCIALES.contrasena);

    await pulsar(autenticacion.iniciarSesion);

    expect(screen.getByRole('header', { name: confirmarCorreo.titulo })).toBeTruthy();
  });

  it('volver lleva a entrar: la cuenta ya está creada', async () => {
    await crearla();

    await pulsar('Volver');

    expect(screen.getByRole('header', { name: autenticacion.entrarTitulo })).toBeTruthy();
    expect(screen.getByLabelText(autenticacion.correo).props.value).toBe(CREDENCIALES.correo);
  });

  it('si el correo estaba mal se vuelve a crear, con lo escrito para corregirlo', async () => {
    await crearla();

    await pulsar(cambiarCorreo.otraVez);

    expect(screen.getByRole('header', { name: autenticacion.crearTitulo })).toBeTruthy();
    expect(screen.getByLabelText(autenticacion.correo).props.value).toBe(CREDENCIALES.correo);
  });
});

describe('confirmar el correo: lo que queda abierto', () => {
  const { confirmarCorreo, cambiarCorreo } = autenticacion;
  const SIN_PONER = new ErrorApp({
    codigo: 'CONTRASENA_SIN_PONER',
    categoria: 'autenticacion',
    claveMensaje: 'autenticacion.confirmarCorreo.faltaContrasena',
    puedeReintentarse: false,
  });
  const dejarlo = jest.fn();
  const pulsar = async (name: string) =>
    act(async () => fireEvent.press(screen.getByRole('button', { name })));

  async function sinPoderPonerla() {
    dejarlo.mockReset().mockResolvedValue(undefined);
    mockAcceso.crearCuenta.mockResolvedValue({
      tipo: 'confirmarCorreo',
      correo: CREDENCIALES.correo,
      enviado: true,
      conCodigo: jest.fn().mockRejectedValue(SIN_PONER),
      pedirOtro: jest.fn(),
      yaConfirmado: jest.fn().mockRejectedValue(SIN_PONER),
      dejarlo,
    });
    useEstadoSesion.setState({ fase: 'sinSesion' });
    const montado = renderizar(<Arranque />);
    rellenarYEnviar();
    await screen.findByRole('header', { name: confirmarCorreo.titulo });
    await pulsar(confirmarCorreo.yaConfirmado);
    expect(dejarlo).not.toHaveBeenCalled();
    return montado;
  }

  it('lleva a elegir otra contraseña con el correo puesto, y al terminar a entrar', async () => {
    await sinPoderPonerla();

    await pulsar(autenticacion.olvideContrasena);

    expect(useEstadoSesion.getState().fase).toBe('contrasenaOlvidada');
    expect(screen.getByLabelText(autenticacion.correo).props.value).toBe(CREDENCIALES.correo);
    expect(dejarlo).toHaveBeenCalledTimes(1);

    // La cuenta ya está creada: ofrecerle crearla otra vez sería volver a empezar.
    await pulsar('Volver');
    expect(screen.getByRole('header', { name: autenticacion.entrarTitulo })).toBeTruthy();
  });

  it.each(['Volver', cambiarCorreo.otraVez])('«%s» cierra lo que abrió el código', async (como) => {
    await sinPoderPonerla();
    await pulsar(como);
    expect(dejarlo).toHaveBeenCalledTimes(1);
  });

  it('y que se quite todo, también', async () => {
    const { unmount } = await sinPoderPonerla();
    unmount();
    expect(dejarlo).toHaveBeenCalledTimes(1);
  });
});

it('sin nada que abrir con la contraseña anterior se vuelve a entrar, y no se calla', async () => {
  useEstadoSesion.setState({ fase: 'restaurando' });
  renderizar(<Arranque />);
  fireEvent.changeText(screen.getByLabelText('Contraseña anterior'), 'la de antes');
  await act(async () =>
    fireEvent.press(screen.getByRole('button', { name: 'Abrir mi contenido' })),
  );
  expect(useEstadoSesion.getState().fase).toBe('sinSesion');
});

describe('lo que termina cuando ya no está quien lo empezó', () => {
  // Al fallar la raíz se quita todo y se monta otro `Arranque`. El de antes ya no puede decir
  // en qué fase se está: el paso que la acompaña se ha ido con él.
  const DENTRO = { tipo: 'listo', usuario: USUARIO, dispositivoId: 'dispositivo-1' };

  function aMedias(): [Promise<unknown>, (valor: unknown) => void, (causa: Error) => void] {
    let contestar = (_: unknown): void => undefined;
    let fallar = (_: Error): void => undefined;
    const espera = new Promise((resolver, rechazar) => {
      contestar = resolver;
      fallar = rechazar;
    });
    return [espera, contestar, fallar];
  }

  it.each([
    ['falta el código', { tipo: 'confirmarCorreo', correo: CREDENCIALES.correo }],
    ['se entra', DENTRO],
    ['no hay nadie', { tipo: 'sinSesion' }],
    ['falla', new Error('no contesta')],
  ])('crear la cuenta, y %s', async (_que, final) => {
    const [espera, contestar, fallar] = aMedias();
    mockAcceso.crearCuenta.mockReturnValue(espera);
    useEstadoSesion.setState({ fase: 'sinSesion' });
    const { unmount } = renderizar(<Arranque />);
    rellenarYEnviar();
    unmount();
    useEstadoSesion.setState({ fase: 'onboarding' });

    await act(async () => (final instanceof Error ? fallar(final) : contestar(final)));

    expect(useEstadoSesion.getState()).toMatchObject({ fase: 'onboarding', usuario: null });
  });

  it.each([
    ['entrar', { tipo: 'reabierta' }],
    ['volver a preguntar', { tipo: 'volverAEntrar', correo: USUARIO.correo }],
  ])('desbloquear, y toca %s', async (_que, paso) => {
    const [espera, contestar] = aMedias();
    mockAcceso.reabrirSesion.mockReturnValue(espera);
    useEstadoSesion.setState({ fase: 'bloqueada', usuario: USUARIO });
    const { unmount } = renderizar(<Arranque />);
    await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Abrir' })));
    expect(mockAcceso.reabrirSesion).toHaveBeenCalled();
    unmount();

    await act(async () => contestar(paso));

    expect(useEstadoSesion.getState()).toMatchObject({ fase: 'bloqueada', usuario: USUARIO });
  });

  it('y si aún se estaba identificando, no se abren las claves', async () => {
    const [espera, contestar] = aMedias();
    mockAcceso.reabrirSesion.mockClear();
    jest.mocked(AutenticacionLocal.authenticateAsync).mockReturnValueOnce(espera as never);
    useEstadoSesion.setState({ fase: 'bloqueada', usuario: USUARIO });
    const { unmount } = renderizar(<Arranque />);
    await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Abrir' })));
    unmount();

    await act(async () => contestar({ success: true }));

    expect(mockAcceso.reabrirSesion).not.toHaveBeenCalled();
  });

  it.each([
    ['no hay nadie', { tipo: 'sinSesion' }],
    ['falla', new Error('no se lee')],
  ])('mirar quién hay al abrir, y %s', async (_que, final) => {
    const [espera, contestar, fallar] = aMedias();
    mockAcceso.reanudarSesion.mockReturnValue(espera);
    const { unmount } = renderizar(<Arranque />);
    unmount();
    useEstadoSesion.setState({ fase: 'bloqueada', usuario: USUARIO });

    await act(async () => (final instanceof Error ? fallar(final) : contestar(final)));

    expect(useEstadoSesion.getState()).toMatchObject({ fase: 'bloqueada', usuario: USUARIO });
  });
});

describe('desbloqueo', () => {
  it('abre la sesión cuando el usuario se identifica', async () => {
    useEstadoSesion.setState({ fase: 'bloqueada', usuario: USUARIO });
    renderizar(<Arranque />);

    fireEvent.press(screen.getByRole('button', { name: /^Abrir/ }));

    await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('lista'));
    expect(AutenticacionLocal.authenticateAsync).toHaveBeenCalled();
    // Puede llevar horas cerrada: el acceso ha podido retirarse mientras tanto.
    await waitFor(() =>
      expect(mockAcceso.confirmarCuenta).toHaveBeenCalledWith(expect.anything(), USUARIO),
    );
  });

  it('si el usuario no se identifica, la sesión sigue bloqueada', async () => {
    jest
      .mocked(AutenticacionLocal.authenticateAsync)
      .mockResolvedValueOnce({ success: false, error: 'user_cancel' });
    useEstadoSesion.setState({ fase: 'bloqueada', usuario: USUARIO });
    renderizar(<Arranque />);

    fireEvent.press(screen.getByRole('button', { name: /^Abrir/ }));

    await waitFor(() =>
      expect(screen.getByText(/No hemos podido confirmar que eres tú/)).toBeTruthy(),
    );
    expect(useEstadoSesion.getState().fase).toBe('bloqueada');
    expect(mockAcceso.reabrirSesion).not.toHaveBeenCalled();
  });

  it('sin usuario en el estado no se abre sesión aunque la biometría acepte', async () => {
    // Estado inconsistente: se identifica a alguien, pero no sabemos a quién.
    // Abrir sesión aquí mostraría contenido sin saber de quién es.
    useEstadoSesion.setState({ fase: 'bloqueada', usuario: null });
    renderizar(<Arranque />);

    fireEvent.press(screen.getByRole('button', { name: /^Abrir/ }));

    await waitFor(() => expect(AutenticacionLocal.authenticateAsync).toHaveBeenCalled());
    expect(useEstadoSesion.getState().fase).toBe('bloqueada');
    expect(mockAcceso.reabrirSesion).not.toHaveBeenCalled();
  });
});

describe('contenido cerrado con la contraseña anterior', () => {
  const conAnterior = jest.fn();
  const empezarDeNuevo = jest.fn();
  const LISTO = { tipo: 'listo', usuario: USUARIO, dispositivoId: 'dispositivo-1' };

  async function llegar(): Promise<void> {
    mockAcceso.entrarConCuenta.mockResolvedValue({
      tipo: 'contrasenaAnterior',
      conAnterior,
      empezarDeNuevo,
    });
    useEstadoSesion.setState({ fase: 'sinSesion' });
    renderizar(<Arranque />);
    fireEvent.press(screen.getByRole('button', { name: 'Ya tengo cuenta' }));
    fireEvent.changeText(screen.getByLabelText('Correo electrónico'), CREDENCIALES.correo);
    fireEvent.changeText(screen.getByLabelText('Contraseña'), CREDENCIALES.contrasena);
    fireEvent.press(screen.getByRole('button', { name: 'Iniciar sesión' }));
    fireEvent.changeText(await screen.findByLabelText('Contraseña anterior'), 'la de antes');
  }

  const pulsar = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

  it('se abre con ella', async () => {
    conAnterior.mockResolvedValue(LISTO);
    await llegar();
    pulsar('Abrir mi contenido');

    await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('lista'));
    expect(conAnterior).toHaveBeenCalledWith('la de antes');
    expect(empezarDeNuevo).not.toHaveBeenCalled();
  });

  it('si no es esa, se dice ahí mismo', async () => {
    // Guardarlo para la pantalla de acceso, que no está a la vista, dejaría a
    // quien se equivoca pulsando sin que pase nada.
    conAnterior.mockRejectedValue(
      new ErrorApp({
        codigo: 'CONTRASENA_ANTERIOR_NO_ABRE',
        categoria: 'autenticacion',
        claveMensaje: 'errores.cuenta.contrasenaAnteriorNoAbre',
        puedeReintentarse: false,
      }),
    );
    await llegar();
    pulsar('Abrir mi contenido');

    expect(await screen.findByText(/Con esa contraseña no se abre/)).toBeTruthy();
    expect(useEstadoSesion.getState().fase).toBe('restaurando');
  });

  it('o se empieza de nuevo', async () => {
    empezarDeNuevo.mockResolvedValue(LISTO);
    await llegar();
    pulsar('Empezar de nuevo');
    pulsar('Sí, empezar de nuevo');

    await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('lista'));
    expect(empezarDeNuevo).toHaveBeenCalledTimes(1);
    expect(conAnterior).not.toHaveBeenCalled();
  });

  it('o se deja para otro momento', async () => {
    await llegar();
    pulsar('Volver');

    expect(screen.getByRole('header', { name: autenticacion.entrarTitulo })).toBeTruthy();
    expect(screen.getByLabelText('Correo electrónico').props.value).toBe(CREDENCIALES.correo);
  });
});

describe('con Google o con Apple', () => {
  const { puertas } = autenticacion;
  const LISTO = { tipo: 'listo', usuario: USUARIO, dispositivoId: 'dispositivo-1' };
  const boton = (name: string) => screen.getByRole('button', { name });
  const fase = () => useEstadoSesion.getState().fase;
  const queLaPide = (tipo: string, conContrasena = jest.fn(async () => LISTO)) => ({
    tipo,
    puerta: 'google',
    correo: 'otra@ejemplo.invalid',
    conContrasena,
  });
  const noAbre = () =>
    new ErrorApp({
      codigo: 'CONTRASENA_NO_ABRE',
      categoria: 'autenticacion',
      claveMensaje: 'errores.cuenta.contrasenaNoAbre',
      puedeReintentarse: false,
    });

  async function abrirElAcceso(): Promise<void> {
    mockPuerta.abiertas.mockResolvedValue(['google']);
    useEstadoSesion.setState({ fase: 'sinSesion' });
    renderizar(<Arranque />);
    await screen.findByRole('button', { name: puertas.conGoogle });
  }

  it('si el servidor no dice que las hay, se entra con el correo y ya está', async () => {
    mockPuerta.abiertas.mockRejectedValue(new Error('sin red'));
    useEstadoSesion.setState({ fase: 'sinSesion' });
    renderizar(<Arranque />);
    await waitFor(() => expect(mockPuerta.abiertas).toHaveBeenCalled());
    await act(async () => undefined);

    expect(screen.queryByText(puertas.o)).toBeNull();
    expect(screen.queryByRole('button', { name: puertas.conGoogle })).toBeNull();
    expect(boton(autenticacion.crearCuenta)).toBeTruthy();
  });

  it('si se abrió sin conexión, los botones salen cuando vuelve', async () => {
    mockPuerta.abiertas.mockRejectedValueOnce(new Error('sin red')).mockResolvedValue(['google']);
    useEstadoSesion.setState({ fase: 'sinSesion' });
    jest.useFakeTimers();
    try {
      renderizar(<Arranque />);
      await act(async () => jest.advanceTimersByTimeAsync(1_000));
      expect(screen.queryByRole('button', { name: puertas.conGoogle })).toBeNull();

      await act(async () => jest.advanceTimersByTimeAsync(15_000));
      expect(boton(puertas.conGoogle)).toBeTruthy();
      // Ya se sabe: no se vuelve a preguntar.
      await act(async () => jest.advanceTimersByTimeAsync(60_000));
      expect(mockPuerta.abiertas).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });

  it('en un teléfono que ya la tenía se entra sin escribir nada', async () => {
    mockPuerta.entrar.mockResolvedValue(LISTO);
    await abrirElAcceso();
    fireEvent.press(boton(puertas.conGoogle));

    await waitFor(() => expect(fase()).toBe('lista'));
    expect(mockPuerta.entrar.mock.calls).toEqual([['google']]);
    expect(useEstadoSesion.getState().usuario).toEqual(USUARIO);
  });

  it('con el bloqueo puesto hay que identificarse, y se sigue por donde se iba', async () => {
    const seguir = jest.fn().mockRejectedValueOnce(new Error('sin red')).mockResolvedValue(LISTO);
    mockPuerta.entrar.mockResolvedValue({ tipo: 'bloqueada', usuario: USUARIO, seguir });
    await abrirElAcceso();
    fireEvent.press(boton(puertas.conGoogle));
    await waitFor(() => expect(fase()).toBe('bloqueada'));
    jest
      .mocked(AutenticacionLocal.authenticateAsync)
      .mockResolvedValueOnce({ success: false, error: 'user_cancel' });

    const abrirla = async () =>
      act(async () => void fireEvent.press(screen.getByRole('button', { name: /^Abrir/ })));
    await abrirla();
    expect(seguir).not.toHaveBeenCalled();
    // Si luego no hay red, sigue ahí y se puede repetir.
    await abrirla();
    expect(fase()).toBe('bloqueada');
    await abrirla();

    await waitFor(() => expect(fase()).toBe('lista'));
    expect(seguir).toHaveBeenCalledTimes(2);
    expect(mockAcceso.reabrirSesion).not.toHaveBeenCalled();
  });

  it('si en vez de identificarse sale, no se queda a medias para el siguiente', async () => {
    const seguir = jest.fn();
    mockPuerta.entrar.mockResolvedValue({ tipo: 'bloqueada', usuario: USUARIO, seguir });
    await abrirElAcceso();
    fireEvent.press(boton(puertas.conGoogle));
    await waitFor(() => expect(fase()).toBe('bloqueada'));
    await act(async () => void fireEvent.press(boton(es.perfil.cerrarSesion)));
    await act(async () => void fireEvent.press(boton(es.seguridad.salirSi)));
    await waitFor(() => expect(fase()).toBe('sinSesion'));

    await act(async () => useEstadoSesion.setState({ fase: 'bloqueada', usuario: USUARIO }));
    await act(async () => void fireEvent.press(screen.getByRole('button', { name: /^Abrir/ })));

    expect(seguir).not.toHaveBeenCalled();
    expect(mockAcceso.reabrirSesion).toHaveBeenCalled();
  });

  it('mientras se está en el navegador no se puede hacer otra cosa', async () => {
    let volver: (paso: null) => void = () => undefined;
    mockPuerta.entrar.mockReturnValue(new Promise((resolver) => (volver = resolver)));
    await abrirElAcceso();
    fireEvent.press(boton(puertas.conGoogle));
    expect(boton(autenticacion.crearCuenta).props.accessibilityState.disabled).toBe(true);
    fireEvent.press(boton(puertas.conGoogle));
    expect(mockPuerta.entrar).toHaveBeenCalledTimes(1);

    // Lo deja: todo sigue como estaba, sin ningún mensaje.
    await act(async () => volver(null));
    expect(fase()).toBe('sinSesion');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(boton(puertas.conGoogle).props.accessibilityState.disabled).toBe(false);
  });

  it('si no sale se dice, y se puede repetir', async () => {
    mockPuerta.entrar.mockRejectedValue(
      new ErrorApp({
        codigo: 'GOOGLE_NO_ENTRA',
        categoria: 'autenticacion',
        claveMensaje: 'errores.cuenta.puertaNoAbre',
        puedeReintentarse: true,
      }),
    );
    await abrirElAcceso();
    fireEvent.press(boton(puertas.conGoogle));

    expect(await screen.findByText(es.errores.cuenta.puertaNoAbre)).toBeTruthy();
    expect(boton(puertas.conGoogle).props.accessibilityState.disabled).toBe(false);
  });

  it('la primera vez se elige la contraseña, viendo con qué correo', async () => {
    const paso = queLaPide('elegirContrasena');
    mockPuerta.entrar.mockResolvedValue(paso);
    await abrirElAcceso();
    fireEvent.press(boton(puertas.conGoogle));

    expect(await screen.findByText(/otra@ejemplo\.invalid/)).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('Contraseña'), CREDENCIALES.contrasena);
    fireEvent.press(screen.getByRole('checkbox', { name: autenticacion.yaLaGuarde }));
    fireEvent.press(boton(autenticacion.crearCuenta));

    await waitFor(() => expect(fase()).toBe('lista'));
    expect(paso.conContrasena).toHaveBeenCalledWith(CREDENCIALES.contrasena);
  });

  it('quien ya tenía otra cuenta sale de esta y entra con su correo', async () => {
    mockPuerta.entrar.mockResolvedValue(queLaPide('elegirContrasena'));
    await abrirElAcceso();
    fireEvent.press(boton(puertas.conGoogle));
    fireEvent.press(await screen.findByRole('button', { name: puertas.elegir.otraCuenta }));

    expect(await screen.findByRole('header', { name: autenticacion.entrarTitulo })).toBeTruthy();
    expect(mockAcceso.salir).toHaveBeenCalledTimes(1);
  });

  it('en un teléfono nuevo se escribe, y si está mal se dice ahí mismo', async () => {
    const conContrasena = jest.fn(async () => LISTO).mockRejectedValueOnce(noAbre());
    mockPuerta.entrar.mockResolvedValue(queLaPide('escribirContrasena', conContrasena));
    await abrirElAcceso();
    fireEvent.press(boton(puertas.conGoogle));

    await waitFor(() => expect(fase()).toBe('escribiendoContrasena'));
    fireEvent.changeText(screen.getByLabelText('Contraseña'), 'la que no es');
    fireEvent.press(boton(es.seguridad.restaurar));
    expect(await screen.findByText(es.errores.cuenta.contrasenaNoAbre)).toBeTruthy();
    expect(fase()).toBe('escribiendoContrasena');

    fireEvent.press(boton(es.seguridad.restaurar));
    await waitFor(() => expect(fase()).toBe('lista'));
  });

  it('quien no la recuerda va a recuperarla, con el correo ya puesto', async () => {
    mockPuerta.entrar.mockResolvedValue(queLaPide('escribirContrasena'));
    await abrirElAcceso();
    fireEvent.press(boton(puertas.conGoogle));
    fireEvent.press(await screen.findByRole('button', { name: autenticacion.olvideContrasena }));

    expect(fase()).toBe('contrasenaOlvidada');
    expect(screen.getByLabelText('Correo electrónico').props.value).toBe('otra@ejemplo.invalid');
  });

  describe('al abrir la aplicación', () => {
    it.each([
      ['no había sesión', { tipo: 'sinSesion' }],
      ['había una sin su clave', { tipo: 'volverAEntrar', correo: USUARIO.correo }],
    ])('si %s y Google estaba a medias, se sigue por ahí', async (_, paso) => {
      mockAcceso.reanudarSesion.mockResolvedValue(paso);
      mockPuerta.retomar.mockResolvedValue(queLaPide('elegirContrasena'));
      renderizar(<Arranque />);

      expect(await screen.findByText(puertas.elegir.titulo)).toBeTruthy();
    });

    it('con la cuenta abierta no se mira: una dirección no la cambia por otra', async () => {
      mockAcceso.reanudarSesion.mockResolvedValue(LISTO);
      renderizar(<Arranque />);

      await waitFor(() => expect(fase()).toBe('lista'));
      expect(mockPuerta.retomar).not.toHaveBeenCalled();
    });

    it('si no se pudo terminar, se dice en la pantalla de entrar', async () => {
      mockPuerta.retomar.mockRejectedValue(noAbre());
      renderizar(<Arranque />);

      expect(await screen.findByText(es.errores.cuenta.contrasenaNoAbre)).toBeTruthy();
      expect(screen.getByRole('header', { name: autenticacion.entrarTitulo })).toBeTruthy();
    });

    it('a quien entró por ahí no se le pide solo una contraseña', async () => {
      mockAcceso.reanudarSesion.mockResolvedValue({
        tipo: 'volverAEntrar',
        correo: USUARIO.correo,
        porPuerta: true,
      });
      renderizar(<Arranque />);

      expect(await screen.findByText(autenticacion.volverAEntrarPorPuerta)).toBeTruthy();
    });
  });
});

describe('contraseña olvidada', () => {
  const RECUPERADA = { ...CREDENCIALES, codigo: '123456' };

  async function cambiarla(): Promise<void> {
    useEstadoSesion.setState({ fase: 'sinSesion' });
    renderizar(<Arranque />);
    fireEvent.press(screen.getByRole('button', { name: 'Ya tengo cuenta' }));
    fireEvent.changeText(screen.getByLabelText('Correo electrónico'), RECUPERADA.correo);
    fireEvent.press(screen.getByRole('button', { name: 'Olvidé mi contraseña' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Ya tengo un código' }));
    fireEvent.changeText(screen.getByLabelText('Código del correo'), RECUPERADA.codigo);
    fireEvent.changeText(screen.getByLabelText('Contraseña nueva'), RECUPERADA.contrasena);
    fireEvent.press(screen.getByRole('button', { name: 'Cambiar contraseña' }));
  }

  it('en un teléfono nuevo, después de cambiarla pide la anterior', async () => {
    mockTerminar.mockResolvedValue({
      tipo: 'contrasenaAnterior',
      conAnterior: jest.fn(),
      empezarDeNuevo: jest.fn(),
    });
    await cambiarla();

    expect(await screen.findByLabelText('Contraseña anterior')).toBeTruthy();
    expect(mockTerminar).toHaveBeenCalledWith(RECUPERADA);
  });

  it('al volver no queda el error que le trajo hasta aquí', async () => {
    mockAcceso.entrarConCuenta.mockRejectedValue(
      new ErrorApp({
        codigo: 'CREDENCIALES_INVALIDAS',
        categoria: 'autenticacion',
        claveMensaje: 'errores.cuenta.credencialesInvalidas',
        puedeReintentarse: false,
      }),
    );
    useEstadoSesion.setState({ fase: 'sinSesion' });
    renderizar(<Arranque />);
    fireEvent.press(screen.getByRole('button', { name: 'Ya tengo cuenta' }));
    fireEvent.changeText(screen.getByLabelText('Correo electrónico'), CREDENCIALES.correo);
    fireEvent.changeText(screen.getByLabelText('Contraseña'), 'no-es-esta');
    fireEvent.press(screen.getByRole('button', { name: 'Iniciar sesión' }));
    await screen.findByText(/no coinciden/);

    fireEvent.press(screen.getByRole('button', { name: 'Olvidé mi contraseña' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Volver' }));

    expect(screen.getByRole('header', { name: autenticacion.entrarTitulo })).toBeTruthy();
    expect(screen.queryByText(/no coinciden/)).toBeNull();
  });

  it('si no se pudo entrar después, dice que está cambiada y deja entrar', async () => {
    mockTerminar.mockResolvedValue({ tipo: 'contrasenaCambiada' });
    await cambiarla();

    expect(await screen.findByText(/Tu contraseña ya está cambiada/)).toBeTruthy();
    expect(screen.getByRole('header', { name: autenticacion.entrarTitulo })).toBeTruthy();
  });
});

describe('cambio entre alta e inicio de sesión', () => {
  it('alterna el modo del formulario', () => {
    useEstadoSesion.setState({ fase: 'sinSesion' });
    renderizar(<Arranque />);

    expect(screen.getByRole('header', { name: autenticacion.crearTitulo })).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: 'Ya tengo cuenta' }));

    expect(screen.getByRole('header', { name: autenticacion.entrarTitulo })).toBeTruthy();
  });
});
