// El versículo del día, en Inicio, y el progreso, con su resumen en el Perfil.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import {
  crearRepositorioMarcasBiblicas,
  TIPO_MARCADOR,
} from '@modules/biblia/repositories/repositorioMarcasBiblicas';
import { CITA } from '@modules/agenda/__tests__/enMemoria';
import { crearRepositorioAgenda } from '@modules/agenda/repositories/repositorioAgenda';
import { pasajeDelDia } from '@modules/biblia/models/versiculoDelDia';
import { crearRepositorioHabitos } from '@modules/habitos/repositories/repositorioHabitos';
import { InicioContenedor } from '@modules/inicio/screens/InicioContenedor';
import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { PerfilContenedor } from '@modules/perfil/screens/PerfilContenedor';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import es from '@shared/i18n/locales/es.json';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { notificacionesNoDisponibles } from '@shared/services/notificaciones/puertoNotificaciones';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { ACCIONES_DEL_PERFIL } from '@shared/testing/accionesDelPerfil';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar, usarIdioma } from '@shared/testing/renderizar';

import { ProgresoContenedor } from '../screens/ProgresoContenedor';

const { errores, progreso } = es;
const HOY = '2026-12-28';
const AHORA = new Date(`${HOY}T15:00:00.000Z`);

// El de ese día es Lamentaciones 3:22-23, o el que toque: la prueba lo pregunta.
const mockCapitulo = jest.fn();
const mockTraducciones = jest.fn();
const mockLibros = jest.fn();
jest.mock('@shared/services/supabase/rest', () => ({
  crearClienteRest: () => ({
    peticion: async ({ ruta }: { ruta: string }) => ({
      estado: 200,
      filas: ruta.startsWith('/bible_translations')
        ? mockTraducciones()
        : ruta.startsWith('/bible_verses')
          ? mockCapitulo(ruta)
          : ruta.startsWith('/bible_books')
            ? mockLibros(ruta)
            : [],
      codigo: null,
    }),
    comoError: () => new Error('fallo del servidor'),
  }),
}));

const traduccion = (id: string, language_code: string) => ({
  id,
  code: id,
  name: `Traducción ${id}`,
  language_code,
  publisher: 'Editorial de prueba',
  offline_available: false,
});

let sincronizacion: Sincronizacion;
beforeEach(async () => {
  mockTraducciones.mockReset().mockReturnValue([traduccion('en', 'en'), traduccion('es', 'es')]);
  mockCapitulo.mockReset().mockReturnValue([]);
  mockLibros.mockReset().mockReturnValue([]);
  useEstadoSesion
    .getState()
    .abrirSesion({ id: 'usuario-1', correo: 'ana@ejemplo.invalid' }, 'dispositivo-1');
  bloquear();
  await olvidarDispositivo('usuario-1');
  await inicializarCuenta({ usuarioId: 'usuario-1', llave: llaveDePrueba() });
  sincronizacion = crearSincronizacionDePrueba({
    usuarioId: 'usuario-1',
    remoto: crearServidorEnMemoria(),
  });
});
afterEach(async () => {
  await act(async () => void (await usarIdioma('es')));
  useEstadoSesion.getState().cerrarSesion();
});

const construir = async () => sincronizacion;
const avisos = crearServicioNotificaciones(notificacionesNoDisponibles);
const montar = (pantalla: ReactNode) =>
  renderizar(
    <ProveedorSincronizacion
      usuarioId="usuario-1"
      dispositivoId="dispositivo-1"
      construir={construir}
      sincronizarEnSegundoPlano={false}
    >
      <ProveedorNotificaciones servicio={avisos}>{pantalla}</ProveedorNotificaciones>
    </ProveedorSincronizacion>,
  );
const alLeer = jest.fn();
const montarInicio = () =>
  montar(
    <InicioContenedor
      ahora={AHORA}
      alAbrir={() => undefined}
      alAbrirPerfil={() => undefined}
      alAbrirPulso={() => undefined}
      alBuscar={() => undefined}
      alAbrirPorDecidir={() => undefined}
      alAbrirDelDia={() => undefined}
      alVerAgenda={() => undefined}
      alAbrirPersona={() => undefined}
      alOrganizar={() => undefined}
      alSeguir={() => undefined}
      alLeer={alLeer}
      alIrA={() => undefined}
      alAbrirProgreso={() => undefined}
      alAbrirMetas={() => undefined}
      alExplorar={() => undefined}
      alApuntar={() => undefined}
      alCambiarAccesos={() => undefined}
      alPersonalizar={() => undefined}
      alComenzar={() => undefined}
      alReflexionar={() => undefined}
    />,
  );

const habitos = () =>
  crearRepositorioHabitos({
    ...sincronizacion,
    claveHabito: () => claveDeDominio('habito'),
    claveHash: () => clavesDerivadas().claveHash,
  });
async function unHabitoHecho(...fechas: readonly string[]): Promise<string> {
  const { id } = await habitos().guardar({
    titulo: 'Leer un salmo',
    descripcion: '',
    frecuencia: 'daily',
    categoria: null,
    fechaInicio: '2026-01-01',
  });
  for (const fecha of fechas) await habitos().marcarCumplido({ habitoId: id, fecha });
  return id;
}

describe('el versículo del día', () => {
  const EL_DEL_DIA = { name: /^Versículo del día\. / };
  /** Todos los versículos del capítulo que se pida, cada uno con su número. */
  const conTexto = (): void => {
    mockCapitulo.mockImplementation((ruta: string) => {
      const parametros = new URLSearchParams(ruta.split('?')[1]);
      const de = (campo: string) => (parametros.get(campo) ?? '').replace('eq.', '');
      return Array.from({ length: 60 }, (_, i) => ({
        book_code: de('book_code'),
        chapter_number: Number(de('chapter_number')),
        verse_number: i + 1,
        verse_text: `Texto ${i + 1}.`,
      }));
    });
  };

  it('se enseña en el idioma de la persona, con su cita y el nombre de la traducción', async () => {
    conTexto();
    montarInicio();
    expect(await screen.findByRole('button', EL_DEL_DIA)).toBeTruthy();
    expect(screen.getByText(/· Traducción es$/)).toBeTruthy();
    // El aviso de quien la publica ocupa media pantalla: está al pie de su capítulo.
    expect(screen.queryByText(/Editorial de prueba/)).toBeNull();
    expect(mockCapitulo.mock.calls.every(([ruta]) => /translation_id=eq\.es/.test(ruta))).toBe(
      true,
    );
  });

  it('si la que toca es solo el Nuevo Testamento, sale de otra en su idioma', async () => {
    conTexto();
    const { libro } = pasajeDelDia(HOY);
    const traen = (codigo: string) => [
      { book_code: codigo, book_name: codigo, testament: 'nuevo', book_order: 1, chapter_count: 9 },
    ];
    mockTraducciones.mockReturnValue(
      ['a', 'b', 'c'].map((id) => traduccion(id, 'es')).concat(traduccion('en', 'en')),
    );
    mockLibros.mockImplementation((ruta: string) =>
      traen(/translation_id=eq\.b/.test(ruta) ? libro : 'OTRO'),
    );
    const { unmount } = montarInicio();
    expect(await screen.findByText(/· Traducción b$/)).toBeTruthy();
    // De la primera no se llega a pedir el texto, y de la que va después, ni los libros.
    expect(mockCapitulo.mock.calls.every(([ruta]) => /translation_id=eq\.b/.test(ruta))).toBe(true);
    expect(mockLibros).toHaveBeenCalledTimes(2);
    unmount();

    // Y si no lo trae ninguna de las suyas, no se pasa a otro idioma.
    mockCapitulo.mockClear();
    mockLibros.mockImplementation((ruta: string) =>
      traen(/translation_id=eq\.en/.test(ruta) ? libro : 'OTRO'),
    );
    montarInicio();
    await waitFor(() => expect(mockLibros).toHaveBeenCalledTimes(5));
    await screen.findByText(es.pulso.pregunta);
    await act(async () => new Promise((ya) => setTimeout(ya, 20)));
    expect(screen.queryByRole('button', EL_DEL_DIA)).toBeNull();
    expect(mockCapitulo).not.toHaveBeenCalled();
  });

  it('al tocarlo se abre por ahí su capítulo', async () => {
    conTexto();
    montarInicio();
    const tarjeta = await screen.findByRole('button', { name: /^Versículo del día\. Texto \d+\./ });
    await act(async () => void fireEvent.press(tarjeta));
    const { texto, lugar, versiculo } = alLeer.mock.calls[0]![0];
    expect(lugar.traduccionId).toBe('es');
    expect(texto.startsWith(`Texto ${versiculo}.`)).toBe(true);
  });

  it('es el de la Biblia que se está leyendo, y no se pide otra mientras se averigua', async () => {
    conTexto();
    await crearRepositorioMarcasBiblicas({
      ...sincronizacion,
      claveNotas: () => claveDeDominio('notaBiblica'),
      claveHash: () => clavesDerivadas().claveHash,
    }).marcar({ traduccionId: 'en', libro: 'RUT', capitulo: 1 });
    const deVerdad = sincronizacion.almacen.listar;
    let seguir = (): void => undefined;
    const espera = new Promise<void>((ya) => (seguir = ya));
    jest.spyOn(sincronizacion.almacen, 'listar').mockImplementation(async (tipo, opciones) => {
      if (tipo === TIPO_MARCADOR) await espera;
      return deVerdad(tipo, opciones);
    });

    montarInicio();
    await waitFor(() => expect(mockTraducciones).toHaveBeenCalled());
    await screen.findByText(es.pulso.pregunta);
    await act(async () => new Promise((ya) => setTimeout(ya, 20)));
    expect(mockCapitulo).not.toHaveBeenCalled();
    await act(async () => seguir());
    expect(await screen.findByText(/· Traducción en$/)).toBeTruthy();
    expect(mockCapitulo.mock.calls.every(([ruta]) => /translation_id=eq\.en/.test(ruta))).toBe(
      true,
    );
  });

  it.each([
    ['no hay ninguna traducción', () => mockTraducciones.mockReturnValue([])],
    ['a la traducción le falta ese pasaje', () => mockCapitulo.mockReturnValue([])],
    [
      'no se puede traer',
      () => {
        mockTraducciones.mockImplementation(() => {
          throw new Error('sin red');
        });
      },
    ],
  ])('si %s, no se enseña nada ni se avisa', async (_, preparar) => {
    preparar();
    montarInicio();
    await screen.findByText(es.pulso.pregunta);
    await waitFor(() => expect(mockTraducciones).toHaveBeenCalled());
    await act(async () => undefined);
    expect(screen.queryByRole('button', EL_DEL_DIA)).toBeNull();
    expect(screen.queryByText(errores.cargar)).toBeNull();
  });
});

describe('el progreso', () => {
  const nada = (): void => undefined;
  const alAbrir = jest.fn();
  const alVolver = jest.fn();
  const elProgreso = (
    <ProgresoContenedor
      ahora={AHORA}
      alAbrir={alAbrir}
      alVolver={alVolver}
      alVerMetas={nada}
      alAbrirMeta={nada}
      alPonerMeta={nada}
      alLeerDelPlan={nada}
      alAbrirPersona={nada}
      alApuntarPaso={nada}
      alReflexionar={nada}
      alAbrirEntrada={nada}
    />
  );
  const comun = { claveHash: () => clavesDerivadas().claveHash };
  const EN_LA_AGENDA = { ...CITA, saltadas: [], hechas: [] };
  /** Un encuentro el 24, una tarea hecha hoy y un capítulo de hoy: ni hábitos, ni diario, ni nada más. */
  async function soloAgendaYBiblia(): Promise<void> {
    const agenda = crearRepositorioAgenda({
      ...sincronizacion,
      ...comun,
      claveAgenda: () => claveDeDominio('agenda'),
    });
    await agenda.guardar({
      contenido: {
        ...EN_LA_AGENDA,
        titulo: 'Café',
        fecha: '2026-12-24',
        hora: '10:00',
        personas: ['Rosa'],
      },
      completadaEn: null,
    });
    await agenda.guardar({
      contenido: { ...EN_LA_AGENDA, clase: 'tarea', titulo: 'Llevar pan', fecha: null, hora: null },
      completadaEn: AHORA.toISOString(),
    });
    fingirHoy(AHORA.toISOString());
    await crearRepositorioMarcasBiblicas({
      ...sincronizacion,
      ...comun,
      claveNotas: () => claveDeDominio('notaBiblica'),
    }).marcar({ traduccionId: 'es', libro: 'JHN', capitulo: 3 });
    jest.useRealTimers();
  }
  const abrir = async (): Promise<void> => {
    montar(elProgreso);
    await screen.findByText(progreso.descripcion);
  };
  const elegir = (periodo: string) =>
    act(async () => {
      fireEvent.press(screen.getByRole('tab', { name: periodo }));
    });

  it('se ve lo de estos días, lo del mes y lo de siempre', async () => {
    await unHabitoHecho(HOY, '2026-12-10', '2026-01-02');
    await abrir();
    expect(await screen.findByText('1 hábito marcado')).toBeTruthy();
    await elegir(progreso.periodos.mes);
    expect(await screen.findByText('2 hábitos marcados')).toBeTruthy();
    await elegir(progreso.periodos.todo);
    expect(await screen.findByText('3 hábitos marcados')).toBeTruthy();
    // Los estados del corazón no son un progreso.
    expect(screen.queryByText(es.pulso.titulo)).toBeNull();

    fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(alVolver).toHaveBeenCalled();
  });

  it('dice en qué días hubo algo, sin contar los que no', async () => {
    // Un hábito dos días y nada más: ni «faltan», ni «seguidos».
    await unHabitoHecho(HOY, '2026-12-23');
    await abrir();
    expect(await screen.findByLabelText('2 días con algo tuyo: miércoles y hoy')).toBeTruthy();
    await elegir(progreso.periodos.mes);
    expect(await screen.findByLabelText('2 días con algo tuyo')).toBeTruthy();
  });

  it('cuenta lo mismo que Inicio, también con solo la agenda y la Biblia', async () => {
    await soloAgendaYBiblia();
    montarInicio();
    expect(
      await screen.findByRole('button', { name: '1 día de lectura en los últimos siete días' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: '1 encuentro en los últimos siete días' }),
    ).toBeTruthy();
    await act(async () => cleanup());

    await abrir();
    expect(await screen.findByLabelText('2 días con algo tuyo: jueves y hoy')).toBeTruthy();
    for (const periodo of [
      progreso.periodos.semana,
      progreso.periodos.mes,
      progreso.periodos.todo,
    ]) {
      await elegir(periodo);
      expect(await screen.findByText('1 capítulo de la Biblia')).toBeTruthy();
      expect(screen.getByText('1 encuentro con alguien')).toBeTruthy();
      expect(screen.getByText('1 tarea hecha')).toBeTruthy();
      expect(screen.queryByText(progreso.vacioEnEstosDias)).toBeNull();
    }
    const deLaBiblia = screen.getByRole('button', { name: '1 capítulo de la Biblia' });
    expect(deLaBiblia.props.accessibilityHint).toBe('Juan 3');
    fireEvent.press(deLaBiblia);
    expect(alAbrir).toHaveBeenLastCalledWith('capitulos');
  });

  it('cada cosa dice cuál fue la última, y lleva a lo suyo', async () => {
    await unHabitoHecho(HOY, '2026-12-27');
    await abrir();
    const fila = await screen.findByRole('button', { name: '2 hábitos marcados' });
    expect(fila.props.accessibilityHint).toBe('Lo último: Leer un salmo');
    fireEvent.press(fila);
    expect(alAbrir).toHaveBeenCalledWith('habitos');
  });

  it('en la portada del Perfil se resume lo de la semana, y sin nada también se dice algo', async () => {
    const alAbrirProgreso = jest.fn();
    montar(
      <PerfilContenedor {...ACCIONES_DEL_PERFIL} ahora={AHORA} alAbrirProgreso={alAbrirProgreso} />,
    );
    const pista = async () =>
      (await screen.findByRole('button', { name: progreso.titulo })).props.accessibilityHint;
    await waitFor(async () => expect(await pista()).toBe(progreso.sinNada));
    fireEvent.press(screen.getByRole('button', { name: progreso.titulo }));
    expect(alAbrirProgreso).toHaveBeenCalled();
    cleanup();
    await unHabitoHecho(HOY);
    montar(<PerfilContenedor {...ACCIONES_DEL_PERFIL} ahora={AHORA} />);
    await waitFor(async () => expect(await pista()).toBe('En 7 días: 1 hábito marcado'));
  });

  it('al volver a entrar se cuenta otra vez, aunque acabe de contarse', async () => {
    const id = await unHabitoHecho(HOY);
    const cliente = new QueryClient({
      defaultOptions: { queries: { staleTime: 60_000, gcTime: Infinity, retry: false } },
    });
    const entrar = () =>
      montar(<QueryClientProvider client={cliente}>{elProgreso}</QueryClientProvider>);

    entrar();
    expect(await screen.findByText('1 hábito marcado')).toBeTruthy();
    cleanup();
    await habitos().marcarCumplido({ habitoId: id, fecha: '2026-12-27' });
    entrar();
    expect(await screen.findByText('2 hábitos marcados')).toBeTruthy();
    cleanup();
    cliente.clear();
  });

  it('sin nada en esos días se dice sin reproche, y al empezar, también', async () => {
    await abrir();
    expect(await screen.findByText(progreso.vacioEnEstosDias)).toBeTruthy();
    await elegir(progreso.periodos.todo);
    expect(await screen.findByText(progreso.vacio)).toBeTruthy();
  });

  it('si no se puede leer se dice, y se puede reintentar', async () => {
    await unHabitoHecho(HOY);
    const listar = jest.spyOn(sincronizacion.almacen, 'listar');
    listar.mockRejectedValue(new Error('disco'));
    montar(elProgreso);
    const reintentar = await screen.findByRole('button', { name: 'Reintentar' });
    listar.mockRestore();
    await act(async () => void fireEvent.press(reintentar));
    expect(await screen.findByText('1 hábito marcado')).toBeTruthy();
    await esperarQueSeVaya(() => screen.queryByRole('button', { name: 'Reintentar' }));
  });
});
