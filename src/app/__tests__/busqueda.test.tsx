// Ir de un sitio a otro y volver, con la aplicación entera: al buscar, y por lo que está
// enlazado.
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import { act, screen, waitFor } from '@testing-library/react-native';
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
import { colocar } from '@shared/testing/desplazamiento';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { Arranque } from '../Arranque';
import { abrir, crear, enInicio, escribir, estaEn, irA, pulsar } from './laAppEntera';

const {
  biblia,
  biblioteca,
  busqueda,
  comun,
  diario,
  habitos,
  inicio,
  memorial,
  oracion,
  planes,
  salida,
  sermones,
} = es;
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
  await crear('diario');
  await escribir(diario.campoTitulo, titulo);
  await escribir(diario.campoCuerpo, 'Junto al río');
  await pulsar(comun.guardar);
  await enInicio();
  await esperarQueSeVaya(() => screen.queryByLabelText(diario.campoTitulo));
}

it('se edita lo encontrado y se vuelve a la búsqueda, que ya lo sabe', async () => {
  await crearEntrada('Paseo');
  await buscar('rio');
  await pulsar('Paseo');
  await escribir(diario.campoTitulo, 'Paseo largo');
  await pulsar(comun.guardar);

  await deVuelta('rio');
  expect(await screen.findByRole('button', { name: 'Paseo largo' })).toBeTruthy();
  await esperarQueSeVaya(() => screen.queryByRole('button', { name: 'Paseo' }));

  // Y lo que se borra deja de salir.
  await pulsar('Paseo largo');
  await pulsar(diario.eliminar);
  await deVuelta('rio');
  expect(await screen.findByText(busqueda.nada)).toBeTruthy();
  await pulsar(comun.volver);
  await enInicio();
});

it('desde el diario se busca, se abre lo encontrado y se deshace el camino', async () => {
  await crearEntrada('Paseo');
  await abrir('diario');
  await pulsar(diario.buscar);
  await escribir(busqueda.campo, 'rio');
  await pulsar('Paseo');
  expect((await screen.findByLabelText(diario.campoTitulo)).props.value).toBe('Paseo');

  await pulsar(comun.cerrar);
  await deVuelta('rio');
  await pulsar(comun.volver);
  expect(await screen.findByRole('button', { name: diario.calendario.titulo })).toBeTruthy();
  await pulsar(comun.volver);
  await enInicio();
});

it('con algo escrito se pregunta antes de volver, y se vuelve una sola vez', async () => {
  await crearEntrada('Paseo');
  await buscar('rio');
  await pulsar('Paseo');
  await escribir(diario.campoTitulo, 'Paseo largo');
  await pulsar(comun.cerrar);
  await pulsar(salida.seguir);
  expect(screen.getByLabelText(diario.campoTitulo).props.value).toBe('Paseo largo');
  await pulsar(comun.cerrar);
  await pulsar(salida.salir);

  await deVuelta('rio');
  expect(await screen.findByRole('button', { name: 'Paseo' })).toBeTruthy();
  // Lo que se abra luego por su sitio ya no viene de aquí.
  await pulsar(comun.volver);
  await enInicio();
  await abrir('diario');
  await pulsar('Paseo');
  await screen.findByLabelText(diario.campoTitulo);
  await pulsar(comun.cerrar);
  expect(await screen.findByRole('button', { name: diario.calendario.titulo })).toBeTruthy();
});

it('una petición se abre en su pestaña, y con el botón del teléfono se vuelve a buscar', async () => {
  await crear('peticion');
  await escribir(oracion.campoTitulo, 'Por el río');
  await pulsar(comun.guardar);
  await estaEn('inicio');

  await buscar('rio');
  await pulsar('Por el río');
  await screen.findByRole('button', { name: oracion.marcarRespondida });
  await atras.pulsar();
  await deVuelta('rio');
  expect(atras.salirDeLaAplicacion).not.toHaveBeenCalled();

  // La pestaña sigue en su lista, y desde ella no se vuelve a la búsqueda.
  await irA('oracion');
  await pulsar('Por el río');
  await screen.findByRole('button', { name: oracion.marcarRespondida });
  await pulsar(comun.volver);
  await estaEn('oracion');
});

it.each([
  {
    que: 'un recuerdo',
    alta: async () => {
      await crear('recuerdo');
      await escribir(memorial.campoTitulo, 'Aquel río');
      await escribir(memorial.campoRelato, 'En verano');
    },
    abre: 'Aquel río',
    campo: memorial.campoTitulo,
  },
  {
    que: 'una nota de sermón',
    alta: async () => {
      await crear('sermon');
      await escribir(sermones.campoTexto, 'Como un río');
    },
    abre: es.contenido.tipos.sermon_notes,
    campo: sermones.campoTexto,
  },
])('$que se abre, y al cerrarlo se vuelve', async ({ alta, abre, campo }) => {
  await alta();
  await pulsar(comun.guardar);
  await enInicio();
  await buscar('rio');
  await pulsar(abre);
  expect(await screen.findByLabelText(campo)).toBeTruthy();
  await pulsar(comun.cerrar);
  await deVuelta('rio');
});

/** El capítulo se abre por el versículo que se pidió, y no por el principio. */
function seAbrePorElVersiculo(): void {
  const bajar = jest.fn();
  screen
    .UNSAFE_getAllByType(ScrollView)
    .forEach(({ instance }) => jest.spyOn(instance, 'scrollTo').mockImplementation(bajar));
  colocar('Versículo de prueba.', 900, 40);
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

    await pulsar(comun.volver);
    await deVuelta('juan 3:16');
  });

  it('si se sigue por otro capítulo, ya no se vuelve a buscar', async () => {
    await pulsar('Juan 3', 'header');
    await pulsar(biblia.capitulos.uno.replace('{{numero}}', '2'));
    await pulsar(comun.volver);
    await pulsar(comun.volver);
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

  await pulsar(
    biblia.delDia.leido
      .replace('{{texto}}', 'Versículo de prueba.')
      .replace('{{cita}}', 'Juan 3:16'),
  );
  await screen.findByText(/El de antes/);
  seAbrePorElVersiculo();
  await pulsar(comun.volver);
  await esperarQueSeVaya(() => screen.queryByText(/El de antes/));
  await pulsar(inicio.buscar);
  await screen.findByLabelText(busqueda.campo);
});

describe('lo enlazado', () => {
  /** Una petición sin guardar, con un pasaje. */
  const orarCon = async (pasaje: string) => {
    await irA('oracion');
    await crear('peticion');
    await escribir(oracion.campoTitulo, 'Por el viaje');
    await pulsar(biblia.enlazar.campo);
    await escribir(biblia.enlazar.campo, pasaje);
    await pulsar(biblia.enlazar.anadir.replace('{{pasaje}}', pasaje));
    await pulsar(pasaje);
  };
  const enLaOracion = async () => {
    await esperarQueSeVaya(() => screen.queryByText(/El de antes/));
    expect(screen.getByLabelText(oracion.campoTitulo).props.value).toBe('Por el viaje');
  };

  it('un pasaje de una oración se lee, y se vuelve a lo que se estaba escribiendo', async () => {
    await orarCon('Juan 3:16');
    await screen.findByText(/El de antes/);
    seAbrePorElVersiculo();
    await pulsar(comun.volver);
    await enLaOracion();

    // Y otra vez, con el botón del teléfono.
    await pulsar('Juan 3:16');
    await screen.findByText(/El de antes/);
    await act(async () => void atras.pulsar());
    await enLaOracion();
    expect(atras.salirDeLaAplicacion).not.toHaveBeenCalled();
    await pulsar(comun.guardar);
    await pulsar('Por el viaje');
    expect(await screen.findByRole('button', { name: 'Juan 3:16' })).toBeTruthy();
  });

  it('leído uno desde una oración, lo que se abra desde Inicio vuelve a Inicio', async () => {
    await orarCon('Juan 3:16');
    await screen.findByText(/El de antes/);
    await pulsar(comun.volver);
    await enLaOracion();

    await pulsar(comun.guardar);
    await irA('inicio');
    await buscar('juan 3:16');
    await pulsar('Juan 3:16');
    await screen.findByText(/El de antes/);
    await pulsar(comun.volver);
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
      await abrir('planes');
      await pulsar(planes.empezar);
      await pulsar(planes.leerElDia.replace('{{dia}}', '1'));
      await screen.findByText('Texto del día.');
      await pulsar('Juan 3:16');
      await screen.findByText(/El de antes/);

      await pulsar(comun.volver);
      await esperarQueSeVaya(() => screen.queryByText(/El de antes/));
      expect(screen.getByText('Texto del día.')).toBeTruthy();
    });
  });

  it('una nota de sermón se abre desde el diario, y se vuelve a la entrada sin guardar', async () => {
    await crear('sermon');
    await escribir(sermones.campoTexto, 'Como un río');
    await pulsar(comun.guardar);
    await enInicio();

    await crear('diario');
    await escribir(diario.campoTitulo, 'Domingo');
    await pulsar(sermones.enlace.enlazar);
    await pulsar(/^Como un río/);
    await pulsar('Como un río');
    expect((await screen.findByLabelText(sermones.campoTexto)).props.value).toBe('Como un río');

    await pulsar(comun.cerrar);
    await esperarQueSeVaya(() => screen.queryByLabelText(sermones.campoTexto));
    expect(screen.getByLabelText(diario.campoTitulo).props.value).toBe('Domingo');
    expect(screen.getByRole('button', { name: sermones.enlace.quitar })).toBeTruthy();
  });
});

describe('desde la Biblia', () => {
  it('se busca, se abre un pasaje y se deshace el camino', async () => {
    await irA('biblia');
    await pulsar(biblia.buscar);
    await escribir(busqueda.campo, 'juan 3:16');
    await pulsar('Juan 3:16');
    await screen.findByText(/Versículo de prueba/);

    await pulsar(comun.volver);
    await deVuelta('juan 3:16');
    // Y de buscar, a la Biblia, que sigue como se dejó: en la portada.
    await pulsar(comun.volver);
    expect(await screen.findByRole('button', { name: biblia.buscar })).toBeTruthy();
    await esperarQueSeVaya(() => screen.queryByLabelText(busqueda.campo));
    await irA('inicio');
    await enInicio();
  });

  it('un libro lleva a sus capítulos, se lee uno y se deshace el camino', async () => {
    await irA('biblia');
    await pulsar(biblia.buscar);
    await escribir(busqueda.campo, 'juan');
    await pulsar('Juan');
    await pulsar(biblia.capitulos.uno.replace('{{numero}}', '3'));
    await screen.findByText(/Versículo de prueba/);

    // De leer, a los capítulos; de ellos, a buscar; y de buscar, a la portada.
    await pulsar(comun.volver);
    await screen.findByText(biblia.capitulos.elige);
    await pulsar(comun.volver);
    await deVuelta('juan');
    await pulsar(comun.volver);
    expect(await screen.findByRole('button', { name: biblia.buscar })).toBeTruthy();
    await esperarQueSeVaya(() => screen.queryByLabelText(busqueda.campo));
  });

  it('también con el botón del teléfono', async () => {
    await irA('biblia');
    await pulsar(biblia.buscar);
    await screen.findByLabelText(busqueda.campo);
    await act(async () => void atras.pulsar());
    expect(await screen.findByRole('button', { name: biblia.buscar })).toBeTruthy();
    await esperarQueSeVaya(() => screen.queryByLabelText(busqueda.campo));
  });

  it('se encuentra como se dejó al ir a otra pestaña, y tocarla otra vez lleva a la portada', async () => {
    await irA('biblia');
    await pulsar(biblia.nuevoTestamento);
    await pulsar('Juan');
    const capitulo = biblia.capitulos.uno.replace('{{numero}}', '3');
    await screen.findByRole('button', { name: capitulo });
    await irA('inicio');
    await enInicio();
    await irA('biblia');
    expect(await screen.findByRole('button', { name: capitulo })).toBeTruthy();
    await irA('biblia');
    expect(await screen.findByRole('button', { name: biblia.buscar })).toBeTruthy();
    expect(screen.queryByRole('button', { name: capitulo })).toBeNull();
  });

  it('con el botón del teléfono se vuelve de uno en uno hasta la portada', async () => {
    await irA('biblia');
    await pulsar(biblia.nuevoTestamento);
    await pulsar('Juan');
    await pulsar(biblia.capitulos.uno.replace('{{numero}}', '3'));
    await screen.findByText(/Versículo de prueba/);
    const atrasEsta = () => act(async () => void atras.pulsar());
    await atrasEsta();
    expect(await screen.findByRole('header', { name: 'Juan' })).toBeTruthy();
    await atrasEsta();
    expect(await screen.findByRole('header', { name: biblia.elegirLibro })).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Juan' })).toBeTruthy();
    await atrasEsta();
    expect(await screen.findByRole('button', { name: biblia.buscar })).toBeTruthy();
    expect(atras.salirDeLaAplicacion).not.toHaveBeenCalled();
  });

  it('buscando luego desde Inicio, se vuelve a Inicio', async () => {
    await irA('biblia');
    await pulsar(biblia.buscar);
    await screen.findByLabelText(busqueda.campo);
    await pulsar(comun.volver);
    await irA('inicio');
    await enInicio();
    await buscar('juan');
    await pulsar(comun.volver);
    await enInicio();
  });

  it('una nota encontrada se abre entera, y al cambiarla se vuelve a buscar', async () => {
    await buscar('juan 3:16');
    await pulsar('Juan 3:16');
    await pulsar(/^16\. Versículo de prueba/);
    await pulsar(biblia.nota.escribir);
    await escribir(biblia.nota.campo, 'Junto al río');
    await pulsar(comun.guardar);
    await esperarQueSeVaya(() => screen.queryByLabelText(biblia.nota.campo));
    await pulsar(comun.volver);
    await deVuelta('juan 3:16');

    await escribir(busqueda.campo, 'rio');
    await pulsar('Juan 3:16');
    await screen.findByRole('button', { name: biblia.nota.eliminar });
    await escribir(biblia.nota.campo, 'Junto al río grande');
    await pulsar(comun.guardar);
    await deVuelta('rio');
    expect(await screen.findByText(/grande/)).toBeTruthy();
  });
});

describe('de un módulo a otro', () => {
  it('lo que ordena la biblioteca se abre donde se escribió, y se vuelve a ella', async () => {
    await crear('diario');
    await escribir(diario.campoTitulo, 'Con mi hermano');
    await escribir(diario.campoCuerpo, 'Hoy hablamos del perdón');
    await pulsar(comun.guardar);
    await enInicio();
    await abrir('biblioteca');
    await pulsar('Con mi hermano');
    expect((await screen.findByLabelText(diario.campoTitulo)).props.value).toBe('Con mi hermano');

    await pulsar(comun.cerrar);
    await screen.findByRole('header', { name: biblioteca.titulo });
    await pulsar(biblioteca.buscar);
    await screen.findByLabelText(busqueda.campo);
    await pulsar(comun.volver);
    await screen.findByRole('header', { name: biblioteca.titulo });
  });

  it('un hábito de lectura lleva a la Biblia, y la lista a la agenda', async () => {
    await crear('habito');
    await escribir(habitos.campoTitulo, 'Leer un salmo');
    await pulsar(`${habitos.campoCategoria}: ${habitos.categorias.lectura}`);
    await pulsar(comun.guardar);
    await pulsar(inicio.verTodos);
    await pulsar('Leer un salmo');
    await pulsar(habitos.abrirBiblia);
    await estaEn('biblia');

    // En su pestaña todo sigue donde se dejó.
    await irA('inicio');
    await pulsar(comun.volver);
    await pulsar(habitos.verAgenda);
    await estaEn('agenda');
  });

  it('desde Sermones se busca, y se vuelve a Sermones', async () => {
    await abrir('sermones');
    await pulsar(sermones.buscar);
    await screen.findByLabelText(busqueda.campo);
    await pulsar(comun.volver);
    await screen.findByRole('header', { name: sermones.titulo });
  });
});
