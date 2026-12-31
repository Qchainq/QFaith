// Pruebas de las pantallas del flujo de acceso. Comprueban lo que decide si
// el usuario puede entrar, salir o quedarse atascado.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { AuthenticationType, supportedAuthenticationTypesAsync } from 'expo-local-authentication';
import { useState } from 'react';
import { AppState, Linking, Platform, type AppStateStatus } from 'react-native';

import { configuracion } from '@shared/constants/configuracion';
import { ErrorApp } from '@shared/errores/erroresApp';
import es from '@shared/i18n/locales/es.json';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { simularBotonAtras } from '@shared/testing/botonAtras';
import { renderizar } from '@shared/testing/renderizar';

import { PantallaAcceso, type ModoAcceso } from '../PantallaAcceso';
import { PantallaDesbloqueo } from '../PantallaDesbloqueo';
import { PantallaElegirContrasena } from '../PantallaElegirContrasena';
import { PantallaEscribirContrasena } from '../PantallaEscribirContrasena';
import { PantallaOnboarding, type PasoDeBienvenida } from '../PantallaOnboarding';
import { PantallaRestaurar } from '../PantallaRestaurar';

const { onboarding, autenticacion, comun, errores, legal, perfil, seguridad } = es;
const boton = (name: string) => screen.getByRole('button', { name });
const pulsar = (name: string) => fireEvent.press(boton(name));
const campo = (etiqueta: string) => screen.getByLabelText(etiqueta);
const apagado = (name: string) => boton(name).props.accessibilityState.disabled === true;

describe('PantallaOnboarding', () => {
  /** Como en la aplicación, que recuerda el paso al volver de crear la cuenta. */
  function Bienvenida({ alTerminar }: { readonly alTerminar: (modo: ModoAcceso) => void }) {
    const [paso, setPaso] = useState<PasoDeBienvenida>(0);
    return <PantallaOnboarding paso={paso} alCambiarPaso={setPaso} alTerminar={alTerminar} />;
  }
  const montar = () => {
    const alTerminar = jest.fn();
    renderizar(<Bienvenida alTerminar={alTerminar} />);
    return alTerminar;
  };

  it('son tres pasos, y del último se va a crear la cuenta', () => {
    const alTerminar = montar();
    expect(screen.getByText(onboarding.bienvenidaTitulo)).toBeTruthy();
    // El sol lo dice con un dibujo; esto, a quien no lo ve.
    expect(screen.getByRole('progressbar').props.accessibilityValue).toEqual({
      min: 1,
      max: 3,
      now: 1,
    });
    pulsar(onboarding.siguiente);
    expect(screen.getByText(onboarding.privacidadTitulo)).toBeTruthy();
    pulsar(onboarding.siguiente);
    expect(screen.getByText(onboarding.ritmoTitulo)).toBeTruthy();
    // En el último ya no hay nada que saltar.
    expect(screen.queryByRole('button', { name: onboarding.saltar })).toBeNull();
    pulsar(autenticacion.crearCuenta);
    expect(alTerminar.mock.calls).toEqual([['registro']]);
  });

  it('se puede saltar desde el principio', () => {
    const alTerminar = montar();
    pulsar(onboarding.saltar);
    expect(alTerminar.mock.calls).toEqual([['registro']]);
  });

  it('quien ya tiene cuenta entra desde cualquier paso', () => {
    const alTerminar = montar();
    pulsar(autenticacion.yaTengoCuenta);
    pulsar(onboarding.siguiente);
    pulsar(autenticacion.yaTengoCuenta);
    expect(alTerminar.mock.calls).toEqual([['inicioSesion'], ['inicioSesion']]);
  });

  it('se vuelve al paso anterior, y en el primero no hay a dónde', () => {
    montar();
    expect(screen.queryByRole('button', { name: comun.volver })).toBeNull();
    pulsar(onboarding.siguiente);
    pulsar(comun.volver);
    expect(screen.getByText(onboarding.bienvenidaTitulo)).toBeTruthy();
  });

  it('el botón «atrás» de Android va al paso anterior, y desde el primero sale', async () => {
    const atras = simularBotonAtras();
    montar();
    pulsar(onboarding.siguiente);
    pulsar(onboarding.siguiente);

    await atras.pulsar();
    expect(screen.getByText(onboarding.privacidadTitulo)).toBeTruthy();
    await atras.pulsar();
    expect(screen.getByText(onboarding.bienvenidaTitulo)).toBeTruthy();
    expect(atras.salirDeLaAplicacion).not.toHaveBeenCalled();
    await atras.pulsar();

    expect(atras.salirDeLaAplicacion).toHaveBeenCalledTimes(1);
    jest.restoreAllMocks();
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

  const CORREO = 'ana@ejemplo.invalid';
  const BUENA = 'lámpara violín montaña';
  const rellenar = (correo = CORREO, contrasena = BUENA) => {
    fireEvent.changeText(campo(autenticacion.correo), correo);
    fireEvent.changeText(campo(autenticacion.contrasena), contrasena);
  };
  const guardada = () => screen.getByRole('checkbox', { name: autenticacion.yaLaGuarde });

  it('con los datos bien y la contraseña guardada, se crea la cuenta', () => {
    const { alEnviar } = montar();
    expect(apagado(autenticacion.crearCuenta)).toBe(true);
    rellenar();
    fireEvent.press(guardada());
    pulsar(autenticacion.crearCuenta);
    expect(alEnviar.mock.calls).toEqual([[{ correo: CORREO, contrasena: BUENA }]]);
  });

  describe('lo que se acepta al crear la cuenta', () => {
    const CONDICIONES = 'https://ejemplo.invalid/condiciones';
    const PRIVACIDAD = 'https://ejemplo.invalid/privacidad';
    const publicar = (condiciones: string | null, privacidad: string | null, edad?: number) => {
      jest.replaceProperty(configuracion.legal, 'condiciones', condiciones);
      jest.replaceProperty(configuracion.legal, 'privacidad', privacidad);
      jest.replaceProperty(configuracion.legal, 'edadMinima', edad ?? null);
    };
    const casilla = (name: string) => screen.getByRole('checkbox', { name });
    const marcada = (name: string): boolean =>
      casilla(name).props.accessibilityState.checked as boolean;
    const enlaces = () =>
      interactivosDe(screen.UNSAFE_root)
        .map(({ nombre }) => nombre)
        .filter(
          (nombre) => nombre === legal.condiciones.titulo || nombre === legal.privacidad.titulo,
        );
    let abrir: jest.SpyInstance;
    beforeEach(() => {
      abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    });
    afterEach(() => jest.restoreAllMocks());

    it('sin aceptar las dos cosas no se crea, y cada una dice que falta', () => {
      publicar(CONDICIONES, PRIVACIDAD);
      const { alEnviar } = montar();
      rellenar();
      fireEvent.press(guardada());
      // Ninguna viene marcada: aceptar es algo que hace la persona.
      expect([marcada(legal.condiciones.acepto), marcada(legal.privacidad.acepto)]).toEqual([
        false,
        false,
      ]);
      expect(screen.queryByText(legal.faltaAceptar)).toBeNull();

      pulsar(autenticacion.crearCuenta);
      expect(screen.getAllByText(legal.faltaAceptar)).toHaveLength(2);
      expect(casilla(legal.privacidad.acepto).props.accessibilityHint).toBe(legal.faltaAceptar);

      fireEvent.press(casilla(legal.condiciones.acepto));
      pulsar(autenticacion.crearCuenta);
      expect(screen.getAllByText(legal.faltaAceptar)).toHaveLength(1);
      expect(alEnviar).not.toHaveBeenCalled();

      fireEvent.press(casilla(legal.privacidad.acepto));
      expect(screen.queryByText(legal.faltaAceptar)).toBeNull();
      pulsar(autenticacion.crearCuenta);
      expect(alEnviar).toHaveBeenCalledTimes(1);
    });

    it('se puede desmarcar, y entonces vuelve a faltar', () => {
      publicar(CONDICIONES, null);
      const { alEnviar } = montar();
      rellenar();
      fireEvent.press(guardada());
      fireEvent.press(casilla(legal.condiciones.acepto));
      fireEvent.press(casilla(legal.condiciones.acepto));
      pulsar(autenticacion.crearCuenta);
      expect(alEnviar).not.toHaveBeenCalled();
      expect(screen.getByText(legal.faltaAceptar)).toBeTruthy();
    });

    it('con una edad mínima, se confirma con las condiciones', () => {
      publicar(CONDICIONES, PRIVACIDAD, 16);
      montar();
      expect(casilla('Tengo 16 años o más y acepto las condiciones de uso.')).toBeTruthy();
      expect(screen.queryByText(legal.condiciones.acepto)).toBeNull();
    });

    it('cada documento se abre', async () => {
      publicar(CONDICIONES, PRIVACIDAD);
      montar();
      await act(async () => pulsar(legal.condiciones.titulo));
      await act(async () => pulsar(legal.privacidad.titulo));
      expect(abrir.mock.calls).toEqual([[CONDICIONES], [PRIVACIDAD]]);
      expect(boton(legal.privacidad.titulo).props.accessibilityHint).toBe(legal.enElNavegador);
      expect(screen.queryByText(legal.sinAbrir)).toBeNull();

      const todos = interactivosDe(screen.UNSAFE_root);
      expect([demasiadoPequenos(todos), sinNombre(todos), sinRol(todos)]).toEqual([[], [], []]);
    });

    it('del que no está publicado no se dice nada', () => {
      publicar(null, null);
      montar();
      expect(enlaces()).toEqual([]);
      expect(JSON.stringify(screen.toJSON())).not.toMatch(/condiciones de uso|política de/i);

      screen.unmount();
      publicar(null, PRIVACIDAD);
      montar();
      expect(casilla(legal.privacidad.acepto)).toBeTruthy();
      expect(enlaces()).toEqual([legal.privacidad.titulo]);
    });

    it('a quien ya tiene cuenta no se le vuelve a decir', () => {
      publicar(CONDICIONES, PRIVACIDAD);
      montar({ modo: 'inicioSesion' });
      expect(enlaces()).toEqual([]);
    });

    it('si el teléfono no puede abrirlo, se dice', async () => {
      publicar(CONDICIONES, PRIVACIDAD);
      abrir.mockRejectedValueOnce(new Error('no hay navegador'));
      montar();
      await act(async () => pulsar(legal.privacidad.titulo));
      expect(screen.getByText(legal.sinAbrir)).toBeTruthy();
      await act(async () => pulsar(legal.privacidad.titulo));
      expect(screen.queryByText(legal.sinAbrir)).toBeNull();
    });

    it('mientras se crea, no se sale a otra parte', () => {
      publicar(CONDICIONES, PRIVACIDAD);
      montar({ cargando: true });
      expect([apagado(legal.condiciones.titulo), apagado(legal.privacidad.titulo)]).toEqual([
        true,
        true,
      ]);
    });
  });

  it('antes de crearla pide que la guarde: después no tiene remedio', () => {
    const { alEnviar } = montar();
    expect(screen.getByText(autenticacion.nadieTitulo)).toBeTruthy();
    expect(screen.getByText(autenticacion.nadieTexto)).toBeTruthy();
    rellenar();
    expect(guardada().props.accessibilityState.checked).toBe(false);
    expect(screen.queryByText(autenticacion.faltaGuardarla)).toBeNull();
    pulsar(autenticacion.crearCuenta);
    expect(screen.getByText(autenticacion.faltaGuardarla)).toBeTruthy();
    // También a quien no ve el recuadro en rojo.
    expect(guardada().props.accessibilityHint).toBe(autenticacion.faltaGuardarla);
    expect(alEnviar).not.toHaveBeenCalled();

    fireEvent.press(guardada());
    expect(guardada().props.accessibilityState.checked).toBe(true);
    expect(screen.queryByText(autenticacion.faltaGuardarla)).toBeNull();
    pulsar(autenticacion.crearCuenta);
    expect(alEnviar).toHaveBeenCalledTimes(1);
  });

  it('al elegirla dice, con palabras, cuánto cuesta adivinarla', () => {
    montar();
    const dice = (contrasena: string) => {
      rellenar(CORREO, contrasena);
      return Object.values(autenticacion.fuerza).filter(
        (nombre) => screen.queryByText(nombre) !== null,
      );
    };
    expect(dice('')).toEqual([]);
    expect(dice('corta')).toEqual([autenticacion.fuerza.corta]);
    expect(dice('contraseña2026')).toEqual([autenticacion.fuerza.facil]);
    expect(dice(BUENA)).toEqual([autenticacion.fuerza.muySegura]);
    screen.unmount();
    montar({ modo: 'inicioSesion' });
    expect(dice('corta')).toEqual([]);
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

  it('al entrar no habla de guardarla, sino de que lo escrito se abre aquí', () => {
    montar({ modo: 'inicioSesion' });
    expect(screen.queryByText(autenticacion.nadieTexto)).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.getByText(autenticacion.estrenasTexto)).toBeTruthy();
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
    expect(screen.queryByText(autenticacion.estrenasTitulo)).toBeNull();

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
    const alVolver = jest.fn();
    const { alEnviar, alCambiarModo } = montar({ cargando: true, alVolver });
    rellenar();
    fireEvent.press(guardada());
    expect(guardada().props.accessibilityState).toEqual({ checked: false, disabled: true });
    pulsar(autenticacion.crearCuenta);
    pulsar(autenticacion.yaTengoCuenta);
    pulsar(comun.volver);
    for (const nada of [alEnviar, alCambiarModo, alVolver]) expect(nada).not.toHaveBeenCalled();
  });

  it('se puede volver a la bienvenida', () => {
    const alVolver = jest.fn();
    montar({ alVolver });
    pulsar(comun.volver);
    expect(alVolver).toHaveBeenCalledTimes(1);
  });
});

describe('PantallaDesbloqueo', () => {
  it.each([
    ['el rostro en un iPhone', 'ios', ['FACIAL_RECOGNITION'], seguridad.abrirConFaceId],
    ['la huella en un iPhone', 'ios', ['FINGERPRINT'], seguridad.abrirConTouchId],
    ['la huella en Android', 'android', ['FINGERPRINT'], seguridad.abrirConHuella],
    // Puede tener las dos y elige la persona, o el sistema: no se adivina.
    ['las dos en Android', 'android', ['FINGERPRINT', 'FACIAL_RECOGNITION'], seguridad.abrir],
    ['solo el código del teléfono', 'ios', [], seguridad.abrir],
  ] as const)('con %s, el botón lo dice por su nombre', async (_con, sistema, tipos, nombre) => {
    jest.replaceProperty(Platform, 'OS', sistema);
    jest
      .mocked(supportedAuthenticationTypesAsync)
      .mockResolvedValueOnce(tipos.map((tipo) => AuthenticationType[tipo]));
    renderizar(<PantallaDesbloqueo alDesbloquear={jest.fn()} alCerrarSesion={jest.fn()} />);
    expect(await screen.findByRole('button', { name: nombre })).toBeTruthy();
    jest.restoreAllMocks();
  });

  it('desbloquea cuando el usuario se identifica', async () => {
    const alDesbloquear = jest.fn(async () => true);
    renderizar(<PantallaDesbloqueo alDesbloquear={alDesbloquear} alCerrarSesion={jest.fn()} />);

    fireEvent.press(screen.getByRole('button', { name: seguridad.abrir }));

    await waitFor(() => expect(alDesbloquear).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('Algo no ha salido bien. Inténtalo de nuevo.')).toBeNull();
  });

  it('si falla lo dice sin reproche y deja volver a intentarlo', async () => {
    const alDesbloquear = jest.fn(async () => false);
    renderizar(<PantallaDesbloqueo alDesbloquear={alDesbloquear} alCerrarSesion={jest.fn()} />);

    fireEvent.press(screen.getByRole('button', { name: seguridad.abrir }));

    await waitFor(() =>
      expect(screen.getByText(/No hemos podido confirmar que eres tú/)).toBeTruthy(),
    );
    expect(screen.getByRole('button', { name: /^Abrir/ })).toBeTruthy();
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

    fireEvent.press(screen.getByRole('button', { name: seguridad.abrir }));

    expect(await screen.findByText(errores.cuenta.sinConexion)).toBeTruthy();
  });

  it('no se abre sola: ni al aparecer ni al volver a ella, solo al pulsar', async () => {
    const oyentes = new Set<(estado: AppStateStatus) => void>();
    jest.mocked(AppState.addEventListener).mockImplementation((_tipo, oyente) => {
      oyentes.add(oyente);
      return { remove: () => oyentes.delete(oyente) };
    });
    const { currentState } = AppState;
    Object.assign(AppState, { currentState: 'active' });
    const alDesbloquear = jest.fn(async () => true);
    renderizar(<PantallaDesbloqueo alDesbloquear={alDesbloquear} alCerrarSesion={jest.fn()} />);
    await act(async () => {
      for (const estado of ['background', 'active'] as const) {
        oyentes.forEach((oyente) => oyente(estado));
      }
    });
    expect(alDesbloquear).not.toHaveBeenCalled();

    fireEvent.press(screen.getByRole('button', { name: /^Abrir/ }));
    await waitFor(() => expect(alDesbloquear).toHaveBeenCalledTimes(1));
    Object.assign(AppState, { currentState });
    jest.restoreAllMocks();
  });

  it('irse con la pregunta de cerrar sesión puesta la quita', async () => {
    let avisar: (estado: AppStateStatus) => void = () => undefined;
    jest.mocked(AppState.addEventListener).mockImplementation((_tipo, oyente) => {
      avisar = oyente;
      return { remove: () => undefined };
    });
    renderizar(<PantallaDesbloqueo alDesbloquear={jest.fn()} alCerrarSesion={jest.fn()} />);
    fireEvent.press(screen.getByRole('button', { name: perfil.cerrarSesion }));
    expect(screen.getByText(perfil.cuenta.cerrarPregunta)).toBeTruthy();

    act(() => avisar('background'));
    expect(screen.queryByText(perfil.cuenta.cerrarPregunta)).toBeNull();
    expect(screen.getByRole('button', { name: /^Abrir/ })).toBeTruthy();
    jest.restoreAllMocks();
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

    fireEvent.press(screen.getByRole('button', { name: seguridad.abrir }));
    fireEvent.press(screen.getByRole('button', { name: perfil.cerrarSesion }));
    expect(alCerrarSesion).not.toHaveBeenCalled();

    await act(async () => terminar(false));
    fireEvent.press(screen.getByRole('button', { name: perfil.cerrarSesion }));
    fireEvent.press(screen.getByRole('button', { name: seguridad.salirSi }));
    expect(alCerrarSesion).toHaveBeenCalledTimes(1);
  });

  it('ofrece salir, pero lo pregunta: un toque sin querer no cierra la sesión', () => {
    const alCerrarSesion = jest.fn();
    renderizar(<PantallaDesbloqueo alDesbloquear={jest.fn()} alCerrarSesion={alCerrarSesion} />);
    const botones = () =>
      screen.getAllByRole('button').map(({ props }) => props.accessibilityLabel);

    fireEvent.press(screen.getByRole('button', { name: perfil.cerrarSesion }));
    expect(alCerrarSesion).not.toHaveBeenCalled();
    expect(screen.getByText(seguridad.salirQuePasa)).toBeTruthy();
    // El último, donde estaba «Cerrar sesión»: tocar dos veces seguidas vuelve atrás.
    expect(botones().at(-1)).toBe(comun.cancelar);

    fireEvent.press(screen.getByRole('button', { name: comun.cancelar }));
    expect(botones()).toEqual([seguridad.abrir, perfil.cerrarSesion]);

    fireEvent.press(screen.getByRole('button', { name: perfil.cerrarSesion }));
    fireEvent.press(screen.getByRole('button', { name: seguridad.salirSi }));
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
      'sin conexión, no dice que se guardó nada',
      new ErrorApp({
        codigo: 'SIN_CONEXION',
        categoria: 'conectividad',
        claveMensaje: 'errores.sinConexion',
        puedeReintentarse: true,
      }),
      errores.cuenta.sinConexion,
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

    expect(screen.getByText(seguridad.enElOtroTelefono)).toBeTruthy();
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

describe('entrar con Google o con Apple', () => {
  const { puertas } = autenticacion;
  const CORREO = 'ana@ejemplo.invalid';
  const ESCRITA = 'lámpara violín montaña';
  const pulsarYEsperar = (name: string) => act(async () => pulsar(name));

  describe('los botones', () => {
    const acceso = (props: Partial<Parameters<typeof PantallaAcceso>[0]> = {}) => {
      const alEntrarPorPuerta = jest.fn();
      renderizar(
        <PantallaAcceso
          modo="registro"
          alEnviar={jest.fn()}
          alCambiarModo={jest.fn()}
          puertas={['apple', 'google']}
          alEntrarPorPuerta={alEntrarPorPuerta}
          {...props}
        />,
      );
      return alEntrarPorPuerta;
    };

    it.each(['registro', 'inicioSesion'] as const)('en «%s» son los mismos', (modo) => {
      const alEntrar = acceso({ modo });
      pulsar(puertas.conApple);
      pulsar(puertas.conGoogle);
      expect(alEntrar.mock.calls).toEqual([['apple'], ['google']]);
      expect(screen.getByText(puertas.queSaben)).toBeTruthy();
    });

    it('sin ninguna no queda ni la raya', () => {
      acceso({ puertas: [] });
      expect(screen.queryByText(puertas.o)).toBeNull();
      expect(screen.queryByText(puertas.queSaben)).toBeNull();
    });

    it('mientras se entra, por donde sea, no se puede empezar otra vez', () => {
      const alEntrar = acceso({ cargando: true });
      pulsar(puertas.conApple);
      pulsar(puertas.conGoogle);
      expect(alEntrar).not.toHaveBeenCalled();
    });

    it('y mientras contesta Apple, lo demás tampoco se toca', () => {
      acceso({ entrandoPor: 'apple' });
      for (const cual of [puertas.conApple, puertas.conGoogle, autenticacion.crearCuenta]) {
        expect(apagado(cual)).toBe(true);
      }
    });
  });

  describe('elegir la contraseña', () => {
    const montar = (props: Partial<Parameters<typeof PantallaElegirContrasena>[0]> = {}) => {
      const alElegir = jest.fn(async () => undefined);
      const alDejarlo = jest.fn();
      renderizar(
        <PantallaElegirContrasena
          puerta="google"
          correo={CORREO}
          alElegir={alElegir}
          alDejarlo={alDejarlo}
          {...props}
        />,
      );
      return { alElegir, alDejarlo };
    };
    const rellenar = () => {
      fireEvent.changeText(campo('Contraseña'), ESCRITA);
      fireEvent.press(screen.getByRole('checkbox', { name: autenticacion.yaLaGuarde }));
    };

    it('dice para qué es, con qué correo y que no se puede recuperar', () => {
      montar();
      expect(screen.getByText(/^Con Google entras\. Con esta contraseña se abre/)).toBeTruthy();
      expect(screen.getByText(new RegExp(CORREO))).toBeTruthy();
      expect(screen.getByText(autenticacion.nadieTexto)).toBeTruthy();
      expect(screen.queryByText(puertas.elegir.correoDeApple)).toBeNull();
    });

    it('aquí también se crea la cuenta: hay que aceptarlo, y se puede leer', async () => {
      const abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
      jest.replaceProperty(configuracion.legal, 'condiciones', 'https://ejemplo.invalid/uso');
      const { alElegir } = montar();
      await pulsarYEsperar(legal.condiciones.titulo);
      expect(abrir).toHaveBeenCalledWith('https://ejemplo.invalid/uso');

      rellenar();
      await pulsarYEsperar(autenticacion.crearCuenta);
      expect(screen.getByText(legal.faltaAceptar)).toBeTruthy();
      expect(alElegir).not.toHaveBeenCalled();
      fireEvent.press(screen.getByRole('checkbox', { name: legal.condiciones.acepto }));
      await pulsarYEsperar(autenticacion.crearCuenta);
      expect(alElegir).toHaveBeenCalledTimes(1);
      jest.restoreAllMocks();
    });

    it('si el correo lo ha hecho Apple, avisa de que hay que apuntarlo', () => {
      montar({ puerta: 'apple', correo: 'abc123@privaterelay.appleid.com' });
      expect(screen.getByText(/^Con Apple entras/)).toBeTruthy();
      expect(screen.getByText(puertas.elegir.correoDeApple)).toBeTruthy();
    });

    it('tiene las mismas reglas que al crear la cuenta con el correo', async () => {
      const { alElegir } = montar();
      fireEvent.changeText(campo('Contraseña'), 'corta');
      await pulsarYEsperar(autenticacion.crearCuenta);
      expect(
        screen.getByText(
          'Usa al menos 12 caracteres. Tres o cuatro palabras que recuerdes van bien.',
        ),
      ).toBeTruthy();
      expect(screen.getByText(autenticacion.faltaGuardarla)).toBeTruthy();

      fireEvent.changeText(campo('Contraseña'), ESCRITA);
      await pulsarYEsperar(autenticacion.crearCuenta);
      expect(alElegir).not.toHaveBeenCalled();

      fireEvent.press(screen.getByRole('checkbox', { name: autenticacion.yaLaGuarde }));
      await pulsarYEsperar(autenticacion.crearCuenta);
      expect(alElegir.mock.calls).toEqual([[ESCRITA]]);
    });

    it('mientras la crea no se puede dejar a medias', async () => {
      const { alDejarlo } = montar({ alElegir: () => new Promise(() => undefined) });
      rellenar();
      await pulsarYEsperar(autenticacion.crearCuenta);

      expect(screen.getByText(seguridad.generandoClaves)).toBeTruthy();
      pulsar(puertas.elegir.otraCuenta);
      pulsar(comun.volver);
      expect(alDejarlo).not.toHaveBeenCalled();
    });

    it('si falla lo dice, y lo escrito sigue ahí', async () => {
      montar({ alElegir: jest.fn().mockRejectedValue(new Error('falla con detalle')) });
      rellenar();
      await pulsarYEsperar(autenticacion.crearCuenta);

      expect(screen.getByText(errores.generico)).toBeTruthy();
      expect(campo('Contraseña').props.value).toBe(ESCRITA);
      expect(apagado(autenticacion.crearCuenta)).toBe(false);
    });
  });

  describe('escribir la que ya tenía', () => {
    const montar = (alAbrir: (contrasena: string) => Promise<void>) =>
      renderizar(
        <PantallaEscribirContrasena
          puerta="google"
          correo={CORREO}
          alAbrir={alAbrir}
          alNoRecordarla={jest.fn()}
          alDejarlo={jest.fn()}
        />,
      );

    it('la entrega tal como se escribió', async () => {
      const alAbrir = jest.fn(async () => undefined);
      montar(alAbrir);
      expect(apagado(seguridad.restaurar)).toBe(true);
      fireEvent.changeText(campo('Contraseña'), ` ${ESCRITA} `);
      await pulsarYEsperar(seguridad.restaurar);
      expect(alAbrir.mock.calls).toEqual([[` ${ESCRITA} `]]);
    });

    it('si falla lo dice ahí mismo, y deja corregirla', async () => {
      montar(jest.fn().mockRejectedValue(new Error('falla con detalle')));
      fireEvent.changeText(campo('Contraseña'), ESCRITA);
      await pulsarYEsperar(seguridad.restaurar);
      expect(screen.getByText(errores.generico)).toBeTruthy();
      expect(campo('Contraseña').props.value).toBe(ESCRITA);
    });

    it('mientras abre avisa de la espera y no deja hacer nada más', async () => {
      montar(() => new Promise(() => undefined));
      fireEvent.changeText(campo('Contraseña'), ESCRITA);
      await pulsarYEsperar(seguridad.restaurar);
      expect(screen.getByText(/Puede tardar un poco/)).toBeTruthy();
      expect(apagado(autenticacion.olvideContrasena)).toBe(true);
      expect(apagado(puertas.escribir.otraCuenta)).toBe(true);
    });
  });
});
