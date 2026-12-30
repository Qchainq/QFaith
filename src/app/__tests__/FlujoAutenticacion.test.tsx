// El enrutado del arranque decide qué ve el usuario antes de que haya nada
// descifrado. Un fallo aquí puede mostrar contenido privado sin desbloquear
// o dejar a alguien atrapado sin salida, así que se prueba fase por fase.
import { act, fireEvent, screen } from '@testing-library/react-native';

import { ErrorApp } from '@shared/errores/erroresApp';
import es from '@shared/i18n/locales/es.json';
import { renderizar } from '@shared/testing/renderizar';
import { useEstadoSesion } from '@shared/state/estadoSesion';

import { FlujoAutenticacion, type AccionesAutenticacion } from '../FlujoAutenticacion';

const { onboarding, autenticacion, comun, seguridad } = es;

function accionesDePrueba(): AccionesAutenticacion {
  return {
    modo: 'registro',
    cargando: false,
    alEnviarCredenciales: jest.fn(),
    alCambiarModo: jest.fn(),
    alElegirModo: jest.fn(),
    correoEscrito: 'ana@ejemplo.invalid',
    alOlvidarContrasena: jest.fn(),
    crearRecuperacion: () => ({ pedirCodigo: jest.fn(), terminar: jest.fn() }),
    alRecuperarContrasena: jest.fn(),
    puertas: [],
    entrandoPor: null,
    alEntrarPorPuerta: jest.fn(),
    correoSinConfirmar: null,
    alConfirmarCorreo: jest.fn(async () => undefined),
    alDecirQueYaEstaConfirmado: jest.fn(async () => undefined),
    alPedirOtroCodigo: jest.fn(async () => undefined),
    alDejarDeConfirmar: jest.fn(),
    identificado: null,
    alDarContrasena: jest.fn(async () => undefined),
    alAbrirConAnterior: jest.fn(async () => undefined),
    alEmpezarDeNuevo: jest.fn(async () => undefined),
    alDejarDeRestaurar: jest.fn(),
    alCerrarSesion: jest.fn(async () => undefined),
    alDesbloquear: jest.fn(async () => true),
  };
}

function montar(acciones: AccionesAutenticacion = accionesDePrueba()) {
  renderizar(<FlujoAutenticacion acciones={acciones} />);
  return acciones;
}

beforeEach(() => {
  useEstadoSesion.setState({ fase: 'comprobando', usuario: null });
});

describe('cada fase muestra su pantalla', () => {
  it('mientras comprueba, informa de que está cargando', () => {
    montar();
    expect(screen.getByText('Cargando…')).toBeTruthy();
  });

  it('en onboarding empieza por la bienvenida', () => {
    useEstadoSesion.setState({ fase: 'onboarding' });
    montar();
    expect(screen.getByText(onboarding.bienvenidaTitulo)).toBeTruthy();
  });

  it('sin sesión muestra el formulario de acceso', () => {
    useEstadoSesion.setState({ fase: 'sinSesion' });
    montar();
    expect(screen.getAllByText('Crear cuenta').length).toBeGreaterThan(0);
  });

  it('mientras prepara la cuenta avisa sin dejar la pantalla muda', () => {
    useEstadoSesion.setState({ fase: 'preparandoCuenta' });
    montar();
    expect(screen.getByText('Preparando tu espacio privado…')).toBeTruthy();
  });

  it('bloqueada pide desbloquear y no muestra contenido', () => {
    useEstadoSesion.setState({ fase: 'bloqueada' });
    montar();
    expect(screen.getByText(seguridad.bloqueado)).toBeTruthy();
    expect(screen.getByRole('button', { name: seguridad.abrir })).toBeTruthy();
  });

  it('lista no pinta nada del flujo de autenticación', () => {
    useEstadoSesion.setState({ fase: 'lista' });
    montar();
    expect(screen.queryByText(seguridad.bloqueado)).toBeNull();
    expect(screen.queryByText(onboarding.bienvenidaTitulo)).toBeNull();
  });
});

describe('salidas sin callejones', () => {
  // Con la pantalla de rescate puede acabar de crear la cuenta un `Arranque` que ya no está.
  it.each(['confirmandoCorreo', 'eligiendoContrasena', 'escribiendoContrasena'] as const)(
    '«%s» sin lo que necesita lleva a entrar, y no a una pantalla vacía',
    (fase) => {
      useEstadoSesion.setState({ fase });
      montar();

      expect(useEstadoSesion.getState().fase).toBe('sinSesion');
      expect(screen.getByLabelText(autenticacion.correo)).toBeTruthy();
    },
  );

  it('de la bienvenida se va a crear la cuenta o a entrar, y al volver está el mismo paso', () => {
    useEstadoSesion.setState({ fase: 'onboarding' });
    const { alElegirModo } = montar();
    fireEvent.press(screen.getByRole('button', { name: onboarding.siguiente }));
    fireEvent.press(screen.getByRole('button', { name: autenticacion.yaTengoCuenta }));
    expect(jest.mocked(alElegirModo).mock.calls).toEqual([['inicioSesion']]);
    expect(useEstadoSesion.getState().fase).toBe('sinSesion');

    fireEvent.press(screen.getByRole('button', { name: comun.volver }));
    expect(useEstadoSesion.getState().fase).toBe('onboarding');
    expect(screen.getByText(onboarding.privacidadTitulo)).toBeTruthy();
  });

  it('quien estrena teléfono sabe que con entrar basta, y no tiene que repetir el correo', () => {
    useEstadoSesion.setState({ fase: 'sinSesion' });
    montar({ ...accionesDePrueba(), modo: 'inicioSesion' });

    expect(screen.getByText(autenticacion.estrenasTexto)).toBeTruthy();
    expect(screen.getByLabelText('Correo electrónico').props.value).toBe('ana@ejemplo.invalid');
  });

  it('desde el acceso se llega a «Olvidé mi contraseña» con el correo ya escrito', () => {
    useEstadoSesion.setState({ fase: 'sinSesion' });
    const acciones = montar({ ...accionesDePrueba(), modo: 'inicioSesion' });

    fireEvent.changeText(screen.getByLabelText('Correo electrónico'), ' ana@ejemplo.invalid ');
    fireEvent.press(screen.getByRole('button', { name: 'Olvidé mi contraseña' }));

    expect(acciones.alOlvidarContrasena).toHaveBeenCalledWith('ana@ejemplo.invalid');
  });

  it('y de ahí se puede volver', () => {
    useEstadoSesion.setState({ fase: 'contrasenaOlvidada' });
    montar();
    expect(screen.getByLabelText('Correo electrónico').props.value).toBe('ana@ejemplo.invalid');

    fireEvent.press(screen.getByRole('button', { name: 'Volver' }));

    expect(useEstadoSesion.getState().fase).toBe('sinSesion');
  });

  it('con el correo sin confirmar se escribe el código, se pide otro o se deja', async () => {
    useEstadoSesion.setState({ fase: 'confirmandoCorreo' });
    const correo = 'ana@ejemplo.invalid';
    const acciones = montar({
      ...accionesDePrueba(),
      correoSinConfirmar: { correo, enviado: true },
    });
    expect(screen.getByText(new RegExp(correo))).toBeTruthy();
    const pulsar = async (name: string) =>
      act(async () => fireEvent.press(screen.getByRole('button', { name })));

    fireEvent.changeText(screen.getByLabelText('Código del correo'), '123456');
    await pulsar('Confirmar');
    expect(acciones.alConfirmarCorreo).toHaveBeenCalledWith('123456');
    await pulsar('Enviar otro código');
    expect(acciones.alPedirOtroCodigo).toHaveBeenCalledTimes(1);
    await pulsar(autenticacion.confirmarCorreo.yaConfirmado);
    expect(acciones.alDecirQueYaEstaConfirmado).toHaveBeenCalledTimes(1);

    jest.mocked(acciones.alConfirmarCorreo).mockRejectedValueOnce(
      new ErrorApp({
        codigo: 'CONTRASENA_SIN_PONER',
        categoria: 'autenticacion',
        claveMensaje: 'autenticacion.confirmarCorreo.faltaContrasena',
        puedeReintentarse: false,
      }),
    );
    fireEvent.changeText(screen.getByLabelText('Código del correo'), '123456');
    await pulsar('Confirmar');
    await pulsar(autenticacion.olvideContrasena);
    expect(acciones.alOlvidarContrasena).toHaveBeenCalledWith(correo);

    // Corregir el correo es crear otra cuenta. Volver, entrar en la que ya está creada.
    await pulsar(autenticacion.cambiarCorreo.otraVez);
    await pulsar(comun.volver);
    expect(jest.mocked(acciones.alDejarDeConfirmar).mock.calls).toEqual([
      ['registro'],
      ['inicioSesion'],
    ]);
  });

  it('desde la contraseña anterior se puede abrir, empezar de nuevo o volver', async () => {
    useEstadoSesion.setState({ fase: 'restaurando' });
    const acciones = montar();

    fireEvent.changeText(screen.getByLabelText('Contraseña anterior'), 'la de antes');
    await act(async () =>
      fireEvent.press(screen.getByRole('button', { name: 'Abrir mi contenido' })),
    );
    expect(acciones.alAbrirConAnterior).toHaveBeenCalledWith('la de antes');

    fireEvent.press(screen.getByRole('button', { name: 'Empezar de nuevo' }));
    await act(async () =>
      fireEvent.press(screen.getByRole('button', { name: 'Sí, empezar de nuevo' })),
    );
    expect(acciones.alEmpezarDeNuevo).toHaveBeenCalledTimes(1);

    // Volver no cambia solo de pantalla: hay que soltar la llave que se guardaba.
    fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(acciones.alDejarDeRestaurar).toHaveBeenCalledTimes(1);
  });

  const IDENTIFICADO = { puerta: 'google', correo: 'ana@ejemplo.invalid' } as const;

  it('quien viene de Google por primera vez elige su contraseña, o lo deja', async () => {
    useEstadoSesion.setState({ fase: 'eligiendoContrasena' });
    const acciones = montar({ ...accionesDePrueba(), identificado: IDENTIFICADO });

    fireEvent.changeText(screen.getByLabelText('Contraseña'), 'lámpara violín montaña');
    fireEvent.press(screen.getByRole('checkbox', { name: autenticacion.yaLaGuarde }));
    await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Crear cuenta' })));
    expect(acciones.alDarContrasena).toHaveBeenCalledWith('lámpara violín montaña');

    // Su sesión ya está abierta en el servidor: dejarlo la cierra.
    fireEvent.press(screen.getByRole('button', { name: autenticacion.puertas.elegir.otraCuenta }));
    expect(acciones.alCerrarSesion).toHaveBeenCalledTimes(1);
  });

  it('y quien ya tenía cuenta la escribe, la recupera o lo deja', async () => {
    useEstadoSesion.setState({ fase: 'escribiendoContrasena' });
    const acciones = montar({ ...accionesDePrueba(), identificado: IDENTIFICADO });

    fireEvent.changeText(screen.getByLabelText('Contraseña'), 'lámpara violín montaña');
    await act(async () =>
      fireEvent.press(screen.getByRole('button', { name: seguridad.restaurar })),
    );
    expect(acciones.alDarContrasena).toHaveBeenCalledWith('lámpara violín montaña');

    fireEvent.press(screen.getByRole('button', { name: autenticacion.olvideContrasena }));
    expect(acciones.alOlvidarContrasena).toHaveBeenCalledWith(IDENTIFICADO.correo);

    fireEvent.press(screen.getByRole('button', { name: comun.volver }));
    expect(acciones.alCerrarSesion).toHaveBeenCalledTimes(1);
  });

  it('desde la pantalla de bloqueo se puede cerrar sesión', () => {
    useEstadoSesion.setState({ fase: 'bloqueada' });
    const acciones = accionesDePrueba();
    montar(acciones);

    fireEvent.press(screen.getByRole('button', { name: 'Cerrar sesión' }));
    fireEvent.press(screen.getByRole('button', { name: 'Sí, cerrar sesión' }));

    // El cierre no lo hace esta pantalla: delega en quien sí puede cerrar la
    // sesión del servidor y descartar las claves. Limitarse a cambiar de fase
    // dejaría el token vivo y el contenido descifrable.
    expect(acciones.alCerrarSesion).toHaveBeenCalled();
  });
});
