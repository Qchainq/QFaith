// Pruebas de las pantallas del flujo de acceso. Comprueban lo que decide si
// el usuario puede entrar, salir o quedarse atascado.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import i18next from 'i18next';
import { AppState, type AppStateStatus } from 'react-native';

import { ErrorApp } from '@shared/errores/erroresApp';
import { simularBotonAtras } from '@shared/testing/botonAtras';
import { renderizar } from '@shared/testing/renderizar';

import { PantallaAcceso } from '../PantallaAcceso';
import { PantallaDesbloqueo } from '../PantallaDesbloqueo';
import { PantallaOnboarding } from '../PantallaOnboarding';
import { PantallaRestaurar } from '../PantallaRestaurar';

describe('PantallaOnboarding', () => {
  it('recorre los seis pasos en el orden del Documento 10', () => {
    const alTerminar = jest.fn();
    renderizar(<PantallaOnboarding alTerminar={alTerminar} />);

    const titulos = [
      'Bienvenido a Agenda de Líder',
      'Lo tuyo es tuyo',
      'Constancia sin presión',
      'Un acompañante, no una autoridad',
      'Tu iglesia, si tú quieres',
      'Empecemos',
    ];

    titulos.forEach((titulo, indice) => {
      expect(screen.getByText(titulo)).toBeTruthy();
      if (indice < titulos.length - 1) {
        fireEvent.press(screen.getByRole('button', { name: 'Siguiente' }));
      }
    });

    // En el último paso el botón cambia y ya no se ofrece saltar.
    expect(screen.queryByRole('button', { name: 'Saltar' })).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Crear cuenta' }));
    expect(alTerminar).toHaveBeenCalledTimes(1);
  });

  it('se puede saltar desde el principio', () => {
    const alTerminar = jest.fn();
    renderizar(<PantallaOnboarding alTerminar={alTerminar} />);

    fireEvent.press(screen.getByRole('button', { name: 'Saltar' }));

    expect(alTerminar).toHaveBeenCalledTimes(1);
  });

  it('el botón «atrás» de Android va al paso anterior, y desde el primero sale', async () => {
    const atras = simularBotonAtras();
    renderizar(<PantallaOnboarding alTerminar={jest.fn()} />);
    fireEvent.press(screen.getByRole('button', { name: 'Siguiente' }));
    fireEvent.press(screen.getByRole('button', { name: 'Siguiente' }));

    await atras.pulsar();
    expect(screen.getByText('Lo tuyo es tuyo')).toBeTruthy();
    await atras.pulsar();
    expect(screen.getByText('Bienvenido a Agenda de Líder')).toBeTruthy();
    expect(atras.salirDeLaAplicacion).not.toHaveBeenCalled();
    await atras.pulsar();

    expect(atras.salirDeLaAplicacion).toHaveBeenCalledTimes(1);
    jest.restoreAllMocks();
  });

  it('informa del progreso sin convertirlo en una recompensa', () => {
    renderizar(<PantallaOnboarding alTerminar={jest.fn()} />);

    const barra = screen.getByRole('progressbar');
    expect(barra.props.accessibilityValue).toEqual({ min: 1, max: 6, now: 1 });
  });
});

describe('PantallaAcceso', () => {
  function montar(props: Partial<Parameters<typeof PantallaAcceso>[0]> = {}) {
    const alEnviar = jest.fn();
    const alCambiarModo = jest.fn();
    renderizar(
      <PantallaAcceso
        modo="registro"
        alEnviar={alEnviar}
        alCambiarModo={alCambiarModo}
        {...props}
      />,
    );
    return { alEnviar, alCambiarModo };
  }

  it('no deja enviar hasta que los datos son válidos', () => {
    const { alEnviar } = montar();

    const boton = screen.getByRole('button', { name: 'Crear cuenta' });
    expect(boton.props.accessibilityState.disabled).toBe(true);

    fireEvent.changeText(screen.getByLabelText('Correo electrónico'), 'ana@ejemplo.invalid');
    fireEvent.changeText(screen.getByLabelText('Contraseña'), 'lámpara violín montaña');

    fireEvent.press(screen.getByRole('button', { name: 'Crear cuenta' }));
    expect(alEnviar).toHaveBeenCalledWith({
      correo: 'ana@ejemplo.invalid',
      contrasena: 'lámpara violín montaña',
    });
  });

  it('avisa del correo mal escrito al salir del campo', () => {
    montar();

    const campo = screen.getByLabelText('Correo electrónico');
    fireEvent.changeText(campo, 'no-es-un-correo');
    fireEvent(campo, 'blur');

    expect(screen.getByText('Escribe un correo válido.')).toBeTruthy();
  });

  it('en el alta avisa si la contraseña es corta', () => {
    montar();

    const campo = screen.getByLabelText('Contraseña');
    fireEvent.changeText(campo, 'corta');
    fireEvent(campo, 'blur');

    expect(
      screen.getByText(
        'Usa al menos 12 caracteres. Tres o cuatro palabras que recuerdes van bien.',
      ),
    ).toBeTruthy();
  });

  it('al pulsar con algo mal, lo dice en lugar de dejar el botón apagado', () => {
    const { alEnviar } = montar();

    fireEvent.changeText(screen.getByLabelText('Correo electrónico'), 'ana@');
    expect(
      screen.getByRole('button', { name: 'Crear cuenta' }).props.accessibilityState.disabled,
    ).toBe(true);
    fireEvent.changeText(screen.getByLabelText('Contraseña'), 'corta');
    fireEvent.press(screen.getByRole('button', { name: 'Crear cuenta' }));

    expect(screen.getByText('Escribe un correo válido.')).toBeTruthy();
    expect(screen.getByText(/al menos 12 caracteres/)).toBeTruthy();
    expect(alEnviar).not.toHaveBeenCalled();
  });

  it('y si es fácil de adivinar, y así no deja seguir', () => {
    const { alEnviar } = montar();

    fireEvent.changeText(screen.getByLabelText('Correo electrónico'), 'marisol@ejemplo.invalid');
    const campo = screen.getByLabelText('Contraseña');
    fireEvent.changeText(campo, 'Marisol.2026!');
    expect(screen.queryByText(/fácil de adivinar/)).toBeNull();
    fireEvent(campo, 'blur');

    expect(screen.getByText(/fácil de adivinar/)).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Crear cuenta' }));
    expect(alEnviar).not.toHaveBeenCalled();
  });

  it('en el alta dice qué pasa si se olvida; al entrar ya no', () => {
    montar();
    expect(screen.getByText(/nadie podrá abrirlo/)).toBeTruthy();

    screen.unmount();
    montar({ modo: 'inicioSesion' });
    expect(screen.queryByText(/nadie podrá abrirlo/)).toBeNull();
  });

  it('la contraseña se puede ver mientras se escribe, y volver a ocultar', () => {
    montar();
    const oculta = () => screen.getByLabelText('Contraseña').props.secureTextEntry;
    expect(oculta()).toBe(true);

    fireEvent.press(screen.getByRole('button', { name: 'Ver la contraseña' }));
    expect(oculta()).toBe(false);

    fireEvent.press(screen.getByRole('button', { name: 'Ocultar la contraseña' }));
    expect(oculta()).toBe(true);
  });

  it('el teléfono sabe si es una contraseña nueva o la de siempre', () => {
    // De eso depende que ofrezca crear una o rellenar la que tiene guardada.
    montar();
    expect(screen.getByLabelText('Contraseña').props.autoComplete).toBe('new-password');

    screen.unmount();
    montar({ modo: 'inicioSesion' });
    expect(screen.getByLabelText('Contraseña').props.autoComplete).toBe('current-password');
  });

  it('al entrar avisa de que puede tardar, y solo mientras tarda', () => {
    montar({ modo: 'inicioSesion' });
    expect(screen.queryByText(/Puede tardar un poco/)).toBeNull();

    screen.unmount();
    montar({ modo: 'inicioSesion', cargando: true });
    expect(screen.getByText(/Puede tardar un poco/)).toBeTruthy();
  });

  it('al iniciar sesión no exige longitud mínima, porque la contraseña ya existe', () => {
    const { alEnviar } = montar({ modo: 'inicioSesion' });

    fireEvent.changeText(screen.getByLabelText('Correo electrónico'), 'ana@ejemplo.invalid');
    const campo = screen.getByLabelText('Contraseña');
    fireEvent.changeText(campo, 'antigua');
    fireEvent(campo, 'blur');

    expect(
      screen.queryByText(
        'Usa al menos 12 caracteres. Tres o cuatro palabras que recuerdes van bien.',
      ),
    ).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Iniciar sesión' }));
    expect(alEnviar).toHaveBeenCalled();
  });

  it('muestra el error del servidor ya traducido y sin detalle técnico', () => {
    montar({ errorGeneral: 'errores.autenticacion' });

    expect(screen.getByText('Tu sesión ha caducado. Vuelve a iniciar sesión.')).toBeTruthy();
  });

  it('un aviso que no es un error se lee igual', () => {
    montar({ aviso: 'autenticacion.recuperar.cambiada' });

    expect(screen.getByText('Tu contraseña ya está cambiada. Entra con la nueva.')).toBeTruthy();
  });

  it('solo ofrece recuperar la contraseña a quien ya tiene una', () => {
    const alOlvidarContrasena = jest.fn();
    montar({ alOlvidarContrasena });
    expect(screen.queryByRole('button', { name: 'Olvidé mi contraseña' })).toBeNull();
    expect(screen.queryByText(/¿Estrenas teléfono?/)).toBeNull();

    screen.unmount();
    montar({ modo: 'inicioSesion', alOlvidarContrasena });
    fireEvent.press(screen.getByRole('button', { name: 'Olvidé mi contraseña' }));
    expect(alOlvidarContrasena).toHaveBeenCalledWith('');
  });

  it('permite cambiar entre alta e inicio de sesión', () => {
    const { alCambiarModo } = montar();

    fireEvent.press(screen.getByRole('button', { name: 'Ya tengo cuenta' }));

    expect(alCambiarModo).toHaveBeenCalledTimes(1);
  });

  it('mientras carga no se puede reenviar', () => {
    const { alEnviar } = montar({ cargando: true });

    fireEvent.changeText(screen.getByLabelText('Correo electrónico'), 'ana@ejemplo.invalid');
    fireEvent.changeText(screen.getByLabelText('Contraseña'), 'lámpara violín montaña');
    fireEvent.press(screen.getByRole('button', { name: 'Crear cuenta' }));

    expect(alEnviar).not.toHaveBeenCalled();
  });
});

describe('PantallaDesbloqueo', () => {
  it('desbloquea cuando el usuario se identifica', async () => {
    const alDesbloquear = jest.fn(async () => true);
    renderizar(<PantallaDesbloqueo alDesbloquear={alDesbloquear} alCerrarSesion={jest.fn()} />);

    fireEvent.press(screen.getByRole('button', { name: 'Desbloquear' }));

    await waitFor(() => expect(alDesbloquear).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('Algo no ha salido bien. Inténtalo de nuevo.')).toBeNull();
  });

  it('si falla lo dice sin reproche y deja volver a intentarlo', async () => {
    const alDesbloquear = jest.fn(async () => false);
    renderizar(<PantallaDesbloqueo alDesbloquear={alDesbloquear} alCerrarSesion={jest.fn()} />);

    fireEvent.press(screen.getByRole('button', { name: 'Desbloquear' }));

    await waitFor(() =>
      expect(screen.getByText(/No hemos podido confirmar que eres tú/)).toBeTruthy(),
    );
    expect(screen.getByRole('button', { name: 'Desbloquear' })).toBeTruthy();
  });

  it('si se identificó pero no se pudo abrir, dice por qué', async () => {
    const alDesbloquear = jest.fn(async () => {
      throw new ErrorApp({
        codigo: 'SIN_CONEXION',
        categoria: 'conectividad',
        claveMensaje: 'errores.sinConexion',
        puedeReintentarse: true,
      });
    });
    renderizar(<PantallaDesbloqueo alDesbloquear={alDesbloquear} alCerrarSesion={jest.fn()} />);

    fireEvent.press(screen.getByRole('button', { name: 'Desbloquear' }));

    expect(await screen.findByText(i18next.t('errores.sinConexion'))).toBeTruthy();
  });

  it('pide identificarse sola al volver a primer plano, y solo una vez', async () => {
    const oyentes = new Set<(estado: AppStateStatus) => void>();
    jest.mocked(AppState.addEventListener).mockImplementation((_tipo, oyente) => {
      oyentes.add(oyente);
      return { remove: () => oyentes.delete(oyente) };
    });
    const alDesbloquear = jest.fn(async () => false);
    renderizar(<PantallaDesbloqueo alDesbloquear={alDesbloquear} alCerrarSesion={jest.fn()} />);
    expect(alDesbloquear).not.toHaveBeenCalled();

    const emitir = async (estado: AppStateStatus) =>
      act(async () => oyentes.forEach((oyente) => oyente(estado)));
    await emitir('active');
    // El propio diálogo del sistema saca a la aplicación de primer plano. Si
    // cada vuelta lo pidiera otra vez, cancelarlo sería imposible.
    await emitir('inactive');
    await emitir('active');

    expect(alDesbloquear).toHaveBeenCalledTimes(1);
  });

  it('mientras se abre no se puede cerrar sesión', async () => {
    // La apertura terminaría después y volvería a dejar dentro a quien acaba
    // de salir.
    const alCerrarSesion = jest.fn();
    let terminar: (abierto: boolean) => void = () => undefined;
    const alDesbloquear = () =>
      new Promise<boolean>((resolver) => {
        terminar = resolver;
      });
    renderizar(
      <PantallaDesbloqueo alDesbloquear={alDesbloquear} alCerrarSesion={alCerrarSesion} />,
    );

    fireEvent.press(screen.getByRole('button', { name: 'Desbloquear' }));
    fireEvent.press(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(alCerrarSesion).not.toHaveBeenCalled();

    await act(async () => terminar(false));
    fireEvent.press(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(alCerrarSesion).toHaveBeenCalledTimes(1);
  });

  it('ofrece salir en lugar de dejar al usuario encerrado', () => {
    const alCerrarSesion = jest.fn();
    renderizar(
      <PantallaDesbloqueo
        alDesbloquear={jest.fn(async () => true)}
        alCerrarSesion={alCerrarSesion}
      />,
    );

    fireEvent.press(screen.getByRole('button', { name: 'Cerrar sesión' }));

    expect(alCerrarSesion).toHaveBeenCalledTimes(1);
  });
});

describe('PantallaRestaurar', () => {
  function montar(
    acciones: {
      alAbrir?: (anterior: string) => Promise<void>;
      alEmpezarDeNuevo?: () => Promise<void>;
    } = {},
  ) {
    const alAbrir = jest.fn(acciones.alAbrir ?? (async () => undefined));
    const alEmpezarDeNuevo = jest.fn(acciones.alEmpezarDeNuevo ?? (async () => undefined));
    const alCancelar = jest.fn();
    renderizar(
      <PantallaRestaurar
        alAbrir={alAbrir}
        alEmpezarDeNuevo={alEmpezarDeNuevo}
        alCancelar={alCancelar}
      />,
    );
    return { alAbrir, alEmpezarDeNuevo, alCancelar };
  }

  const boton = (name: string) => screen.getByRole('button', { name });
  const pulsar = (name: string) => act(async () => fireEvent.press(boton(name)));
  const escribir = (texto: string) =>
    fireEvent.changeText(screen.getByLabelText('Contraseña anterior'), texto);

  it('entrega la contraseña tal como se escribió', async () => {
    const { alAbrir } = montar();
    await pulsar('Abrir mi contenido');
    expect(alAbrir).not.toHaveBeenCalled();

    escribir(' La De Antes ');
    await pulsar('Abrir mi contenido');

    expect(alAbrir).toHaveBeenCalledWith(' La De Antes ');
  });

  it.each([
    [
      'si no es esa, lo dice',
      new ErrorApp({
        codigo: 'CONTRASENA_ANTERIOR_NO_ABRE',
        categoria: 'autenticacion',
        claveMensaje: 'errores.cuenta.contrasenaAnteriorNoAbre',
        puedeReintentarse: false,
      }),
      /Con esa contraseña no se abre/,
    ],
    [
      'un fallo inesperado no enseña el detalle técnico',
      new Error('column "foo" does not exist'),
      /Algo no ha salido bien/,
    ],
  ])('%s, y se puede repetir', async (_caso, causa, mensaje) => {
    const { alAbrir } = montar({
      alAbrir: async () => {
        throw causa;
      },
    });
    escribir('no era esta');
    await pulsar('Abrir mi contenido');

    expect(screen.getByText(mensaje)).toBeTruthy();
    expect(screen.queryByText(/column/)).toBeNull();
    await pulsar('Abrir mi contenido');
    expect(alAbrir).toHaveBeenCalledTimes(2);
  });

  it('quien no la recuerda ve antes la salida que no pierde nada', () => {
    montar();

    expect(screen.getByText(/entra ahí con tu contraseña nueva/)).toBeTruthy();
  });

  it('empezar de nuevo se confirma, sabiendo lo que pasa', async () => {
    const { alEmpezarDeNuevo } = montar();
    await pulsar('Empezar de nuevo');
    expect(alEmpezarDeNuevo).not.toHaveBeenCalled();
    expect(screen.getByText(/no se borra: queda cerrado/)).toBeTruthy();

    await pulsar('Cancelar');
    expect(screen.queryByText(/no se borra: queda cerrado/)).toBeNull();

    await pulsar('Empezar de nuevo');
    await pulsar('Sí, empezar de nuevo');
    expect(alEmpezarDeNuevo).toHaveBeenCalledTimes(1);
  });

  it('si empezar de nuevo falla, también se dice', async () => {
    montar({
      alEmpezarDeNuevo: async () => {
        throw new Error('sin red');
      },
    });
    await pulsar('Empezar de nuevo');
    await pulsar('Sí, empezar de nuevo');

    expect(screen.getAllByText(/Algo no ha salido bien/)).toHaveLength(1);
  });

  it('mientras abre avisa de la espera y no deja hacer nada más', async () => {
    const { alEmpezarDeNuevo, alCancelar } = montar({
      alAbrir: () => new Promise(() => undefined),
    });
    await pulsar('Empezar de nuevo');
    escribir('la de antes');
    await pulsar('Abrir mi contenido');

    expect(screen.getByText(/Puede tardar un poco/)).toBeTruthy();
    await pulsar('Sí, empezar de nuevo');
    await pulsar('Volver');
    expect(alEmpezarDeNuevo).not.toHaveBeenCalled();
    expect(alCancelar).not.toHaveBeenCalled();
  });

  it('se puede volver atrás', async () => {
    const { alCancelar } = montar();

    await pulsar('Volver');

    expect(alCancelar).toHaveBeenCalledTimes(1);
  });
});
