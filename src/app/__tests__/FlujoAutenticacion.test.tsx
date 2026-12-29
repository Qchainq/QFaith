// El enrutado del arranque decide qué ve el usuario antes de que haya nada
// descifrado. Un fallo aquí puede mostrar contenido privado sin desbloquear
// o dejar a alguien atrapado sin salida, así que se prueba fase por fase.
import { act, fireEvent, screen } from '@testing-library/react-native';

import { renderizar } from '@shared/testing/renderizar';
import { useEstadoSesion } from '@shared/state/estadoSesion';

import { FlujoAutenticacion, type AccionesAutenticacion } from '../FlujoAutenticacion';

function accionesDePrueba(): AccionesAutenticacion {
  return {
    modo: 'registro',
    cargando: false,
    alEnviarCredenciales: jest.fn(),
    alCambiarModo: jest.fn(),
    correoEscrito: 'ana@ejemplo.invalid',
    alOlvidarContrasena: jest.fn(),
    crearRecuperacion: () => ({ pedirCodigo: jest.fn(), terminar: jest.fn() }),
    alRecuperarContrasena: jest.fn(),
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
    expect(screen.getByText('Bienvenido a Agenda de Líder')).toBeTruthy();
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
    expect(screen.getByText('Agenda de Líder está bloqueada')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Desbloquear' })).toBeTruthy();
  });

  it('lista no pinta nada del flujo de autenticación', () => {
    useEstadoSesion.setState({ fase: 'lista' });
    montar();
    expect(screen.queryByText('Agenda de Líder está bloqueada')).toBeNull();
    expect(screen.queryByText('Bienvenido a Agenda de Líder')).toBeNull();
  });
});

describe('salidas sin callejones', () => {
  it('quien estrena teléfono sabe que con entrar basta, y no tiene que repetir el correo', () => {
    useEstadoSesion.setState({ fase: 'sinSesion' });
    montar({ ...accionesDePrueba(), modo: 'inicioSesion' });

    expect(screen.getByText(/tu contenido se abrirá aquí/)).toBeTruthy();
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

  it('desde la pantalla de bloqueo se puede cerrar sesión', () => {
    useEstadoSesion.setState({ fase: 'bloqueada' });
    const acciones = accionesDePrueba();
    montar(acciones);

    fireEvent.press(screen.getByRole('button', { name: 'Cerrar sesión' }));

    // El cierre no lo hace esta pantalla: delega en quien sí puede cerrar la
    // sesión del servidor y descartar las claves. Limitarse a cambiar de fase
    // dejaría el token vivo y el contenido descifrable.
    expect(acciones.alCerrarSesion).toHaveBeenCalled();
  });
});
