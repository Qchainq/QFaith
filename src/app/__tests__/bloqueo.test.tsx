// El bloqueo de punta a punta, con la aplicación de verdad.
//
// Solo se sustituye el servidor. Las claves, el cifrado, la base local, la
// navegación y las pantallas son las reales, porque el fallo que esto vigila
// fue precisamente que cada pieza funcionaba y nadie las había unido.
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as AutenticacionLocal from 'expo-local-authentication';
import * as AlmacenSeguro from 'expo-secure-store';
import { AppState, type AppStateStatus } from 'react-native';

import es from '@shared/i18n/locales/es.json';
import { guardarCuentaLocal } from '@shared/services/auth/cuentaLocal';
import {
  bloquear,
  estaDesbloqueada,
  inicializarCuenta,
  type SobreClavePersistido,
} from '@shared/services/keys/servicioClaves';
import { guardarAjustesBloqueo } from '@shared/services/seguridad/ajustesBloqueo';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { simularBotonAtras } from '@shared/testing/botonAtras';
import { renderizar } from '@shared/testing/renderizar';
import { llaveDePrueba } from '@shared/testing/llave';

import { Arranque } from '../Arranque';
import { abrir, crear, desbloquear, enInicio, escribir } from './laAppEntera';

const { diario, seguridad } = es;

const mockUsuario = { id: 'usuario-1', correo: 'ana@ejemplo.invalid' };
const mockServidor: { conectado: boolean; sobres: readonly SobreClavePersistido[] } = {
  conectado: true,
  sobres: [],
};

jest.mock('@shared/services/auth/servicioAutenticacion', () => ({
  sesionActual: async () => mockUsuario,
  comprobarSesion: async () =>
    mockServidor.conectado ? { tipo: 'vigente', usuario: mockUsuario } : { tipo: 'sinRespuesta' },
  tokenAcceso: async () => null,
  cerrarSesion: async () => undefined,
}));
jest.mock('@shared/services/supabase/repositorioClaves', () => ({
  subirSobresDeClave: async () => undefined,
  descargarMaterialCuenta: async () => {
    if (!mockServidor.conectado) {
      const { ErrorApp } = jest.requireActual('@shared/errores/erroresApp');
      throw new ErrorApp({
        codigo: 'SIN_CONEXION',
        categoria: 'conectividad',
        claveMensaje: 'errores.sinConexion',
        puedeReintentarse: true,
      });
    }
    return { sobresClaves: mockServidor.sobres, sobreRecuperacion: null };
  },
}));
jest.mock('@shared/services/supabase/repositorioDispositivos', () => ({
  ...jest.requireActual('@shared/services/supabase/repositorioDispositivos'),
  identificadorDeInstalacion: async () => 'instalacion-1',
  asegurarDispositivo: async () => ({ id: 'dispositivo-1', retirado: false }),
}));

const mockRetirarAvisos = jest.fn(async () => undefined);
jest.mock('@shared/services/notificaciones/notificacionesExpo', () => ({
  crearNotificacionesExpo: () => ({
    ...jest.requireActual('@shared/services/notificaciones/puertoNotificaciones')
      .notificacionesNoDisponibles,
    cancelarTodos: () => mockRetirarAvisos(),
  }),
}));

const oyentes = new Set<(estado: AppStateStatus) => void>();
const autenticar = jest.mocked(AutenticacionLocal.authenticateAsync);

beforeEach(async () => {
  (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen.clear();
  oyentes.clear();
  jest.mocked(AppState.addEventListener).mockImplementation((_tipo, oyente) => {
    oyentes.add(oyente);
    return { remove: () => oyentes.delete(oyente) };
  });
  // Los ajustes no llegan del servidor: vale la copia del dispositivo.
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('sin red'));

  const material = await inicializarCuenta({
    usuarioId: mockUsuario.id,
    llave: llaveDePrueba(),
  });
  mockServidor.conectado = true;
  mockServidor.sobres = material.sobresClaves;
  await guardarCuentaLocal({
    usuario: mockUsuario,
    dispositivoId: 'dispositivo-1',
    sobres: material.sobresClaves,
    sobrePorSubir: null,
    correoPorCambiar: null,
  });
  // Como si el proceso acabara de empezar: la maestra en el almacén seguro y
  // nada en memoria.
  bloquear();
  useEstadoSesion.setState({
    fase: 'comprobando',
    usuario: null,
    dispositivoId: null,
  });
});

afterEach(() => jest.restoreAllMocks());

async function salirYVolver(segundos: number): Promise<void> {
  const emitir = (estado: AppStateStatus): void => oyentes.forEach((oyente) => oyente(estado));
  await act(async () => emitir('background'));
  const despues = Date.now() + segundos * 1000;
  const reloj = jest.spyOn(Date, 'now').mockReturnValue(despues);
  await act(async () => emitir('active'));
  reloj.mockRestore();
}

async function abrirElDiarioYEscribir(texto: string): Promise<void> {
  await enInicio();
  await crear('diario');
  await escribir(diario.campoCuerpo, texto);
}

describe('al abrir la aplicación', () => {
  it('pide identificarse antes de abrir ninguna clave', async () => {
    renderizar(<Arranque />);

    expect(await screen.findByText(seguridad.bloqueado)).toBeTruthy();
    expect(estaDesbloqueada()).toBe(false);
    expect(screen.queryByTestId('contenido-privado', { includeHiddenElements: true })).toBeNull();
  });

  it('en un teléfono sin PIN ni huella no hay nada que pedir: entra directo', async () => {
    jest
      .mocked(AutenticacionLocal.getEnrolledLevelAsync)
      .mockResolvedValueOnce(AutenticacionLocal.SecurityLevel.NONE);
    renderizar(<Arranque />);

    expect(await enInicio()).toBeTruthy();
    expect(autenticar).not.toHaveBeenCalled();
  });

  it('entra al identificarse', async () => {
    renderizar(<Arranque />);
    await screen.findByText(seguridad.bloqueado);

    await desbloquear();

    expect(await enInicio()).toBeTruthy();
    expect(estaDesbloqueada()).toBe(true);
  });

  it('si la clave ya no está en el teléfono, pide la contraseña y no encierra a nadie', async () => {
    (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen.delete(
      `qfaith.clave_maestra.${mockUsuario.id}`,
    );
    renderizar(<Arranque />);
    await screen.findByText(seguridad.bloqueado);

    await desbloquear();

    expect(await screen.findByText(/para abrir tu contenido en este teléfono/)).toBeTruthy();
    expect(screen.getByLabelText('Correo electrónico').props.value).toBe(mockUsuario.correo);
    expect(estaDesbloqueada()).toBe(false);
  });

  it('con todo apagado entra directo', async () => {
    await guardarAjustesBloqueo(mockUsuario.id, { pedirAlAbrir: false, segundosDeEspera: 0 });
    renderizar(<Arranque />);

    expect(await enInicio()).toBeTruthy();
    expect(autenticar).not.toHaveBeenCalled();
  });
});

describe('tras un rato fuera', () => {
  it('oculta lo que se escribía, y al volver sin red sigue ahí y se puede guardar', async () => {
    renderizar(<Arranque />);
    await screen.findByText(seguridad.bloqueado);
    await desbloquear();
    await abrirElDiarioYEscribir('Hoy he dado gracias');

    mockServidor.conectado = false;
    await salirYVolver(61);

    expect(screen.getByText(seguridad.bloqueado)).toBeTruthy();
    expect(screen.queryByDisplayValue('Hoy he dado gracias')).toBeNull();
    expect(estaDesbloqueada()).toBe(false);

    await desbloquear();

    expect(await screen.findByDisplayValue('Hoy he dado gracias')).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText(diario.campoTitulo), 'Un buen día');
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    // De vuelta en Inicio. Se cifró y se volvió a descifrar tras reabrir.
    await enInicio();
    await abrir('diario');
    expect(await screen.findByText(/Un buen día/)).toBeTruthy();
  });

  it('una lectura hecha sin claves no deja el diario dado por perdido', async () => {
    let consultas: QueryClient | undefined;
    const Sonda = () => {
      consultas = useQueryClient();
      return null;
    };
    renderizar(
      <>
        <Sonda />
        <Arranque />
      </>,
    );
    await screen.findByText(seguridad.bloqueado);
    await desbloquear();
    await abrirElDiarioYEscribir('Hoy he dado gracias');
    fireEvent.changeText(screen.getByLabelText(diario.campoTitulo), 'Un buen día');
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await enInicio();
    await abrir('diario');
    await screen.findByText(/Un buen día/);

    await salirYVolver(61);
    await act(async () => consultas?.invalidateQueries());
    await desbloquear();

    expect(await screen.findByText(/Un buen día/)).toBeTruthy();
  });

  it('si ya no hay con qué abrirla, no queda nada de quien estaba', async () => {
    let consultas: QueryClient | undefined;
    const Sonda = () => {
      consultas = useQueryClient();
      return null;
    };
    const leido = () =>
      (consultas?.getQueryCache().getAll() ?? []).flatMap(({ state }) =>
        state.data === undefined ? [] : [JSON.stringify(state.data)],
      );
    renderizar(
      <>
        <Sonda />
        <Arranque />
      </>,
    );
    await screen.findByText(seguridad.bloqueado);
    await desbloquear();
    await abrirElDiarioYEscribir('Hoy he dado gracias');
    fireEvent.changeText(screen.getByLabelText(diario.campoTitulo), 'Un buen día');
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await enInicio();
    await abrir('diario');
    await screen.findByText(/Un buen día/);
    expect(leido().join()).toContain('Un buen día');
    mockRetirarAvisos.mockClear();

    await salirYVolver(61);
    (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen.delete(
      `qfaith.clave_maestra.${mockUsuario.id}`,
    );
    await desbloquear();

    // Se pide la contraseña, y puede que quien la escriba sea otra persona.
    expect(await screen.findByText(/para abrir tu contenido en este teléfono/)).toBeTruthy();
    expect(leido()).toEqual([]);
    expect(mockRetirarAvisos).toHaveBeenCalled();
    expect(useEstadoSesion.getState().usuario).toBeNull();
  });

  it('quien no se identifica no ve nada', async () => {
    renderizar(<Arranque />);
    await screen.findByText(seguridad.bloqueado);
    await desbloquear();
    await enInicio();
    await salirYVolver(61);

    autenticar.mockResolvedValueOnce({ success: false, error: 'user_cancel' });
    await desbloquear();

    expect(await screen.findByText(/No hemos podido confirmar/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: es.inicio.abrirPerfil })).toBeNull();
    expect(estaDesbloqueada()).toBe(false);
  });

  it('«atrás» con la pregunta de cerrar sesión delante la quita, y otra vez sale', async () => {
    const atras = simularBotonAtras();
    renderizar(<Arranque />);
    await screen.findByText(seguridad.bloqueado);
    await desbloquear();
    await enInicio();
    await salirYVolver(61);
    fireEvent.press(screen.getByRole('button', { name: es.perfil.cerrarSesion }));

    await atras.pulsar();
    expect(await screen.findByText(seguridad.bloqueado)).toBeTruthy();
    expect(atras.salirDeLaAplicacion).not.toHaveBeenCalled();
    await atras.pulsar();
    expect(atras.salirDeLaAplicacion).toHaveBeenCalledTimes(1);
  });

  it('cerrar sesión desde el bloqueo desmonta el contenido', async () => {
    renderizar(<Arranque />);
    await screen.findByText(seguridad.bloqueado);
    await desbloquear();
    await enInicio();
    await salirYVolver(61);

    fireEvent.press(screen.getByRole('button', { name: 'Cerrar sesión' }));
    fireEvent.press(screen.getByRole('button', { name: 'Sí, cerrar sesión' }));

    await waitFor(() => expect(useEstadoSesion.getState().fase).toBe('sinSesion'));
    expect(screen.queryByTestId('contenido-privado', { includeHiddenElements: true })).toBeNull();
  });
});
