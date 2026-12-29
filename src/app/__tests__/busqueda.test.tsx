// Ir de un sitio a otro y volver, con la aplicación entera: al buscar, y por lo que está
// enlazado.
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as AlmacenSeguro from 'expo-secure-store';
import { ScrollView } from 'react-native';

import { PASAJES_DEL_DIA, pasajeDelDia } from '@modules/biblia/models/versiculoDelDia';
import { moverDia } from '@shared/i18n/calendario';
import es from '@shared/i18n/locales/es.json';
import { guardarCuentaLocal } from '@shared/services/auth/cuentaLocal';
import { bloquear, inicializarCuenta } from '@shared/services/keys/servicioClaves';
import { guardarAjustesBloqueo } from '@shared/services/seguridad/ajustesBloqueo';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { simularBotonAtras } from '@shared/testing/botonAtras';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { Arranque } from '../Arranque';

const { biblia, busqueda, diario, inicio, memorial, oracion, salida, sermones } = es;
const mockUsuario = { id: 'usuario-1', correo: 'ana@ejemplo.invalid' };

jest.mock('@shared/services/auth/servicioAutenticacion', () => ({
  sesionActual: async () => mockUsuario,
  comprobarSesion: async () => ({ tipo: 'sinRespuesta' }),
  tokenAcceso: async () => null,
  cerrarSesion: async () => undefined,
}));

const mockTablas: Record<string, readonly unknown[]> = {
  bible_translations: [
    {
      id: 't1',
      code: 'prueba',
      name: 'Traducción de prueba',
      language_code: 'es',
      offline_available: false,
    },
  ],
  bible_books: [
    {
      book_code: 'JHN',
      book_name: 'Juan',
      testament: 'nuevo',
      book_order: 43,
      chapter_count: 21,
    },
  ],
  bible_verses: [
    { book_code: 'JHN', chapter_number: 3, verse_number: 15, verse_text: 'El de antes.' },
    { book_code: 'JHN', chapter_number: 3, verse_number: 16, verse_text: 'Versículo de prueba.' },
  ],
};
jest.mock('@shared/services/supabase/rest', () => ({
  crearClienteRest: () => ({
    peticion: async ({ ruta }: { ruta: string }) => {
      const filas = mockTablas[/^\/(\w+)/.exec(ruta)?.[1] ?? ''];
      if (filas === undefined) throw new Error('sin red');
      return { estado: 200, filas, codigo: null };
    },
    comoError: () => new Error('fallo del servidor'),
  }),
}));

let mockBase: DatabaseSync;
jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: async () => ({
    execAsync: async (sql: string) =>
      mockBase.exec(sql.replace(/pragma journal_mode = WAL;?/i, '')),
    runAsync: async (sql: string, valores: SQLInputValue[] = []) =>
      mockBase.prepare(sql).run(...valores),
    getAllAsync: async (sql: string, valores: SQLInputValue[] = []) =>
      mockBase.prepare(sql).all(...valores),
    getFirstAsync: async (sql: string, valores: SQLInputValue[] = []) =>
      mockBase.prepare(sql).get(...valores) ?? null,
    closeAsync: async () => undefined,
  }),
}));

let atras: ReturnType<typeof simularBotonAtras>;
beforeEach(async () => {
  (AlmacenSeguro as unknown as { __almacen: Map<string, string> }).__almacen.clear();
  mockBase = new DatabaseSync(':memory:');
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('sin red'));
  await guardarAjustesBloqueo(mockUsuario.id, { pedirAlAbrir: false, segundosDeEspera: 0 });
  const material = await inicializarCuenta({ usuarioId: mockUsuario.id, llave: llaveDePrueba() });
  await guardarCuentaLocal({
    usuario: mockUsuario,
    dispositivoId: 'dispositivo-1',
    sobres: material.sobresClaves,
    sobrePorSubir: null,
    correoPorCambiar: null,
  });
  atras = simularBotonAtras();
  bloquear();
  useEstadoSesion.setState({ fase: 'comprobando', usuario: null, dispositivoId: null });
  renderizar(<Arranque />);
  await enInicio();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const enInicio = () => screen.findByRole('button', { name: inicio.buscar });
const pulsar = async (nombre: string | RegExp): Promise<void> => {
  const uno = (await screen.findAllByRole('button', { name: nombre })).at(-1)!;
  await act(async () => void fireEvent.press(uno));
};
const escribir = async (etiqueta: string, texto: string): Promise<void> => {
  const campo = await screen.findByLabelText(etiqueta);
  await act(async () => void fireEvent.changeText(campo, texto));
};
const buscar = async (texto: string): Promise<void> => {
  await pulsar(inicio.buscar);
  await escribir(busqueda.campo, texto);
};
/** La búsqueda está delante, con lo que se escribió. */
const deVuelta = async (texto: string): Promise<void> => {
  const campo = await screen.findByLabelText(busqueda.campo);
  await waitFor(() => expect(campo.props.value).toBe(texto));
};

async function crearEntrada(titulo: string): Promise<void> {
  await pulsar('Diario espiritual');
  await pulsar(diario.nueva);
  await escribir(diario.campoTitulo, titulo);
  await escribir(diario.campoCuerpo, 'Junto al río');
  await pulsar('Guardar');
  await screen.findByText(titulo);
  await pulsar('Volver');
  await enInicio();
}

it('se edita lo encontrado y se vuelve a la búsqueda, que ya lo sabe', async () => {
  await crearEntrada('Paseo');
  await buscar('rio');
  await pulsar('Paseo');
  await escribir(diario.campoTitulo, 'Paseo largo');
  await pulsar('Guardar');

  await deVuelta('rio');
  expect(await screen.findByRole('button', { name: 'Paseo largo' })).toBeTruthy();
  await esperarQueSeVaya(() => screen.queryByRole('button', { name: 'Paseo' }));

  // Y lo que se borra deja de salir.
  await pulsar('Paseo largo');
  await pulsar('Eliminar');
  await deVuelta('rio');
  expect(await screen.findByText(busqueda.nada)).toBeTruthy();
  await pulsar('Volver');
  await enInicio();
});

it('desde el diario se busca, se abre lo encontrado y se deshace el camino', async () => {
  await crearEntrada('Paseo');
  await pulsar('Diario espiritual');
  await pulsar(diario.buscar);
  await escribir(busqueda.campo, 'rio');
  await pulsar('Paseo');
  expect((await screen.findByLabelText(diario.campoTitulo)).props.value).toBe('Paseo');

  await pulsar('Volver');
  await deVuelta('rio');
  await pulsar('Volver');
  expect(await screen.findByRole('button', { name: diario.calendario.titulo })).toBeTruthy();
  await pulsar('Volver');
  await enInicio();
});

it('con algo escrito se pregunta antes de volver, y se vuelve una sola vez', async () => {
  await crearEntrada('Paseo');
  await buscar('rio');
  await pulsar('Paseo');
  await escribir(diario.campoTitulo, 'Paseo largo');
  await pulsar('Volver');
  await pulsar(salida.seguir);
  expect(screen.getByLabelText(diario.campoTitulo).props.value).toBe('Paseo largo');
  await pulsar('Volver');
  await pulsar(salida.salir);

  await deVuelta('rio');
  expect(await screen.findByRole('button', { name: 'Paseo' })).toBeTruthy();
  // Lo que se abra luego por su sitio ya no viene de aquí.
  await pulsar('Volver');
  await enInicio();
  await pulsar('Diario espiritual');
  await pulsar('Paseo');
  await pulsar('Volver');
  expect(await screen.findByRole('button', { name: diario.nueva })).toBeTruthy();
});

it('una petición se abre en su pestaña, y con el botón del teléfono se vuelve a buscar', async () => {
  await pulsar(/^Oración/);
  await pulsar(oracion.nueva);
  await escribir(oracion.campoTitulo, 'Por el río');
  await pulsar('Guardar');
  await screen.findByText('Por el río');
  await pulsar(/^Inicio/);

  await buscar('rio');
  await pulsar('Por el río');
  await screen.findByLabelText(oracion.campoTitulo);
  await atras.pulsar();
  await deVuelta('rio');
  expect(atras.salirDeLaAplicacion).not.toHaveBeenCalled();

  // La pestaña sigue en su lista, y desde ella no se vuelve a la búsqueda.
  await pulsar(/^Oración/);
  await pulsar(/^Por el río/);
  await pulsar('Volver');
  expect(await screen.findByRole('button', { name: oracion.nueva })).toBeTruthy();
});

it.each([
  {
    que: 'un recuerdo',
    crear: async () => {
      await pulsar(/^Memorial/);
      await pulsar(memorial.nuevo);
      await escribir(memorial.campoTitulo, 'Aquel río');
      await escribir(memorial.campoRelato, 'En verano');
      await pulsar('Guardar');
      await screen.findByText('Aquel río');
    },
    abrir: 'Aquel río',
    campo: memorial.campoTitulo,
  },
  {
    que: 'una nota de sermón',
    crear: async () => {
      await pulsar(/^Sermones/);
      await pulsar(sermones.nuevaNota);
      await escribir(sermones.campoTexto, 'Como un río');
      await pulsar('Guardar');
      await screen.findByText('Como un río');
    },
    abrir: es.contenido.tipos.sermon_notes,
    campo: sermones.campoTexto,
  },
])('$que se abre, y al cerrarlo se vuelve', async ({ crear, abrir, campo }) => {
  await crear();
  await pulsar('Volver');
  await enInicio();
  await buscar('rio');
  await pulsar(abrir);
  expect(await screen.findByLabelText(campo)).toBeTruthy();
  await pulsar('Volver');
  await deVuelta('rio');
});

/** El capítulo se abre por el versículo que se pidió, y no por el principio. */
function seAbrePorElVersiculo(): void {
  const bajar = jest.fn();
  screen
    .UNSAFE_getAllByType(ScrollView)
    .forEach(({ instance }) => jest.spyOn(instance, 'scrollTo').mockImplementation(bajar));
  const colocar = (texto: RegExp, y: number) =>
    fireEvent(screen.getByText(texto), 'layout', { nativeEvent: { layout: { y } } });
  colocar(/^16.*Versículo de prueba/, 900);
  colocar(/El de antes/, 40);
  expect(bajar).toHaveBeenCalledTimes(1);
}

describe('un pasaje', () => {
  beforeEach(async () => {
    await buscar('juan 3:16');
    await pulsar('Juan 3:16');
    await screen.findByText(/Versículo de prueba/);
  });

  it('se lee en su pestaña, y al volver se está otra vez buscando', async () => {
    seAbrePorElVersiculo();

    await pulsar('Volver');
    await deVuelta('juan 3:16');
  });

  it('si se pide ir a los libros, se va a los libros', async () => {
    await pulsar(biblia.volverALibros);
    expect(await screen.findByRole('button', { name: 'Juan' })).toBeTruthy();
    await act(async () => new Promise((seguir) => setTimeout(seguir, 50)));
    expect(screen.queryByLabelText(busqueda.campo)).toBeNull();
  });
});

it('el versículo del día se lee en la Biblia, y al volver se está en Inicio', async () => {
  // Un día al que le toque el capítulo del que hay texto.
  const elDia = Array.from({ length: PASAJES_DEL_DIA.length }, (_, i) =>
    moverDia('2026-12-01', i),
  ).find((dia) => {
    const { libro, capitulo } = pasajeDelDia(dia);
    return libro === 'JHN' && capitulo === 3;
  });
  // La aplicación se abre ya en ese día: si no, lo sabría al empezar el minuto siguiente.
  screen.unmount();
  fingirHoy(`${elDia}T15:00:00.000Z`);
  renderizar(<Arranque />);
  await enInicio();
  // De paso, lo escrito se cuenta al volver a Inicio.
  await crearEntrada('Paseo');
  expect(await screen.findByText('1 entrada en tu diario')).toBeTruthy();

  await pulsar(/^Versículo del día\. Versículo de prueba\. Juan 3:16/);
  await screen.findByText(/El de antes/);
  seAbrePorElVersiculo();
  await pulsar('Volver');
  await esperarQueSeVaya(() => screen.queryByText(/El de antes/));
  await pulsar(inicio.buscar);
  await screen.findByLabelText(busqueda.campo);
});

describe('lo enlazado', () => {
  /** Una petición sin guardar, con un pasaje. */
  const orarCon = async (pasaje: string) => {
    await pulsar(/^Oración/);
    await pulsar(oracion.nueva);
    await escribir(oracion.campoTitulo, 'Por el viaje');
    await escribir(biblia.enlazar.campo, pasaje);
    await pulsar(`Añadir ${pasaje}`);
    await pulsar(pasaje);
  };
  const enLaOracion = async () => {
    // La pestaña de la Biblia sigue montada: se mira cuál está delante.
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /^Oración/ }).props.accessibilityState).toEqual(
        expect.objectContaining({ selected: true }),
      ),
    );
    expect(screen.getByLabelText(oracion.campoTitulo).props.value).toBe('Por el viaje');
  };

  it('un pasaje de una oración se lee, y se vuelve a lo que se estaba escribiendo', async () => {
    await orarCon('Juan 3:16');
    await screen.findByText(/El de antes/);
    seAbrePorElVersiculo();
    await pulsar('Volver');
    await enLaOracion();

    // Y otra vez, con el botón del teléfono.
    await pulsar('Juan 3:16');
    await screen.findByText(/El de antes/);
    await act(async () => void atras.pulsar());
    await enLaOracion();
    expect(atras.salirDeLaAplicacion).not.toHaveBeenCalled();
    await pulsar('Guardar');
    await pulsar(/^Por el viaje/);
    expect(await screen.findByRole('button', { name: 'Juan 3:16' })).toBeTruthy();
  });

  it('leído uno desde una oración, lo que se abra desde Inicio vuelve a Inicio', async () => {
    await orarCon('Juan 3:16');
    await screen.findByText(/El de antes/);
    await pulsar('Volver');
    await enLaOracion();

    await pulsar(/^Inicio/);
    await buscar('juan 3:16');
    await pulsar('Juan 3:16');
    await screen.findByText(/El de antes/);
    await pulsar('Volver');
    await deVuelta('juan 3:16');
  });

  describe('en un plan', () => {
    const plan = 'plan-1';
    beforeEach(() => {
      mockTablas.reading_plans = [
        {
          id: plan,
          creator_type: 'qfaith',
          title: 'Plan de prueba',
          description: '',
          language_code: 'es',
          duration_days: 1,
          is_premium: false,
        },
      ];
      mockTablas.reading_plan_days = [
        {
          id: 'dia-1',
          plan_id: plan,
          day_number: 1,
          title: 'Día 1',
          content: 'Texto del día.',
          bible_references: [{ libro: 'JHN', capitulo: 3, versiculoInicial: 16 }],
          reflection_questions: [],
        },
      ];
    });
    afterEach(() => {
      delete mockTablas.reading_plans;
      delete mockTablas.reading_plan_days;
    });

    it('la lectura del día se abre en la Biblia, y se vuelve al día', async () => {
      await pulsar(/^Planes/);
      await pulsar('Empezar este plan');
      await pulsar('Continuar');
      await screen.findByText('Texto del día.');
      await pulsar('Juan 3:16');
      await screen.findByText(/El de antes/);

      await pulsar('Volver');
      await waitFor(() =>
        expect(screen.getByRole('button', { name: /^Inicio/ }).props.accessibilityState).toEqual(
          expect.objectContaining({ selected: true }),
        ),
      );
      expect(screen.getByText('Texto del día.')).toBeTruthy();
    });
  });

  it('una nota de sermón se abre desde el diario, y se vuelve a la entrada sin guardar', async () => {
    await pulsar(/^Sermones/);
    await pulsar(sermones.nuevaNota);
    await escribir(sermones.campoTexto, 'Como un río');
    await pulsar('Guardar');
    await screen.findByText('Como un río');
    await pulsar('Volver');

    await pulsar('Diario espiritual');
    await pulsar(diario.nueva);
    await escribir(diario.campoTitulo, 'Domingo');
    await pulsar(sermones.enlace.enlazar);
    await pulsar(/^Como un río/);
    await pulsar('Como un río');
    expect((await screen.findByLabelText(sermones.campoTexto)).props.value).toBe('Como un río');

    await pulsar('Volver');
    await esperarQueSeVaya(() => screen.queryByLabelText(sermones.campoTexto));
    expect(screen.getByLabelText(diario.campoTitulo).props.value).toBe('Domingo');
    expect(screen.getByRole('button', { name: sermones.enlace.quitar })).toBeTruthy();
  });
});

describe('desde la Biblia', () => {
  it('se busca, se abre un pasaje y se deshace el camino', async () => {
    await pulsar(/^Biblia/);
    await pulsar(biblia.buscar);
    await escribir(busqueda.campo, 'juan 3:16');
    await pulsar('Juan 3:16');
    await screen.findByText(/Versículo de prueba/);

    await pulsar('Volver');
    await deVuelta('juan 3:16');
    // Y de buscar, a la Biblia, donde queda al cerrar un capítulo. Inicio, como estaba.
    await pulsar('Volver');
    expect(await screen.findByText(biblia.elegirCapitulo)).toBeTruthy();
    await esperarQueSeVaya(() => screen.queryByLabelText(busqueda.campo));
    await pulsar(/^Inicio/);
    await enInicio();
  });

  it('también con el botón del teléfono', async () => {
    await pulsar(/^Biblia/);
    await pulsar(biblia.buscar);
    await screen.findByLabelText(busqueda.campo);
    await act(async () => void atras.pulsar());
    expect(await screen.findByRole('button', { name: biblia.buscar })).toBeTruthy();
    await esperarQueSeVaya(() => screen.queryByLabelText(busqueda.campo));
  });

  it('buscando luego desde Inicio, se vuelve a Inicio', async () => {
    await pulsar(/^Biblia/);
    await pulsar(biblia.buscar);
    await screen.findByLabelText(busqueda.campo);
    await pulsar('Volver');
    await pulsar(/^Inicio/);
    await enInicio();
    await buscar('juan');
    await pulsar('Volver');
    await enInicio();
  });

  it('una nota encontrada se abre entera, y al cambiarla se vuelve a buscar', async () => {
    await buscar('juan 3:16');
    await pulsar('Juan 3:16');
    await escribir(biblia.campoNota, 'Junto al río');
    await pulsar(biblia.guardarNota);
    await screen.findByRole('button', { name: 'Junto al río' });
    await pulsar('Volver');
    await deVuelta('juan 3:16');

    await escribir(busqueda.campo, 'rio');
    await pulsar('Juan 3');
    await screen.findByRole('button', { name: biblia.eliminarNota });
    await escribir(biblia.campoNota, 'Junto al río grande');
    await pulsar(biblia.guardarNota);
    await deVuelta('rio');
    expect(await screen.findByText(/grande/)).toBeTruthy();
  });
});
