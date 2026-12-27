// El arranque decide si se monta el flujo de acceso o el contenido. Lo que se
// prueba aquí es la traducción de cada paso del caso de uso a una fase, que es
// lo que separa a un usuario de su información privada.
//
// El caso de uso se sustituye por un doble: su lógica tiene sus propias
// pruebas, y aquí interesa el enrutado, no la red.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as AutenticacionLocal from 'expo-local-authentication';

import { ErrorApp } from '@shared/errores/erroresApp';
import { generarFraseRecuperacion } from '@shared/services/crypto/servicioCriptografia';
import { guardarAjustesBloqueo } from '@shared/services/seguridad/ajustesBloqueo';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { renderizar } from '@shared/testing/renderizar';

import { Arranque } from '../Arranque';

const mockAcceso = {
  crearCuenta: jest.fn(),
  entrarConCuenta: jest.fn(),
  reanudarSesion: jest.fn(),
  restaurarCuenta: jest.fn(),
  reabrirSesion: jest.fn(),
  bloquearSesion: jest.fn(),
  confirmarCuenta: jest.fn(),
  salir: jest.fn(),
};

jest.mock('@modules/autenticacion/use-cases/accesoACuenta', () => ({
  crearCuenta: (...args: never[]) => mockAcceso.crearCuenta(...args),
  entrarConCuenta: (...args: never[]) => mockAcceso.entrarConCuenta(...args),
  reanudarSesion: (...args: never[]) => mockAcceso.reanudarSesion(...args),
  restaurarCuenta: (...args: never[]) => mockAcceso.restaurarCuenta(...args),
  reabrirSesion: (...args: never[]) => mockAcceso.reabrirSesion(...args),
  bloquearSesion: () => mockAcceso.bloquearSesion(),
  confirmarCuenta: (...args: never[]) => mockAcceso.confirmarCuenta(...args),
  salir: (...args: never[]) => mockAcceso.salir(...args),
}));

const mockTerminar = jest.fn();
jest.mock('@modules/autenticacion/use-cases/recuperarContrasena', () => ({
  crearRecuperacionDeContrasena: () => ({ pedirCodigo: jest.fn(), terminar: mockTerminar }),
}));

const USUARIO = { id: 'abc', correo: 'ana@ejemplo.invalid' };
const CREDENCIALES = { correo: 'ana@ejemplo.invalid', contrasena: 'contrasena-larga' };

beforeEach(() => {
  useEstadoSesion.setState({
    fase: 'comprobando',
    usuario: null,
    // Sin esto se filtraba de una prueba a otra y el arranque montaba la
    // sincronización cuando no debía.
    dispositivoId: null,
    fraseRecuperacionPendiente: null,
  });
  mockAcceso.reanudarSesion.mockResolvedValue({ tipo: 'sinSesion' });
  mockAcceso.reabrirSesion.mockResolvedValue({ tipo: 'reabierta' });
});

function rellenarYEnviar(): void {
  fireEvent.changeText(screen.getByLabelText('Correo electrónico'), CREDENCIALES.correo);
  fireEvent.changeText(screen.getByLabelText('Contraseña'), CREDENCIALES.contrasena);
  fireEvent.press(screen.getByRole('button', { name: 'Crear cuenta' }));
}

describe('primer arranque', () => {
  it('lleva al onboarding cuando no hay sesión guardada', async () => {
    renderizar(<Arranque />);

    await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('onboarding'));
    expect(screen.getByText('Bienvenido a QFaith')).toBeTruthy();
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

  it('con sesión pero sin claves pide la frase', async () => {
    mockAcceso.reanudarSesion.mockResolvedValue({ tipo: 'restaurarConFrase', usuario: USUARIO });
    renderizar(<Arranque />);

    await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('restaurando'));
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

    expect(useEstadoSesion.getState().fase).toBe('sinSesion');
    rellenarYEnviar();
    expect(mockAcceso.crearCuenta).not.toHaveBeenCalled();

    await act(async () => terminar());
    mockAcceso.crearCuenta.mockReturnValue(new Promise(() => undefined));
    fireEvent.press(screen.getByRole('button', { name: 'Crear cuenta' }));
    expect(mockAcceso.crearCuenta).toHaveBeenCalled();
  });
});

describe('alta de cuenta', () => {
  it('muestra la frase de recuperación al terminar', async () => {
    mockAcceso.crearCuenta.mockResolvedValue({
      tipo: 'mostrarFrase',
      usuario: USUARIO,
      frase: 'una frase de veinticuatro palabras',
      dispositivoId: 'dispositivo-1',
    });
    useEstadoSesion.setState({ fase: 'sinSesion' });
    renderizar(<Arranque />);

    rellenarYEnviar();

    await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('mostrandoFrase'));
    expect(useEstadoSesion.getState().fraseRecuperacionPendiente).toBe(
      'una frase de veinticuatro palabras',
    );
  });

  it('avisa cuando falta confirmar el correo y vuelve al acceso', async () => {
    mockAcceso.crearCuenta.mockResolvedValue({ tipo: 'confirmarCorreo' });
    useEstadoSesion.setState({ fase: 'sinSesion' });
    renderizar(<Arranque />);

    rellenarYEnviar();

    await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('sinSesion'));
    expect(screen.getByText(/Confirma tu correo/)).toBeTruthy();
    // Al volver ya tiene cuenta. Ofrecerle crearla otra vez daría un error.
    expect(screen.getByRole('header', { name: 'Iniciar sesión' })).toBeTruthy();
  });

  it('muestra el mensaje del error, nunca el del proveedor', async () => {
    mockAcceso.crearCuenta.mockRejectedValue(
      new ErrorApp({
        codigo: 'CORREO_YA_REGISTRADO',
        categoria: 'autenticacion',
        claveMensaje: 'errores.cuenta.correoYaRegistrado',
        puedeReintentarse: false,
      }),
    );
    useEstadoSesion.setState({ fase: 'sinSesion' });
    renderizar(<Arranque />);

    rellenarYEnviar();

    await waitFor(() => expect(screen.getByText(/Ya existe una cuenta/)).toBeTruthy());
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

describe('desbloqueo', () => {
  it('abre la sesión cuando el usuario se identifica', async () => {
    useEstadoSesion.setState({ fase: 'bloqueada', usuario: USUARIO });
    renderizar(<Arranque />);

    fireEvent.press(screen.getByRole('button', { name: 'Desbloquear' }));

    await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('lista'));
    expect(AutenticacionLocal.authenticateAsync).toHaveBeenCalled();
  });

  it('si el usuario no se identifica, la sesión sigue bloqueada', async () => {
    jest
      .mocked(AutenticacionLocal.authenticateAsync)
      .mockResolvedValueOnce({ success: false, error: 'user_cancel' });
    useEstadoSesion.setState({ fase: 'bloqueada', usuario: USUARIO });
    renderizar(<Arranque />);

    fireEvent.press(screen.getByRole('button', { name: 'Desbloquear' }));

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

    fireEvent.press(screen.getByRole('button', { name: 'Desbloquear' }));

    await waitFor(() => expect(AutenticacionLocal.authenticateAsync).toHaveBeenCalled());
    expect(useEstadoSesion.getState().fase).toBe('bloqueada');
    expect(mockAcceso.reabrirSesion).not.toHaveBeenCalled();
  });
});

describe('restauración', () => {
  it('deja la sesión lista cuando la frase es correcta', async () => {
    mockAcceso.restaurarCuenta.mockResolvedValue({
      tipo: 'listo',
      usuario: USUARIO,
      dispositivoId: 'dispositivo-1',
    });
    useEstadoSesion.setState({ fase: 'restaurando', usuario: USUARIO });
    renderizar(<Arranque />);

    // La pantalla valida las 24 palabras antes de llamar al caso de uso.
    fireEvent.changeText(
      screen.getByLabelText('Frase de recuperación'),
      generarFraseRecuperacion(),
    );
    fireEvent.press(screen.getByRole('button', { name: 'Restaurar' }));

    await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('lista'));
  });
});

describe('restauración que no sale', () => {
  async function restaurar(): Promise<void> {
    useEstadoSesion.setState({ fase: 'restaurando', usuario: USUARIO });
    renderizar(<Arranque />);
    fireEvent.changeText(
      screen.getByLabelText('Frase de recuperación'),
      generarFraseRecuperacion(),
    );
    fireEvent.press(screen.getByRole('button', { name: 'Restaurar' }));
  }

  it('una frase que no corresponde se dice ahí mismo', async () => {
    // Se guardaba para la pantalla de acceso, que no estaba a la vista: quien
    // se equivocaba en una palabra pulsaba y no pasaba nada.
    mockAcceso.restaurarCuenta.mockRejectedValue(
      new ErrorApp({
        codigo: 'FRASE_INCORRECTA',
        categoria: 'cifrado',
        claveMensaje: 'errores.cifrado.recuperacionFallida',
        puedeReintentarse: false,
      }),
    );
    await restaurar();

    expect(await screen.findByText('La frase no corresponde a esta cuenta.')).toBeTruthy();
    expect(useEstadoSesion.getState().fase).toBe('restaurando');
  });

  it('si la sesión caducó entretanto, explica por qué vuelve al acceso', async () => {
    mockAcceso.restaurarCuenta.mockResolvedValue({ tipo: 'sinSesion' });
    await restaurar();

    expect(await screen.findByText(/Tu sesión ha caducado/)).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Iniciar sesión' })).toBeTruthy();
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

  it('en un teléfono nuevo, después de cambiarla pide la frase', async () => {
    mockTerminar.mockResolvedValue({ tipo: 'restaurarConFrase', usuario: USUARIO });
    await cambiarla();

    await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('restaurando'));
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

    expect(screen.getByRole('header', { name: 'Iniciar sesión' })).toBeTruthy();
    expect(screen.queryByText(/no coinciden/)).toBeNull();
  });

  it('si no se pudo entrar después, dice que está cambiada y deja entrar', async () => {
    mockTerminar.mockResolvedValue({ tipo: 'contrasenaCambiada' });
    await cambiarla();

    expect(await screen.findByText(/Tu contraseña ya está cambiada/)).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Iniciar sesión' })).toBeTruthy();
  });
});

describe('cambio entre alta e inicio de sesión', () => {
  it('alterna el modo del formulario', () => {
    useEstadoSesion.setState({ fase: 'sinSesion' });
    renderizar(<Arranque />);

    expect(screen.getByRole('header', { name: 'Crear cuenta' })).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: 'Ya tengo cuenta' }));

    expect(screen.getByRole('header', { name: 'Iniciar sesión' })).toBeTruthy();
  });
});
