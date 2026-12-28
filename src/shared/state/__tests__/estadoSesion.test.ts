// El orden de las fases no es cosmético: `lista` monta el contenido privado.
import { useEstadoSesion } from '../estadoSesion';

beforeEach(() => {
  useEstadoSesion.setState({ fase: 'comprobando', usuario: null, dispositivoId: null });
});

const USUARIO = { id: 'usuario-1', correo: 'persona@ejemplo.test' };

describe('cerrar sesión', () => {
  it('olvida a la persona y el dispositivo', () => {
    useEstadoSesion.getState().abrirSesion(USUARIO, 'dispositivo-1');

    useEstadoSesion.getState().cerrarSesion();

    expect(useEstadoSesion.getState()).toMatchObject({
      fase: 'sinSesion',
      usuario: null,
      dispositivoId: null,
    });
  });
});

describe('dispositivo de la sesión', () => {
  it('el desbloqueo biométrico no pierde el dispositivo dado de alta', () => {
    // Reabrir la sesión tras el bloqueo no vuelve a registrar el dispositivo,
    // así que no puede borrar el identificador con el que se sincroniza.
    useEstadoSesion.getState().abrirSesion(USUARIO, 'dispositivo-1');
    useEstadoSesion.getState().bloquear();

    useEstadoSesion.getState().abrirSesion(USUARIO);

    expect(useEstadoSesion.getState().dispositivoId).toBe('dispositivo-1');
  });
});

describe('cambiar de correo', () => {
  it('no abre lo que estaba tapado, ni se inventa a nadie', () => {
    const { abrirSesion, bloquear, cambiarCorreo, cerrarSesion } = useEstadoSesion.getState();
    abrirSesion(USUARIO, 'dispositivo-1');
    bloquear();
    cambiarCorreo('otra@ejemplo.test');
    expect(useEstadoSesion.getState()).toMatchObject({
      fase: 'bloqueada',
      usuario: { id: USUARIO.id, correo: 'otra@ejemplo.test' },
      dispositivoId: 'dispositivo-1',
    });

    cerrarSesion();
    cambiarCorreo('otra@ejemplo.test');
    expect(useEstadoSesion.getState().usuario).toBeNull();
  });
});

describe('bloqueo', () => {
  it('solo se bloquea una sesión abierta', () => {
    // Un temporizador rezagado no puede sacar a nadie de la pantalla donde está
    // escribiendo su contraseña anterior.
    useEstadoSesion.getState().comenzarRestauracion();

    useEstadoSesion.getState().bloquear();

    expect(useEstadoSesion.getState().fase).toBe('restaurando');
  });

  it('arrancar bloqueada no arrastra el dispositivo de antes', () => {
    useEstadoSesion.getState().abrirSesion(USUARIO, 'dispositivo-1');

    useEstadoSesion.getState().arrancarBloqueada(USUARIO);

    expect(useEstadoSesion.getState()).toMatchObject({
      fase: 'bloqueada',
      usuario: USUARIO,
      dispositivoId: null,
    });
  });
});
