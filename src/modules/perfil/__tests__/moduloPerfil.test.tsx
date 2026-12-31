// Recorrido del módulo de Perfil por pantalla.
//
// El repositorio se inyecta en memoria: aquí se comprueba que las pantallas,
// los hooks y los casos de uso encajan, no que PostgREST funcione.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as AlmacenSeguro from 'expo-secure-store';
import type { ReactNode } from 'react';
import { Linking } from 'react-native';

import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { Texto } from '@shared/components/Texto';
import { configuracion } from '@shared/constants/configuracion';
import { ErrorApp } from '@shared/errores/erroresApp';
import es from '@shared/i18n/locales/es.json';
import { momentoDelDia } from '@shared/i18n/momentoDelDia';
import { analiticaNoDisponible } from '@shared/services/analitica/puertoAnalitica';
import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import type {
  FilaAjustes,
  FilaDispositivo,
  FilaEliminacion,
  FilaPerfil,
  RepositorioPerfil,
} from '@shared/services/supabase/repositorioPerfil';
import { pagosNoDisponibles } from '@shared/services/suscripcion/puertoPagos';
import * as suscripciones from '@shared/services/suscripcion/repositorioSuscripcion';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { ACCIONES_DEL_PERFIL } from '@shared/testing/accionesDelPerfil';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { renderizar } from '@shared/testing/renderizar';

import { useAjustes, useCopiaEnLaNube } from '../hooks/usePerfil';
import { usePropsDeAjustes } from '../hooks/usePropsDeAjustes';
import type { Perfil } from '../models/perfil';
import { AvisosContenedor } from '../screens/AvisosContenedor';
import { PantallaEditarPerfil } from '../screens/PantallaEditarPerfil';
import { PerfilContenedor, type PropsPerfilContenedor } from '../screens/PerfilContenedor';
import { aPerfil } from '../use-cases/gestionPerfil';

const AHORA = new Date('2026-08-03T00:00:00.000Z');

let perfil: FilaPerfil;
let ajustes: FilaAjustes;
let dispositivos: FilaDispositivo[];
let pendiente: FilaEliminacion | null;
/** Sin ella, el servidor no contesta a nada. */
let red: boolean;
// El prefijo `mock` es lo que permite a Jest referenciarla desde la fábrica
// del módulo simulado.
let mockSePuedePedir: boolean;
let mockSeIdentifica: boolean;

const sinRed = () => Promise.reject(new Error('sin red'));

function repositorio(): RepositorioPerfil {
  return {
    leerPerfil: async () => (red ? perfil : sinRed()),
    guardarPerfil: async (_usuarioId, cambios) => {
      if (!red) return sinRed();
      perfil = { ...perfil, ...(cambios as Partial<FilaPerfil>) };
      return perfil;
    },
    leerAjustes: async () => (red ? ajustes : sinRed()),
    guardarAjustes: async (_usuarioId, cambios) => {
      if (!red) return sinRed();
      // El caso de uso comprueba la biometría antes de llegar aquí; este
      // repositorio solo guarda lo que le mandan.
      ajustes = { ...ajustes, ...(cambios as Partial<FilaAjustes>) };
      return ajustes;
    },
    listarDispositivos: async () => (red ? dispositivos : sinRed()),
    revocarDispositivo: async ({ dispositivoId }) => {
      if (!red) return sinRed();
      dispositivos = dispositivos.map((dispositivo) =>
        dispositivo.id === dispositivoId
          ? { ...dispositivo, status: 'revoked', revoked_at: AHORA.toISOString() }
          : dispositivo,
      );
      return dispositivos.find((dispositivo) => dispositivo.id === dispositivoId) ?? null;
    },
    solicitarEliminacion: async ({ diasDeGracia }) => {
      pendiente = {
        id: 'solicitud-1',
        requested_at: AHORA.toISOString(),
        scheduled_for: new Date(AHORA.getTime() + diasDeGracia * 86_400_000).toISOString(),
        status: 'pendiente',
      };
      return pendiente;
    },
    eliminacionPendiente: async () => pendiente,
    cancelarEliminacion: async () => {
      const anterior = pendiente;
      pendiente = null;
      return anterior === null ? null : { ...anterior, status: 'cancelada' };
    },
  };
}

jest.mock('@shared/services/keys/almacenSeguro', () => ({
  sePuedePedirIdentificarse: async () => mockSePuedePedir,
  pedirDesbloqueoBiometrico: async () => mockSeIdentifica,
}));

/** Lo que un lector de pantalla dice de una fila, además de su nombre. */
const pista = async (name: string) =>
  (await screen.findByRole('button', { name })).props.accessibilityHint as string;

beforeEach(() => {
  (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen.clear();
  red = true;
  perfil = {
    id: 'usuario-1',
    display_name: 'Ana',
    language_code: 'es',
    timezone: 'Europe/Madrid',
    country_code: 'ES',
    birth_year: 1990,
    onboarding_completed: true,
  };
  ajustes = {
    user_id: 'usuario-1',
    theme: 'system',
    notifications_enabled: true,
    analytics_enabled: false,
    biometric_lock_enabled: false,
    auto_lock_seconds: 60,
    cloud_backup_enabled: true,
    wifi_only_downloads: false,
    notification_detail: 'generico',
    quiet_from_minute: 1320,
    quiet_to_minute: 420,
    max_spiritual_per_day: 3,
    max_summaries_per_day: 1,
    max_promotional_per_week: 1,
    promotional_consent: false,
    muted_notification_categories: '',
    font_scale: 1,
  };
  dispositivos = [
    {
      id: 'dispositivo-1',
      device_name: 'Móvil de Ana',
      platform: 'ios',
      status: 'active',
      last_seen_at: '2026-08-01T10:00:00.000Z',
      revoked_at: null,
    },
    {
      id: 'dispositivo-2',
      device_name: 'Tablet vieja',
      platform: 'android',
      status: 'active',
      last_seen_at: '2026-05-01T10:00:00.000Z',
      revoked_at: null,
    },
  ];
  pendiente = null;
  mockSePuedePedir = true;
  mockSeIdentifica = true;
  telefono = puertoDePrueba();
  sincronizacion = crearSincronizacionDePrueba({
    usuarioId: 'usuario-1',
    remoto: crearServidorEnMemoria(),
  });

  useEstadoSesion
    .getState()
    .abrirSesion({ id: 'usuario-1', correo: 'ana@ejemplo.invalid' }, 'dispositivo-1');
});

afterAll(() => {
  useEstadoSesion.getState().cerrarSesion();
});

const alCambiarContrasena = jest.fn(async () => 'hecho' as const);

const alAbrirProgreso = jest.fn();
let telefono: ReturnType<typeof puertoDePrueba>;
let sincronizacion: Sincronizacion;

const conLoDemas = (nodo: ReactNode) => (
  <ProveedorSincronizacion
    usuarioId="usuario-1"
    dispositivoId="dispositivo-1"
    construir={async () => sincronizacion}
    sincronizarEnSegundoPlano={false}
  >
    <ProveedorNotificaciones servicio={crearServicioNotificaciones(telefono.puerto)}>
      {nodo}
    </ProveedorNotificaciones>
  </ProveedorSincronizacion>
);

const montar = (
  alCerrarSesion?: (quitarLaClave: boolean) => Promise<void>,
  repo: RepositorioPerfil = repositorio(),
  conectado: Pick<
    PropsPerfilContenedor,
    'pagos' | 'analitica' | 'alAbrirMiProceso' | 'alAbrirMiInicio'
  > = {},
) =>
  renderizar(
    conLoDemas(
      <PerfilContenedor
        repositorio={repo}
        ahora={AHORA}
        {...ACCIONES_DEL_PERFIL}
        alCambiarContrasena={alCambiarContrasena}
        alAbrirProgreso={alAbrirProgreso}
        {...(alCerrarSesion === undefined ? {} : { alCerrarSesion })}
        {...conectado}
      />,
    ),
  );

const pulsar = async (name: string | RegExp): Promise<void> => {
  const uno = await screen.findByRole('button', { name });
  await act(async () => void fireEvent.press(uno));
};
const ir = async (...por: string[]): Promise<void> => {
  for (const cual of por) await pulsar(cual);
};
const elegir = async (name: string): Promise<void> => {
  const uno = await screen.findByRole('radio', { name });
  await act(async () => void fireEvent.press(uno));
};
const interruptor = (name: string) => screen.findByRole('switch', { name });
const cambiar = async (name: string, valor: boolean): Promise<void> => {
  const uno = await interruptor(name);
  await act(async () => void fireEvent(uno, 'valueChange', valor));
};

describe('portada', () => {
  it('muestra el nombre y el correo de la cuenta', async () => {
    montar();

    expect(await screen.findByText('Ana')).toBeTruthy();
    expect(screen.getByText('ana@ejemplo.invalid')).toBeTruthy();
  });

  it('de un vistazo dice cómo está lo suyo', async () => {
    montar();
    expect(await pista('Papelera')).toBe('Vacía');
    expect(await pista(es.progreso.titulo)).toBeTruthy();
    await pulsar(es.progreso.titulo);
    expect(alAbrirProgreso).toHaveBeenCalledTimes(1);
  });

  it('«Mi proceso» está a mano, sin decir si se tiene o no', async () => {
    const alAbrirMiProceso = jest.fn();
    montar(undefined, undefined, { alAbrirMiProceso });
    await pulsar(es.miProceso.titulo);
    expect(alAbrirMiProceso).toHaveBeenCalledTimes(1);
  });

  it('desde aquí se cambia cómo acompaña Inicio, y sin a dónde ir no hay puerta', async () => {
    const alAbrirMiInicio = jest.fn();
    const { unmount } = montar(undefined, undefined, { alAbrirMiInicio });
    expect(await pista(es.miInicio.titulo)).toBe(es.perfil.detalles.miInicio);
    await pulsar(es.miInicio.titulo);
    expect(alAbrirMiInicio).toHaveBeenCalledTimes(1);
    unmount();
    montar();
    await screen.findByRole('button', { name: es.progreso.titulo });
    expect(screen.queryByRole('button', { name: es.miInicio.titulo })).toBeNull();
  });

  it('sin tienda conectada la suscripción no se nombra, ni se pregunta por ella', async () => {
    const actual = jest.fn(async () => null);
    const repositorioSuyo = jest
      .spyOn(suscripciones, 'crearRepositorioSuscripcion')
      .mockReturnValue({ actual });
    const sinTienda = montar();
    expect(await pista('Papelera')).toBe('Vacía');
    expect(screen.queryByText(es.suscripcion.titulo)).toBeNull();
    expect(actual).not.toHaveBeenCalled();
    sinTienda.unmount();

    montar(undefined, repositorio(), { pagos: { ...pagosNoDisponibles, disponible: true } });
    await waitFor(() => expect(actual).toHaveBeenCalled());
    repositorioSuyo.mockRestore();
  });

  it('con una, aparece y se abre', async () => {
    montar(undefined, repositorio(), { pagos: { ...pagosNoDisponibles, disponible: true } });
    expect(await pista(es.suscripcion.titulo)).toBe(es.suscripcion.breve.sinSaber);
    await pulsar(es.suscripcion.titulo);
    expect(await screen.findByRole('header', { name: es.suscripcion.titulo })).toBeTruthy();
  });

  it('se puede cambiar la contraseña y volver', async () => {
    montar();
    await ir('Tu cuenta', 'Contraseña');
    fireEvent.changeText(screen.getByLabelText('Contraseña actual'), 'lámpara violín montaña');
    fireEvent.changeText(screen.getByLabelText('Contraseña nueva'), 'puente cometa naranja');
    await pulsar('Cambiar contraseña');
    expect(await screen.findByText('Tu contraseña ya es la nueva.')).toBeTruthy();
    expect(alCambiarContrasena).toHaveBeenCalledWith({
      actual: 'lámpara violín montaña',
      nueva: 'puente cometa naranja',
    });
    await pulsar('Listo');
    // Se vuelve a donde se estaba, y no a la portada.
    expect(await screen.findByRole('header', { name: 'Tu cuenta' })).toBeTruthy();
    await pulsar('Volver');
    expect(await screen.findByText('Ana')).toBeTruthy();
  });

  it('se puede cambiar el correo y volver', async () => {
    montar();
    await ir('Tu cuenta', 'Correo');
    expect(await screen.findByText('Ahora entras con ana@ejemplo.invalid.')).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('Correo nuevo'), 'otra@ejemplo.invalid');
    fireEvent.changeText(screen.getByLabelText('Contraseña actual'), 'lámpara violín montaña');
    await pulsar('Enviar código');
    expect(await screen.findByText(/llegará un código a otra@ejemplo.invalid/)).toBeTruthy();
    await pulsar('Volver');
    expect(await screen.findByRole('header', { name: 'Tu cuenta' })).toBeTruthy();
  });

  it('se llega a la ayuda, y se vuelve', async () => {
    montar();
    fireEvent.press(await screen.findByRole('button', { name: 'Ayuda' }));
    expect(await screen.findByText('¿Quién puede leer lo que escribo?')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(await screen.findByText('Ana')).toBeTruthy();
  });

  it('antes de cerrar la sesión dice qué pasa con lo escrito, y se puede uno arrepentir', async () => {
    const cerrar = jest.fn(async () => undefined);
    montar(cerrar);
    await ir('Tu cuenta', 'Cerrar sesión');
    expect(await screen.findByText(/sigue guardado y cifrado en este teléfono/)).toBeTruthy();
    await pulsar('Cerrar');
    expect(screen.queryByText(/sigue guardado y cifrado en este teléfono/)).toBeNull();
    expect(cerrar).not.toHaveBeenCalled();

    await pulsar('Cerrar sesión');
    const [, siCerrar] = [...(await screen.findAllByRole('button', { name: 'Cerrar sesión' }))];
    await act(async () => void fireEvent.press(siCerrar!));
    // La pantalla no descarta claves por su cuenta: eso vive en el arranque.
    expect(cerrar.mock.calls).toEqual([[false]]);
  });

  it('en un teléfono prestado se puede no dejar la clave; si aún hace falta, se dice', async () => {
    const cerrar = jest.fn<Promise<void>, [boolean]>().mockRejectedValueOnce(
      new ErrorApp({
        codigo: 'CLAVE_NECESARIA',
        categoria: 'autenticacion',
        claveMensaje: 'errores.cuenta.claveNecesaria',
        puedeReintentarse: false,
      }),
    );
    montar(cerrar);
    await ir('Tu cuenta', 'Cerrar sesión');
    await cambiar('Quitar mi clave de aquí', true);
    const cerrarla = async () => {
      const botones = await screen.findAllByRole('button', { name: 'Cerrar sesión' });
      await act(async () => void fireEvent.press(botones.at(-1)!));
    };

    await cerrarla();
    expect(await screen.findByText(/No hemos cerrado la sesión/)).toBeTruthy();
    await cerrarla();
    expect(screen.queryByText(/No hemos cerrado la sesión/)).toBeNull();
    expect(cerrar.mock.calls).toEqual([[true], [true]]);
  });
});

describe('editar el perfil', () => {
  it('guarda el nombre nuevo y vuelve a la portada', async () => {
    montar();

    fireEvent.press(await screen.findByRole('button', { name: 'Editar perfil' }));
    fireEvent.changeText(
      await screen.findByLabelText('¿Cómo quieres que te llamemos?'),
      'Ana María',
    );
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('Ana María')).toBeTruthy();
    await waitFor(() => expect(perfil.display_name).toBe('Ana María'));
  });

  it('el país se busca por su nombre, sin acentos, y se guarda su código', async () => {
    montar();
    await ir('Editar perfil', 'País: España');
    const elegido = () => screen.getByRole('button', { name: 'España' }).props.accessibilityState;
    expect(elegido()).toMatchObject({ selected: true });
    fireEvent.changeText(screen.getByLabelText('Buscar un país'), 'mexic');
    expect(screen.queryByRole('button', { name: 'España' })).toBeNull();
    await pulsar('México');
    expect(await screen.findByRole('button', { name: 'País: México' })).toBeTruthy();
    await pulsar('Guardar');
    await waitFor(() => expect(perfil.country_code).toBe('MX'));
  });

  it('se puede no decir, y si ninguno se llama así, se dice', async () => {
    montar();
    await ir('Editar perfil', 'País: España');
    fireEvent.changeText(screen.getByLabelText('Buscar un país'), 'narnia');
    expect(screen.getByText('Ninguno se llama así.')).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('Buscar un país'), '');
    await pulsar('Prefiero no decirlo');
    await pulsar('Guardar');
    await waitFor(() => expect(perfil.country_code).toBeNull());
  });

  it.each(['1050', '19o0', '19.5'])('%s no es un año: no se guarda, y se explica', async (ano) => {
    montar();
    await pulsar('Editar perfil');
    fireEvent.changeText(screen.getByLabelText('Año de nacimiento'), ano);
    await pulsar('Guardar');
    expect(await screen.findByText('Ese año no parece correcto.')).toBeTruthy();
    expect(perfil.birth_year).toBe(1990);
  });
});

/** La opción que el lector de pantalla anuncia como elegida. */
const elegida = async (name: string) =>
  waitFor(() =>
    expect(screen.getByRole('radio', { name }).props.accessibilityState).toMatchObject({
      checked: true,
    }),
  );

describe('configuración', () => {
  it('cambiar el tema se guarda', async () => {
    montar();
    await pulsar('Configuración');
    await elegida('Del sistema');
    await elegir('Claro');

    await elegida('Claro');
    await waitFor(() => expect(ajustes.theme).toBe('light'));
  });

  it('antes de entrar en cada una ya dice cómo está', async () => {
    ajustes = { ...ajustes, max_spiritual_per_day: 1, auto_lock_seconds: 0 };
    montar();
    await pulsar('Configuración');
    expect(await pista('Avisos')).toBe('Uno al día y silencio de noche');
    expect(await pista('Bloqueo')).toBe('Apagado');
    expect(await pista('Copia y datos')).toBe('Copia cifrada encendida');

    await pulsar('Bloqueo');
    await elegir('5 minutos');
    await cambiar('Rostro o huella', true);
    await pulsar('Volver');
    expect(await pista('Bloqueo')).toBe('Al abrir, y tras 5 minutos sin usarla');
  });

  it('sin copia en la nube se dice qué supone, y lo de la wifi sigue: vale para las descargas', async () => {
    montar();
    await ir('Configuración', 'Copia y datos');
    await cambiar('Usar solo wifi', true);
    await waitFor(async () => expect((await interruptor('Usar solo wifi')).props.value).toBe(true));
    expect(screen.queryByText(/no se podrá recuperar/)).toBeNull();

    await cambiar('Copia cifrada', false);
    expect(await screen.findByText(/no se podrá recuperar/)).toBeTruthy();
    expect((await interruptor('Usar solo wifi')).props.value).toBe(true);
  });

  it('sin a dónde enviarlas no se pregunta por las estadísticas, y lo elegido no se toca', async () => {
    ajustes = { ...ajustes, analytics_enabled: true };
    montar();
    await ir('Configuración', 'Copia y datos');
    await cambiar('Usar solo wifi', true);
    await waitFor(() => expect(ajustes.wifi_only_downloads).toBe(true));

    expect(screen.queryByText('Estadísticas anónimas')).toBeNull();
    expect(ajustes.analytics_enabled).toBe(true);
  });

  it('con destino, aparecen apagadas y dicen que no incluyen lo que escribes', async () => {
    montar(undefined, repositorio(), {
      analitica: { ...analiticaNoDisponible, disponible: true },
    });
    await ir('Configuración', 'Copia y datos');

    expect((await interruptor('Estadísticas anónimas')).props.value).toBe(false);
    expect(screen.getByText(/Nunca incluyen nada de lo que escribes/)).toBeTruthy();
  });

  it('los ajustes de aviso solo aparecen si las notificaciones están encendidas', async () => {
    // Seis controles que no hacen nada es de las formas más rápidas de que
    // alguien deje de fiarse de una pantalla de ajustes.
    montar();
    await ir('Configuración', 'Avisos');
    expect(await interruptor('Decir de qué es')).toBeTruthy();

    await cambiar('Recordatorios y avisos', false);
    await esperarQueSeVaya(() => screen.queryByRole('switch', { name: 'Decir de qué es' }));
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('se ve cómo queda el aviso, y nunca con lo que se ha escrito', async () => {
    montar();
    await ir('Configuración', 'Avisos');
    const { visible } = es.notificaciones;
    const seVe = (titulo: string, cuerpo: string) => screen.findByLabelText(`${titulo}. ${cuerpo}`);

    // Privacidad por defecto: al principio no dice ni de qué es.
    expect((await interruptor('Decir de qué es')).props.value).toBe(false);
    expect(screen.getByText('Nunca lo que escribes')).toBeTruthy();
    expect(
      await seVe(visible.generico[momentoDelDia(new Date())], visible.generico.cuerpo),
    ).toBeTruthy();
    await cambiar('Decir de qué es', true);
    expect(await seVe(visible.agenda.titulo, visible.agenda.cuerpo)).toBeTruthy();
  });

  it('se puede hacer llegar uno, y sale como se ha elegido', async () => {
    montar();
    await ir('Configuración', 'Avisos');
    await cambiar('Decir de qué es', true);
    await waitFor(async () =>
      expect((await interruptor('Decir de qué es')).props.value).toBe(true),
    );
    await pulsar(es.perfil.ajustes.probar);

    expect(await screen.findByText(es.perfil.ajustes.probando)).toBeTruthy();
    expect(telefono.deMuestra.map(({ claveTitulo }) => claveTitulo)).toEqual([
      'notificaciones.visible.agenda.titulo',
    ]);
  });

  it('si no se pudo pedir, se dice', async () => {
    montar();
    jest.spyOn(telefono.puerto, 'probar').mockRejectedValue(new Error('no hay sistema'));
    await ir('Configuración', 'Avisos');
    await pulsar(es.perfil.ajustes.probar);

    expect(await screen.findByText(es.perfil.ajustes.probarFallo)).toBeTruthy();
    expect(screen.queryByText(es.perfil.ajustes.probando)).toBeNull();
  });

  it('si el teléfono no los permite, se dice dónde se arregla, y no se ofrece probar', async () => {
    telefono.telefono.permiso = 'denegado';
    const abrir = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    montar();
    await ir('Configuración', 'Avisos');
    expect(await screen.findByText(es.recordatorio.situacion.denegado)).toBeTruthy();
    expect(screen.queryByText(es.perfil.ajustes.probar)).toBeNull();
    await pulsar(es.recordatorio.abrirAjustes);
    expect(abrir).toHaveBeenCalledTimes(1);
    abrir.mockRestore();
  });

  it('si nunca se le ha preguntado, se pregunta desde aquí y la nota se va', async () => {
    telefono.telefono.permiso = 'sinDecidir';
    montar();
    await ir('Configuración', 'Avisos');
    expect(await screen.findByText(es.recordatorio.situacion.sinPreguntar)).toBeTruthy();
    await pulsar(es.recordatorio.permitir);
    await esperarQueSeVaya(() => screen.queryByText(es.recordatorio.situacion.sinPreguntar));
    expect(screen.queryByText(es.recordatorio.situacion.denegado)).toBeNull();
  });

  it('el horario de silencio se puede cambiar y se guarda', async () => {
    montar();
    await ir('Configuración', 'Avisos');
    await elegida('Sin avisos desde 22:00');
    await elegir('Sin avisos desde 23:00');

    await elegida('Sin avisos desde 23:00');
    expect(screen.getByText('De 23:00 a 07:00 no sonará ninguno.')).toBeTruthy();
    await waitFor(() => expect(ajustes.quiet_from_minute).toBe(1380));
  });

  it('se elige también cuándo vuelven a sonar, para quien ora temprano', async () => {
    montar();
    await ir('Configuración', 'Avisos');
    await elegida('Vuelven a sonar a las 07:00');
    await elegir('Vuelven a sonar a las 05:00');

    await elegida('Vuelven a sonar a las 05:00');
    expect(screen.getByText('De 22:00 a 05:00 no sonará ninguno.')).toBeTruthy();
    await waitFor(() => expect(ajustes.quiet_to_minute).toBe(300));
  });

  it('viniendo de un aviso que no sonará, lo primero son las horas, y no de qué se avisa', async () => {
    const { silencio, tipos } = es.perfil.ajustes;
    const enQueOrden = async (): Promise<string[]> => {
      await screen.findByText(silencio);
      const todo = JSON.stringify(screen.toJSON());
      return [silencio, tipos.titulo].sort((uno, otro) => todo.indexOf(uno) - todo.indexOf(otro));
    };
    const DesdeUnFormulario = () => (
      <AvisosContenedor
        {...usePropsDeAjustes(repositorio()).props}
        primeroLasHoras
        alVolver={jest.fn()}
      />
    );
    const { unmount } = renderizar(conLoDemas(<DesdeUnFormulario />));
    expect(await enQueOrden()).toEqual([silencio, tipos.titulo]);
    unmount();

    montar();
    await ir('Configuración', 'Avisos');
    expect(await enQueOrden()).toEqual([tipos.titulo, silencio]);
  });

  it('se puede quedar sin horas de silencio, y volver a tenerlas', async () => {
    montar();
    await ir('Configuración', 'Avisos');
    const { silencio, silencioNinguno } = es.perfil.ajustes;
    await elegida('Sin avisos desde 22:00');
    await elegir('Sin avisos desde 23:00');
    await elegida('Sin avisos desde 23:00');
    await elegir('Vuelven a sonar a las 05:00');
    await elegida('Vuelven a sonar a las 05:00');
    await cambiar(silencio, false);

    expect(await screen.findByText(silencioNinguno)).toBeTruthy();
    // Sin ellas no hay horas que elegir.
    expect(screen.queryByText(es.perfil.ajustes.silencioDesde)).toBeNull();
    await waitFor(() => expect(ajustes.quiet_from_minute).toBe(ajustes.quiet_to_minute));

    // Y vuelven las que tenía, no las de fábrica.
    await cambiar(silencio, true);
    await elegida('Sin avisos desde 23:00');
    await elegida('Vuelven a sonar a las 05:00');
  });

  it('con las quitadas otro día, se vuelve a la hora de empezar que tenía', async () => {
    Object.assign(ajustes, { quiet_from_minute: 1260, quiet_to_minute: 1260 });
    montar();
    await ir('Configuración', 'Avisos');
    await cambiar(es.perfil.ajustes.silencio, true);
    await elegida('Sin avisos desde 21:00');
    await elegida('Vuelven a sonar a las 07:00');
  });

  it('el techo diario se puede bajar, incluso hasta ninguno', async () => {
    // Cero es una elección legítima: «no quiero ninguno de estos». Que exista
    // como opción es lo que hace que el resto no se sienta impuesto.
    montar();
    await ir('Configuración', 'Avisos');
    await elegida('3');
    await elegir('Ninguno');

    await elegida('Ninguno');
  });

  it('cada tipo de aviso se apaga y se enciende por su cuenta', async () => {
    montar();
    await ir('Configuración', 'Avisos');
    const { habito, oracion } = es.perfil.ajustes.tipos;
    expect((await interruptor(habito.nombre)).props.value).toBe(true);

    await cambiar(habito.nombre, false);
    await cambiar(oracion.nombre, false);
    await waitFor(() => expect(ajustes.muted_notification_categories).toBe('habito,oracion'));
    expect((await interruptor('Agenda')).props.value).toBe(true);

    await cambiar(habito.nombre, true);
    await waitFor(() => expect(ajustes.muted_notification_categories).toBe('oracion'));
    expect((await interruptor(habito.nombre)).props.value).toBe(true);
    expect((await interruptor(oracion.nombre)).props.value).toBe(false);
  });

  it('solo se ofrece lo que hace algo: lo que nadie avisa todavía no tiene interruptor', async () => {
    montar();
    await ir('Configuración', 'Avisos');

    await interruptor('Recordatorios y avisos');
    const nombres = screen
      .getAllByRole('switch')
      .map(({ props }) => props.accessibilityLabel as string);
    expect(nombres).toEqual([
      'Recordatorios y avisos',
      'Decir de qué es',
      'Agenda',
      'Finanzas',
      'Hábitos',
      'Lectura',
      'Oración',
      'Sermones',
      'Horas sin avisos',
    ]);
  });

  it('en un teléfono sin nada con que identificarse, el interruptor no se queda encendido en falso', async () => {
    // Con un plazo puesto, que es lo de partida: los ajustes dicen que se bloquea y no puede.
    mockSePuedePedir = false;
    montar();
    await pulsar('Configuración');
    await waitFor(async () => expect(await pista('Bloqueo')).toBe('Apagado'));
    await pulsar('Bloqueo');
    expect(await screen.findByText(es.perfil.bloqueo.sinCodigo.titulo)).toBeTruthy();
    // Un plazo que no va a cumplirse no se ofrece.
    expect(screen.queryByRole('radio')).toBeNull();
    await cambiar('Rostro o huella', true);

    const fallo = es.perfil.errores.sinConQueIdentificarse;
    expect(await screen.findByText(fallo)).toBeTruthy();
    expect((await interruptor('Rostro o huella')).props.value).toBe(false);
    // Y al salir de ahí no se queda esperando.
    await pulsar('Volver');
    expect(screen.queryByText(fallo)).toBeNull();
  });

  it('de partida dice la verdad: con un plazo puesto se pide también al abrir', async () => {
    montar();
    await pulsar('Configuración');
    expect((await screen.findByRole('button', { name: 'Bloqueo' })).props.accessibilityHint).toBe(
      'Al abrir, y tras 1 minuto sin usarla',
    );
    await pulsar('Bloqueo');
    expect((await interruptor('Rostro o huella')).props.value).toBe(true);
  });

  it('no cerrarse por inactividad no es abrirse sin preguntar', async () => {
    montar();
    await ir('Configuración', 'Bloqueo');
    await elegir('No bloquear por inactividad');

    // Se espera al efecto: mirar el fotograma siguiente comprobaría el estado
    // anterior a la mutación y pasaría siempre.
    await waitFor(() => expect(ajustes.auto_lock_seconds).toBe(0));
    expect(ajustes.biometric_lock_enabled).toBe(true);
    expect(await screen.findByText(es.perfil.bloqueo.sinEsperaNota)).toBeTruthy();
    expect((await interruptor('Rostro o huella')).props.value).toBe(true);
  });

  it('apagarlo lo quita del todo, y encenderlo lo deja como estaba', async () => {
    montar();
    await ir('Configuración', 'Bloqueo');
    await cambiar('Rostro o huella', false);

    await waitFor(() => expect(ajustes.auto_lock_seconds).toBe(0));
    expect(ajustes.biometric_lock_enabled).toBe(false);
    await elegida('No bloquear por inactividad');
    expect((await interruptor('Rostro o huella')).props.value).toBe(false);

    await cambiar('Rostro o huella', true);
    await elegida('1 minuto');
    expect(ajustes.biometric_lock_enabled).toBe(true);
  });

  it('apagarlo pide identificarse, y sin eso se queda como está', async () => {
    mockSeIdentifica = false;
    montar();
    await ir('Configuración', 'Bloqueo');
    await cambiar('Rostro o huella', false);

    expect(await screen.findByText(es.seguridad.noIdentificado)).toBeTruthy();
    expect((await interruptor('Rostro o huella')).props.value).toBe(true);
    expect(ajustes.auto_lock_seconds).toBe(60);
  });

  it('un plazo que ya no se ofrece se sigue viendo', async () => {
    ajustes = { ...ajustes, auto_lock_seconds: 600 };
    montar();
    await ir('Configuración', 'Bloqueo');
    await elegida('10 minutos');
  });
});

describe('sin conexión', () => {
  /** En la portada, junto al retrato, y en los ajustes, entero. */
  const GUARDADO_AQUI = /Guardado (aquí|en este teléfono)/;

  /** Una primera vez con red, para que el teléfono conozca la cuenta. */
  async function yaRecibida(): Promise<void> {
    const { unmount } = montar();
    await screen.findByText('Ana');
    unmount();
    red = false;
  }

  it('el nombre se ve y se cambia, dice dónde está y llega cuando vuelve la red', async () => {
    await yaRecibida();
    const { unmount } = montar();

    await pulsar('Editar perfil');
    fireEvent.changeText(
      await screen.findByLabelText('¿Cómo quieres que te llamemos?'),
      'Ana María',
    );
    await pulsar('Guardar');

    expect(await screen.findByText('Ana María')).toBeTruthy();
    expect(await screen.findByText(GUARDADO_AQUI)).toBeTruthy();
    expect(perfil.display_name).toBe('Ana');
    unmount();

    red = true;
    montar();
    await waitFor(() => expect(perfil.display_name).toBe('Ana María'));
    await esperarQueSeVaya(() => screen.queryByText(GUARDADO_AQUI));
  });

  it('un ajuste cambia al momento y lo dice', async () => {
    await yaRecibida();
    montar();
    await pulsar('Configuración');
    expect(screen.queryByText(GUARDADO_AQUI)).toBeNull();
    await elegir('Claro');

    await elegida('Claro');
    expect(await screen.findByText(GUARDADO_AQUI)).toBeTruthy();
    expect(ajustes.theme).toBe('system');
  });

  it('sin nada pendiente no dice nada: abrir sin red es normal', async () => {
    await yaRecibida();
    montar();

    await screen.findByText('Ana');
    // La lista de dispositivos es lo último que se pide al montar.
    await ir('Tu cuenta', 'Dispositivos');
    await screen.findByText(/No pudimos abrir esta parte/);
    await ir('Volver', 'Volver');
    expect(screen.queryByText(GUARDADO_AQUI)).toBeNull();
  });

  it('un teléfono que nunca los recibió no enseña los de partida como si fueran suyos', async () => {
    red = false;
    montar();

    expect(await screen.findByText(/todavía no ha recibido tus datos/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Editar perfil' })).toBeNull();

    await pulsar('Configuración');
    expect(await screen.findByText(/todavía no ha recibido tus datos/)).toBeTruthy();
    expect(screen.queryByRole('radio')).toBeNull();
    // Y aun así se puede salir.
    await ir('Volver', 'Tu cuenta');
    expect(await screen.findByRole('button', { name: 'Cerrar sesión' })).toBeTruthy();
  });

  it('si vuelve la red con la aplicación abierta, llega sin tocar nada', async () => {
    await yaRecibida();
    jest.useFakeTimers();
    try {
      montar();
      await pulsar('Configuración');
      await elegir('Claro');
      await screen.findByText(GUARDADO_AQUI);

      red = true;
      await act(() => jest.advanceTimersByTimeAsync(configuracion.sincronizacion.intervaloMs));
      expect(ajustes.theme).toBe('light');
      expect(screen.queryByText(GUARDADO_AQUI)).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it('no dice que no hay dispositivos: dice que no puede mirarlo', async () => {
    red = false;
    montar();
    await ir('Tu cuenta', 'Dispositivos');

    expect(await screen.findByText(/No pudimos abrir esta parte/)).toBeTruthy();
    expect(screen.queryByText(/Aquí aparecerán los dispositivos/)).toBeNull();

    // Y al volver la conexión no hace falta salir y entrar.
    red = true;
    await pulsar('Reintentar');
    expect(await screen.findByText('Móvil de Ana')).toBeTruthy();
  });

  it('si no se pudo retirar un acceso, no lo calla', async () => {
    // Quien retira el acceso de un teléfono perdido necesita saber que no.
    montar();
    await ir('Tu cuenta', 'Dispositivos');
    await screen.findByRole('button', { name: 'Quitar Tablet vieja' });
    red = false;
    await ir('Quitar Tablet vieja', 'Quitar este dispositivo');

    expect(await screen.findByText(/todavía puede sincronizar/)).toBeTruthy();
    expect(screen.queryByText('Quitado')).toBeNull();
  });
});

describe('con un servidor lento', () => {
  let contestar: () => void;
  const lento = (): RepositorioPerfil => {
    const espera = new Promise<void>((resolver) => {
      contestar = resolver;
    });
    const normal = repositorio();
    return {
      ...normal,
      leerPerfil: async (id) => espera.then(() => normal.leerPerfil(id)),
      leerAjustes: async (id) => espera.then(() => normal.leerAjustes(id)),
    };
  };

  it('la primera vez dice que está abriendo el perfil, no que no lo tiene', async () => {
    montar(undefined, lento());

    expect(await screen.findByText('Abriendo tu perfil…')).toBeTruthy();
    // La copia vacía se lee enseguida; hay que dar tiempo a que se note.
    await act(async () => new Promise((resolver) => setTimeout(resolver, 20)));
    expect(screen.getByText('Abriendo tu perfil…')).toBeTruthy();
    contestar();
    expect(await screen.findByText('Ana')).toBeTruthy();
  });

  it('lo que se cambia se ve sin esperarle, y sin avisar de nada', async () => {
    const { unmount } = montar();
    await screen.findByText('Ana');
    unmount();
    montar(undefined, lento());

    await pulsar('Configuración');
    await elegir('Claro');
    await elegida('Claro');
    expect(screen.queryByText(/Guardado en este teléfono/)).toBeNull();
    expect(ajustes.theme).toBe('system');

    contestar();
    await waitFor(() => expect(ajustes.theme).toBe('light'));
  });
});

it('distingue lo que ha confirmado el servidor de lo que recuerda el teléfono', async () => {
  // De eso depende que se envíen o no estadísticas.
  function Sonda() {
    const { data, confirmado } = useAjustes(repositorio());
    return <Texto>{data === undefined ? 'nada' : confirmado ? 'confirmado' : 'recordado'}</Texto>;
  }
  const primera = renderizar(<Sonda />);
  expect(await screen.findByText('confirmado')).toBeTruthy();
  primera.unmount();

  red = false;
  renderizar(<Sonda />);
  expect(await screen.findByText('recordado')).toBeTruthy();
});

it('mientras no conoce los ajustes, no da por apagada la copia en la nube', async () => {
  const visto: string[] = [];
  function Sonda() {
    const { seSabe, encendida } = useCopiaEnLaNube('usuario-1');
    useAjustes(repositorio());
    visto.push(seSabe ? `sabe ${encendida}` : 'no sabe');
    return <Texto>{visto.at(-1)}</Texto>;
  }
  renderizar(<Sonda />);
  expect(await screen.findByText('sabe true')).toBeTruthy();
  expect(new Set(visto)).toEqual(new Set(['no sabe', 'sabe true']));
});

it('el formulario se compara con el perfil con el que se abrió', async () => {
  const abierto = aPerfil(perfil);
  const guardar = jest.fn(async () => undefined);
  const formulario = (visto: Perfil) => (
    <PantallaEditarPerfil perfil={visto} alGuardar={guardar} alCancelar={() => undefined} />
  );
  const { rerender } = renderizar(formulario(abierto));
  fireEvent.changeText(screen.getByLabelText('¿Cómo quieres que te llamemos?'), 'Ani');
  // Llega de otro dispositivo con el formulario a medias.
  rerender(formulario({ ...abierto, pais: 'MX' }));
  fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

  await waitFor(() =>
    expect(guardar).toHaveBeenCalledWith(
      expect.objectContaining({ nombre: 'Ani', pais: 'ES' }),
      abierto,
    ),
  );
});

describe('dispositivos', () => {
  it('el dispositivo actual no se puede quitar, y se dice cuál es', async () => {
    montar();
    await pulsar('Tu cuenta');
    const pista = (await screen.findByRole('button', { name: 'Dispositivos' })).props;
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Dispositivos' }).props.accessibilityHint).toBe(
        '2 pueden sincronizar tu cuenta',
      ),
    );
    expect(pista).toBeTruthy();
    await pulsar('Dispositivos');
    await screen.findByText('Móvil de Ana');

    // Solo hay un botón de quitar: el de la tablet.
    expect(screen.getAllByRole('button', { name: /^Quitar / })).toHaveLength(1);
    expect(screen.getByText('Es este')).toBeTruthy();
  });

  it('uno sin nombre se reconoce por lo que es', async () => {
    dispositivos = ['ios', 'android', 'web', 'nevera'].map((platform, n) => ({
      ...dispositivos[0]!,
      id: `d-${n}`,
      device_name: null,
      platform,
    }));
    montar();
    await ir('Tu cuenta', 'Dispositivos');

    for (const nombre of [
      'iPhone o iPad',
      'Dispositivo Android',
      'Navegador',
      'Otro dispositivo',
    ]) {
      expect(await screen.findByText(nombre)).toBeTruthy();
    }
  });

  it('quitar otro dispositivo pregunta antes, y lo deja marcado', async () => {
    montar();
    await ir('Tu cuenta', 'Dispositivos', 'Quitar Tablet vieja');
    // Pulsarlo sin querer no puede echar a nadie.
    expect(screen.getByText('¿Quitar Tablet vieja?')).toBeTruthy();
    expect(screen.getByText(/Se cerrará la sesión en ese dispositivo/)).toBeTruthy();
    await pulsar('Cerrar');
    expect(screen.queryByText(/Se cerrará la sesión en ese dispositivo/)).toBeNull();
    expect(dispositivos.every(({ status }) => status === 'active')).toBe(true);

    await ir('Quitar Tablet vieja', 'Quitar este dispositivo');
    expect(await screen.findByText('Quitado')).toBeTruthy();
    // No se borra la fila: un dispositivo borrado volvería a darse de alta
    // solo con abrir la aplicación.
    expect(dispositivos).toHaveLength(2);
  });
});

describe('eliminar la cuenta', () => {
  const enMarcha = (dias: number): FilaEliminacion => ({
    id: 'solicitud-1',
    requested_at: AHORA.toISOString(),
    scheduled_for: new Date(AHORA.getTime() + dias * 86_400_000).toISOString(),
    status: 'pendiente',
  });

  it('dice la verdad incómoda antes de que nadie decida, y ofrece llevárselo', async () => {
    montar();
    await ir('Tu cuenta', 'Eliminar la cuenta');

    expect(await screen.findByText(/tampoco podremos devolvértelo/)).toBeTruthy();
    await pulsar('Llévate lo tuyo');
    expect(await screen.findByText(es.exportacion.vacia)).toBeTruthy();
    await pulsar('Volver');
    expect(await screen.findByText(/tampoco podremos devolvértelo/)).toBeTruthy();
  });

  it('pide confirmación y luego programa el borrado a 30 días', async () => {
    montar();
    await ir('Tu cuenta', 'Eliminar la cuenta', 'Solicitar la eliminación');
    // Antes de confirmar dice cuánto tiempo hay y qué se borra.
    expect(await screen.findByText(/Tendrás 30 días para cancelarla/)).toBeTruthy();
    expect(screen.getByText(/también lo que haya en este teléfono/)).toBeTruthy();
    expect(pendiente).toBeNull();
    await pulsar('Sí, eliminar mi cuenta');

    expect(await screen.findByText('Tu cuenta se eliminará en 30 días')).toBeTruthy();
    // Y en la portada se sigue viendo, y lleva a donde se cancela.
    await ir('Volver', 'Volver', 'Tu cuenta se eliminará en 30 días');
    expect(await screen.findByText(es.perfil.eliminar.pendienteTexto)).toBeTruthy();
  });

  it('se puede cancelar, y esa es la razón de que exista el plazo', async () => {
    pendiente = enMarcha(30);
    montar();
    await ir('Tu cuenta', 'Eliminar la cuenta', 'Conservar mi cuenta');

    expect(await screen.findByText('La eliminación se ha cancelado.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Solicitar la eliminación' })).toBeTruthy();
    expect(pendiente).toBeNull();
  });

  it('el último día no dice «en 0 días»', async () => {
    pendiente = enMarcha(0);
    montar();
    await ir('Tu cuenta', 'Eliminar la cuenta');

    expect(await screen.findByText('Tu cuenta se eliminará hoy')).toBeTruthy();
  });

  // Un fallo callado aquí es peor que en ningún otro sitio: la persona se va
  // creyendo que su cuenta se borra, o que ya no.
  it.each([
    [
      'solicitarla',
      'solicitarEliminacion',
      ['Solicitar la eliminación', 'Sí, eliminar mi cuenta'],
      /registrar tu solicitud/,
    ],
    ['cancelarla', 'cancelarEliminacion', ['Conservar mi cuenta'], /cancelar la eliminación\. /],
  ] as const)('si falla al %s, lo dice', async (_, metodo, botones, aviso) => {
    if (metodo === 'cancelarEliminacion') pendiente = enMarcha(5);
    montar(undefined, { ...repositorio(), [metodo]: () => Promise.reject(new Error('sin red')) });
    await ir('Tu cuenta', 'Eliminar la cuenta', ...botones);

    expect(await screen.findByText(aviso)).toBeTruthy();
  });

  it('sin poder preguntar al servidor, no da a entender que no hay ninguna', async () => {
    montar(undefined, {
      ...repositorio(),
      eliminacionPendiente: () => Promise.reject(new Error('sin red')),
    });
    await ir('Tu cuenta', 'Eliminar la cuenta');

    expect(await screen.findByText(/no podemos comprobar si ya hay una/)).toBeTruthy();
  });
});
