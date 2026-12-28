// Recorrido del módulo: elegir traducción, abrir un libro, leer el capítulo y
// escribir una nota. El texto público llega por REST; la nota se cifra y pasa
// por el motor. Aquí se comprueba que las dos mitades conviven.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { useQueryClient } from '@tanstack/react-query';
import { ScrollView } from 'react-native';

import type { PorSeguir } from '@shared/navigation/tipos';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';

import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import {
  crearServidorEnMemoria,
  type ServidorEnMemoria,
} from '@shared/services/sync/__tests__/servidorEnMemoria';
import es from '@shared/i18n/locales/es.json';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { bajarHasta, seAbrePor } from '@shared/testing/desplazamiento';
import { renderizar } from '@shared/testing/renderizar';
import { llaveDePrueba } from '@shared/testing/llave';
import { coloresClaro, espaciado } from '@shared/theme/tokens';

import { claveSinTraduccion } from '../models/biblia';
import { crearRepositorioMarcasBiblicas } from '../repositories/repositorioMarcasBiblicas';
import { BibliaContenedor } from '../screens/BibliaContenedor';

const USUARIO = 'usuario-1';
// El texto público llega por REST. Se sirve desde aquí, con contenido
// inventado: el proyecto no incrusta texto bíblico sin resolver su licencia.
const mockPeticion = jest.fn();
jest.mock('@shared/services/supabase/rest', () => ({
  crearClienteRest: () => ({
    peticion: (parametros: unknown) => mockPeticion(parametros),
    comoError: () => new Error('fallo del servidor'),
  }),
}));

let servidor: ServidorEnMemoria;
let sincronizacion: Sincronizacion;

beforeEach(async () => {
  bloquear();
  await olvidarDispositivo();
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });

  const almacen = crearAlmacenEnMemoria();
  servidor = crearServidorEnMemoria();
  sincronizacion = crearSincronizacionDePrueba({
    almacen,
    usuarioId: USUARIO,
    remoto: servidor,
    dispositivoId: 'dispositivo-1',
  });

  mockPeticion.mockImplementation(async ({ ruta }: { ruta: string }) => {
    if (ruta.includes('bible_translations')) {
      return {
        estado: 200,
        codigo: null,
        filas: [
          {
            id: 't1',
            code: 'prueba',
            name: 'Traducción de prueba',
            language_code: 'es',
            offline_available: false,
          },
        ],
      };
    }
    if (ruta.includes('bible_books')) {
      return {
        estado: 200,
        codigo: null,
        filas: [
          {
            book_code: 'LBR',
            book_name: 'Libro de prueba',
            testament: 'nuevo',
            book_order: 1,
            chapter_count: 3,
          },
        ],
      };
    }
    return {
      estado: 200,
      codigo: null,
      filas: [
        {
          book_code: 'LBR',
          chapter_number: 1,
          verse_number: 1,
          verse_text: 'Primer versículo de prueba.',
        },
      ],
    };
  });
});

const construir = async (): Promise<Sincronizacion> => sincronizacion;
const laPestana = (porSeguir?: PorSeguir) => (
  <ProveedorSincronizacion usuarioId={USUARIO} dispositivoId="dispositivo-1" construir={construir}>
    <BibliaContenedor porSeguir={porSeguir} />
  </ProveedorSincronizacion>
);
const montar = (porSeguir?: PorSeguir) => renderizar(laPestana(porSeguir));

async function abrirCapitulo(): Promise<void> {
  fireEvent.press(await screen.findByRole('button', { name: 'Traducción de prueba' }));
  fireEvent.press(await screen.findByRole('button', { name: 'Libro de prueba' }));
  fireEvent.press(await screen.findByRole('button', { name: 'Capítulo 1' }));
  await screen.findByText(/Primer versículo/);
}

describe('leer', () => {
  it('elegir traducción lleva a los libros y abrir un libro al capítulo', async () => {
    montar();

    await abrirCapitulo();

    expect(screen.getByText(/Primer versículo/)).toBeTruthy();
  });

  it('el capítulo se puede leer sin haber escrito ninguna nota', async () => {
    montar();

    await abrirCapitulo();

    expect(screen.getByText(/Todavía no has escrito nada sobre este capítulo/)).toBeTruthy();
  });
});

describe('un pasaje enlazado desde otro sitio, sin decir en qué traducción', () => {
  const enlazado = (capitulo: number): PorSeguir => ({
    clave: claveSinTraduccion({ libro: 'LBR', capitulo }),
    regresar: true,
  });
  const una = (id: string) => ({
    id,
    code: id,
    name: `Traducción ${id}`,
    language_code: 'es',
    offline_available: false,
  });
  /** Cada una con su texto, y solo el primer capítulo. */
  const conTraducciones = (traducciones: () => Promise<readonly object[]>) => {
    const deSiempre = mockPeticion.getMockImplementation()!;
    mockPeticion.mockImplementation(async (peticion: { ruta: string }) => {
      const { ruta } = peticion;
      if (ruta.includes('bible_translations')) {
        return { estado: 200, codigo: null, filas: await traducciones() };
      }
      if (!ruta.includes('bible_verses')) return deSiempre(peticion);
      const enCual = /translation_id=eq\.(\w+)/.exec(ruta)?.[1] ?? '';
      const filas = ruta.includes('chapter_number=eq.1')
        ? [
            {
              book_code: 'LBR',
              chapter_number: 1,
              verse_number: 1,
              verse_text: `Como lo dice ${enCual}.`,
            },
          ]
        : [];
      return { estado: 200, codigo: null, filas };
    });
  };

  it('se lee en la que se está usando', async () => {
    conTraducciones(async () => [una('t1'), una('t2')]);
    const { rerender } = montar();
    fireEvent.press(await screen.findByRole('button', { name: 'Traducción t2' }));
    await screen.findByRole('button', { name: 'Libro de prueba' });

    rerender(laPestana(enlazado(1)));
    expect(await screen.findByText(/Como lo dice t2/)).toBeTruthy();
  });

  it('si no se ha elegido ninguna, espera a saber cuáles hay', async () => {
    let llegan: () => void = () => undefined;
    const esperar = new Promise<void>((seguir) => (llegan = seguir));
    conTraducciones(async () => {
      await esperar;
      return [una('t1')];
    });
    montar(enlazado(1));
    await act(async () => new Promise((seguir) => setTimeout(seguir, 30)));
    // Pedirlo sin saber en cuál no traería nada.
    expect(mockPeticion.mock.calls.some(([{ ruta }]) => ruta.includes('bible_verses'))).toBe(false);

    await act(async () => llegan());
    expect(await screen.findByText(/Como lo dice t1/)).toBeTruthy();
  });

  it('si no hay ninguna, se dice', async () => {
    conTraducciones(async () => []);
    montar(enlazado(1));
    expect(await screen.findByText(es.biblia.sinTraducciones)).toBeTruthy();
  });

  it('si la que hay no lo trae, se dice en vez de dejar la página en blanco', async () => {
    conTraducciones(async () => [una('t1')]);
    montar(enlazado(9));
    expect(await screen.findByText(es.biblia.sinCapitulo)).toBeTruthy();
    // Ni se ofrece guardar por dónde se va de lo que no se puede leer.
    expect(screen.queryByRole('button', { name: es.biblia.marcas.marcar })).toBeNull();
  });
});

describe('notas sobre el pasaje', () => {
  it('se escriben, se ven y no salen en claro del dispositivo', async () => {
    montar();
    await abrirCapitulo();

    fireEvent.changeText(
      screen.getByLabelText('Tu nota sobre este pasaje'),
      'Esto me recordó a mi hermano.',
    );
    fireEvent.press(screen.getByRole('button', { name: 'Guardar nota' }));

    expect(await screen.findByText('Esto me recordó a mi hermano.')).toBeTruthy();

    await sincronizacion.motor.sincronizar();
    const crudo = JSON.stringify(servidor.filas());
    expect(crudo).not.toContain('mi hermano');
    // La referencia sí viaja: es lo que sitúa la nota en su pasaje.
    expect(crudo).toContain('LBR');
  });

  it('el texto bíblico no se guarda como contenido del usuario', async () => {
    // No pertenece a la persona (Documento 12). Solo su nota se sincroniza.
    montar();
    await abrirCapitulo();
    fireEvent.changeText(screen.getByLabelText('Tu nota sobre este pasaje'), 'Una nota');
    fireEvent.press(screen.getByRole('button', { name: 'Guardar nota' }));
    await screen.findByText('Una nota');

    await sincronizacion.motor.sincronizar();

    expect(servidor.filas()).toHaveLength(1);
    expect(JSON.stringify(servidor.filas())).not.toContain('Primer versículo');
  });

  it('no deja guardar una nota vacía', async () => {
    montar();
    await abrirCapitulo();

    fireEvent.press(screen.getByRole('button', { name: 'Guardar nota' }));

    expect(await screen.findByText('Escribe la nota antes de guardarla.')).toBeTruthy();
  });
});

describe('sin conexión', () => {
  it('lo dice con claridad en vez de mostrar un error técnico', async () => {
    mockPeticion.mockImplementation(async () => ({ estado: 503, codigo: null, filas: [] }));
    montar();

    expect(await screen.findByText(es.biblia.librosSinConexion)).toBeTruthy();
  });
});

describe('pasar de capítulo', () => {
  const { biblia, salida } = es;
  const boton = (nombre: string) => screen.queryByRole('button', { name: nombre });
  const pulsar = async (nombre: string) =>
    void fireEvent.press(await screen.findByRole('button', { name: nombre }));
  const estaEn = async (titulo: string) => {
    expect(await screen.findByRole('header', { name: titulo })).toBeTruthy();
    // El título sale antes de saber si había algo a medias.
    await screen.findByLabelText(biblia.campoNota);
  };
  /** El texto de cada capítulo dice de cuál es. */
  const versiculo = (libro: string, capitulo: number) => `Un versículo de ${libro} ${capitulo}.`;

  beforeEach(() => {
    const otras = mockPeticion.getMockImplementation();
    mockPeticion.mockImplementation(async (peticion: { ruta: string }) => {
      const { ruta } = peticion;
      if (ruta.includes('bible_books')) {
        const libro = (codigo: string, orden: number, capitulos: number) => ({
          book_code: codigo,
          book_name: `Libro ${codigo}`,
          testament: 'nuevo',
          book_order: orden,
          chapter_count: capitulos,
        });
        return {
          estado: 200,
          codigo: null,
          filas: [libro('UNO', 1, 2), libro('DOS', 2, 1), libro('TRES', 3, 2)],
        };
      }
      if (ruta.includes('bible_verses')) {
        const codigo = /book_code=eq\.(\w+)/.exec(ruta)?.[1] ?? '';
        const numero = Number(/chapter_number=eq\.(\d+)/.exec(ruta)?.[1]);
        return {
          estado: 200,
          codigo: null,
          filas: [
            {
              book_code: codigo,
              chapter_number: numero,
              verse_number: 1,
              verse_text: versiculo(codigo, numero),
            },
          ],
        };
      }
      return otras?.(peticion);
    });
  });

  const abrir = async (libro: string): Promise<void> => {
    montar();
    await pulsar('Traducción de prueba');
    await pulsar(libro);
    await pulsar('Capítulo 1');
    await estaEn(`${libro} 1`);
  };

  it('adelante y atrás, cada uno con su texto', async () => {
    await abrir('Libro UNO');
    expect(await screen.findByText(new RegExp(versiculo('UNO', 1)))).toBeTruthy();

    await pulsar('Libro UNO 2');
    await estaEn('Libro UNO 2');
    expect(await screen.findByText(new RegExp(versiculo('UNO', 2)))).toBeTruthy();
    expect(screen.queryByText(new RegExp(versiculo('UNO', 1)))).toBeNull();

    await pulsar('Libro UNO 1');
    await estaEn('Libro UNO 1');
    expect(await screen.findByText(new RegExp(versiculo('UNO', 1)))).toBeTruthy();
  });

  it('al acabar un libro sigue el siguiente, y al volver se entra por el final', async () => {
    await abrir('Libro UNO');
    await pulsar('Libro UNO 2');
    await pulsar('Libro DOS 1');
    await estaEn('Libro DOS 1');
    expect(await screen.findByText(new RegExp(versiculo('DOS', 1)))).toBeTruthy();

    await pulsar('Libro UNO 2');
    await estaEn('Libro UNO 2');
  });

  it('en los extremos no ofrece ir a donde no hay nada', async () => {
    await abrir('Libro UNO');
    const alPrincipio = screen.getAllByRole('button').map((uno) => uno.props.accessibilityHint);
    expect(alPrincipio).toContain(biblia.capituloSiguiente);
    expect(alPrincipio).not.toContain(biblia.capituloAnterior);

    await pulsar(biblia.volverALibros);
    await pulsar('Libro TRES');
    await pulsar('Capítulo 2');
    await estaEn('Libro TRES 2');
    const alFinal = screen.getAllByRole('button').map((uno) => uno.props.accessibilityHint);
    expect(alFinal).toContain(biblia.capituloAnterior);
    expect(alFinal).not.toContain(biblia.capituloSiguiente);
  });

  it('se empieza por el capítulo que se elija', async () => {
    montar();
    await pulsar('Traducción de prueba');
    await pulsar('Libro UNO');

    expect(await screen.findByRole('header', { name: 'Libro UNO' })).toBeTruthy();
    expect(screen.getByText(biblia.elegirCapitulo)).toBeTruthy();
    expect(boton('Capítulo 1')).toBeTruthy();
    expect(boton('Capítulo 3')).toBeNull();
    await pulsar('Capítulo 2');

    await estaEn('Libro UNO 2');
    expect(await screen.findByText(new RegExp(versiculo('UNO', 2)))).toBeTruthy();
  });

  it('un libro de un solo capítulo se abre sin preguntar', async () => {
    montar();
    await pulsar('Traducción de prueba');
    await pulsar('Libro DOS');
    await estaEn('Libro DOS 1');

    // Y al volver tampoco hay una lista de uno.
    await pulsar('Volver');
    expect(await screen.findByRole('button', { name: 'Libro TRES' })).toBeTruthy();
  });

  it('volver lleva a los capítulos del libro que se lee, y después a los libros', async () => {
    await abrir('Libro UNO');
    await pulsar('Libro UNO 2');
    await pulsar('Libro DOS 1');
    await pulsar('Libro TRES 1');
    await estaEn('Libro TRES 1');

    await pulsar('Volver');
    expect(await screen.findByRole('header', { name: 'Libro TRES' })).toBeTruthy();
    expect(boton('Capítulo 2')).toBeTruthy();

    await pulsar('Volver');
    expect(await screen.findByRole('button', { name: 'Libro UNO' })).toBeTruthy();
  });

  it('los libros y los capítulos están donde se dejaron', async () => {
    montar();
    await pulsar('Traducción de prueba');
    await pulsar('Libro UNO');
    await screen.findByRole('button', { name: 'Capítulo 1' });
    bajarHasta(300);
    await pulsar('Capítulo 1');
    await estaEn('Libro UNO 1');
    await pulsar('Volver');
    await screen.findByRole('button', { name: 'Capítulo 1' });
    expect(seAbrePor()).toBe(300);

    await pulsar('Volver');
    await screen.findByRole('button', { name: 'Libro UNO' });
    bajarHasta(700);
    // En otro libro, el sitio de este no dice nada.
    await pulsar('Libro TRES');
    await screen.findByRole('button', { name: 'Capítulo 1' });
    expect(seAbrePor()).toBe(0);
    await pulsar('Volver');
    await screen.findByRole('button', { name: 'Libro UNO' });
    expect(seAbrePor()).toBe(700);
  });

  it('de un capítulo se puede ir derecho a los libros', async () => {
    await abrir('Libro UNO');

    await pulsar(biblia.volverALibros);

    expect(await screen.findByRole('button', { name: 'Libro TRES' })).toBeTruthy();
  });

  it('un refresco sin red no se lleva ni los capítulos ni los libros', async () => {
    let releer = async (): Promise<void> => undefined;
    const ConAcceso = () => {
      const consultas = useQueryClient();
      releer = () => consultas.invalidateQueries();
      return laPestana();
    };
    renderizar(<ConAcceso />);
    await pulsar('Traducción de prueba');
    await pulsar('Libro UNO');
    await screen.findByRole('button', { name: 'Capítulo 1' });
    mockPeticion.mockImplementation(async () => ({ estado: 503, codigo: null, filas: [] }));

    await act(async () => {
      await releer();
      // Lo que se pinta va un paso por detrás de lo que se pide.
      await new Promise((seguir) => setTimeout(seguir, 50));
    });

    expect(boton('Capítulo 2')).toBeTruthy();
    await pulsar('Volver');
    expect(await screen.findByRole('button', { name: 'Libro TRES' })).toBeTruthy();
    expect(screen.queryByText(biblia.sinConexion)).toBeNull();
  });

  it('cada nota se queda en su capítulo', async () => {
    await abrir('Libro UNO');
    fireEvent.changeText(screen.getByLabelText(biblia.campoNota), 'La del primero');
    await pulsar(biblia.guardarNota);
    expect(await screen.findByText('La del primero')).toBeTruthy();

    await pulsar('Libro UNO 2');
    await estaEn('Libro UNO 2');
    expect(await screen.findByText(biblia.sinNotas)).toBeTruthy();
    expect(screen.queryByText('La del primero')).toBeNull();
    fireEvent.changeText(screen.getByLabelText(biblia.campoNota), 'La del segundo');
    await pulsar(biblia.guardarNota);
    expect(await screen.findByText('La del segundo')).toBeTruthy();

    const notas = await sincronizacion.almacen.listar('bible_notes');
    expect(notas.map(({ metadatos }) => metadatos['chapter_number']).sort()).toEqual([1, 2]);
  });

  it('con una nota a medias pregunta antes, y seguir la deja como estaba', async () => {
    await abrir('Libro UNO');
    fireEvent.changeText(screen.getByLabelText(biblia.campoNota), 'Sin terminar');

    await pulsar('Libro UNO 2');
    expect(await screen.findByText(salida.titulo)).toBeTruthy();
    await pulsar(salida.seguir);
    await estaEn('Libro UNO 1');
    expect(screen.getByLabelText(biblia.campoNota).props.value).toBe('Sin terminar');

    await pulsar('Libro UNO 2');
    await pulsar(salida.salir);
    await estaEn('Libro UNO 2');
    expect((await screen.findByLabelText(biblia.campoNota)).props.value).toBe('');
    await waitFor(async () => expect(await sincronizacion.almacen.listarBorradores()).toEqual([]));
  });

  it('lo que falló en un capítulo no se enseña en otro', async () => {
    await abrir('Libro UNO');
    jest
      .spyOn(sincronizacion.motor, 'registrarCambioLocal')
      .mockRejectedValueOnce(new Error('disco lleno'));
    await pulsar(biblia.marcas.marcar);
    expect(await screen.findByText(es.errores.cambio)).toBeTruthy();

    await pulsar('Libro UNO 2');
    await estaEn('Libro UNO 2');
    expect(screen.queryByText(es.errores.cambio)).toBeNull();
    jest.restoreAllMocks();
  });

  it('tampoco al llegar al otro desde Inicio', async () => {
    const { rerender } = montar({ clave: 't1:UNO:1' });
    await estaEn('Libro UNO 1');
    jest
      .spyOn(sincronizacion.motor, 'registrarCambioLocal')
      .mockRejectedValueOnce(new Error('disco lleno'));
    await pulsar(biblia.marcas.marcar);
    expect(await screen.findByText(es.errores.cambio)).toBeTruthy();

    rerender(laPestana({ clave: 't1:UNO:2' }));

    await estaEn('Libro UNO 2');
    expect(screen.queryByText(es.errores.cambio)).toBeNull();
    jest.restoreAllMocks();
  });

  it('sin red se puede seguir pasando: las notas de los demás están aquí', async () => {
    await abrir('Libro UNO');
    mockPeticion.mockImplementation(async () => ({ estado: 503, codigo: null, filas: [] }));

    await pulsar('Libro UNO 2');
    await estaEn('Libro UNO 2');
    expect(await screen.findByText(biblia.sinConexion)).toBeTruthy();

    await pulsar('Libro UNO 1');
    // Este ya se había leído.
    expect(await screen.findByText(new RegExp(versiculo('UNO', 1)))).toBeTruthy();
  });

  it('mientras no se sabe qué libros hay, no inventa a dónde ir', async () => {
    mockPeticion.mockImplementation(async () => ({ estado: 503, codigo: null, filas: [] }));

    montar({ clave: 't1:UNO:2' });

    expect(await screen.findByText(biblia.sinConexion)).toBeTruthy();
    expect(boton('UNO 1')).toBeNull();
    expect(boton('UNO 3')).toBeNull();
    // Tampoco una lista de capítulos: volver lleva a los libros, y lo dice.
    await pulsar('Volver');
    expect(await screen.findByText(biblia.librosSinConexion)).toBeTruthy();
    expect(screen.queryByLabelText(biblia.campoNota)).toBeNull();
  });
});

describe('una nota a medias', () => {
  const NOTA = 'Esto me recordó a mi hermano.';
  const EL_CAPITULO = 't1:LBR:1';
  const { biblia, borradores, salida } = es;
  const aMedias = () => sincronizacion.almacen.listarBorradores();
  const sinNadaAMedias = () => waitFor(async () => expect(await aMedias()).toEqual([]));
  const pulsar = async (nombre: string) =>
    void fireEvent.press(await screen.findByRole('button', { name: nombre }));
  const escribir = async (texto: string) =>
    void fireEvent.changeText(await screen.findByLabelText(biblia.campoNota), texto);
  const escrito = async (): Promise<string> =>
    (await screen.findByLabelText(biblia.campoNota)).props.value;
  const sinRed = () =>
    mockPeticion.mockImplementation(async () => ({ estado: 503, codigo: null, filas: [] }));
  /** El sistema cierra la aplicación con algo escrito y sin guardar. */
  const dejar = async (): Promise<void> => {
    montar();
    await abrirCapitulo();
    await escribir(NOTA);
    screen.unmount();
    await waitFor(async () => expect(await aMedias()).toHaveLength(1));
  };
  /** Lo que se lee, en el orden en que está. */
  const enOrden = (): string => JSON.stringify(screen.toJSON());

  it('vuelve al abrir el capítulo, encima del texto para no tener que buscarla', async () => {
    await dejar();
    expect(JSON.stringify(await aMedias())).not.toContain('hermano');

    montar();
    await abrirCapitulo();

    expect(screen.getByText(borradores.recuperado)).toBeTruthy();
    expect(await escrito()).toBe(NOTA);
    expect(enOrden().indexOf(biblia.campoNota)).toBeLessThan(enOrden().indexOf('Primer vers'));
    expect(screen.queryByText(biblia.sinNotas)).toBeNull();
  });

  it('sin nada a medias, primero va el texto', async () => {
    montar();
    await abrirCapitulo();

    expect(enOrden().indexOf('Primer vers')).toBeLessThan(enOrden().indexOf(biblia.campoNota));
  });

  it('se va derecho a ella, y sin conexión también se ve y se guarda', async () => {
    await dejar();
    sinRed();

    montar({ clave: EL_CAPITULO });
    expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
    expect(await escrito()).toBe(NOTA);
    expect(await screen.findByText(biblia.sinConexion)).toBeTruthy();
    // Sin texto delante no hay un punto de lectura que guardar.
    expect(screen.queryByRole('button', { name: biblia.marcas.marcar })).toBeNull();

    await pulsar(biblia.guardarNota);

    expect(await screen.findByText(NOTA)).toBeTruthy();
    expect(await escrito()).toBe('');
    expect(screen.queryByText(borradores.recuperado)).toBeNull();
    await sinNadaAMedias();
    const [nota] = await sincronizacion.almacen.listar('bible_notes');
    expect(nota?.metadatos).toMatchObject({
      book_code: 'LBR',
      chapter_number: 1,
      translation_id: 't1',
    });
    // Lo siguiente que se escriba es otra nota.
    await escribir('Y otra cosa');
    await pulsar(biblia.guardarNota);
    expect(await screen.findByText('Y otra cosa')).toBeTruthy();
    expect(screen.getByText(NOTA)).toBeTruthy();
  });

  it('no espera a que llegue el texto', async () => {
    await dejar();
    mockPeticion.mockImplementation(() => new Promise(() => undefined));

    montar({ clave: EL_CAPITULO });

    expect(await escrito()).toBe(NOTA);
    expect(screen.getByText(biblia.cargandoCapitulo)).toBeTruthy();
  });

  it('salir sin guardar la suelta', async () => {
    await dejar();
    montar({ clave: EL_CAPITULO });
    await screen.findByText(borradores.recuperado);

    await pulsar(biblia.volverALibros);
    await pulsar(salida.salir);

    // Se vuelve a los libros de esa traducción, no a elegirla otra vez.
    await pulsar('Libro de prueba');
    await pulsar('Capítulo 1');
    expect(await escrito()).toBe('');
    await sinNadaAMedias();
  });

  it('unos espacios no son una nota', async () => {
    montar();
    await abrirCapitulo();
    await escribir('   ');
    screen.unmount();

    await act(async () => new Promise((seguir) => setTimeout(seguir, 50)));
    expect(await aMedias()).toEqual([]);
  });

  it('es de su capítulo: en otro no aparece', async () => {
    await dejar();

    montar({ clave: 't1:LBR:2' });

    expect(await screen.findByText('Libro de prueba 2')).toBeTruthy();
    expect(await escrito()).toBe('');
  });

  it('si no se pudo guardar, la copia se queda', async () => {
    await dejar();
    montar({ clave: EL_CAPITULO });
    await screen.findByText(borradores.recuperado);
    jest
      .spyOn(sincronizacion.motor, 'registrarCambioLocal')
      .mockRejectedValueOnce(new Error('disco lleno'));

    await pulsar(biblia.guardarNota);

    expect(await screen.findByText(es.errores.guardar)).toBeTruthy();
    expect(await escrito()).toBe(NOTA);
    expect(await aMedias()).toHaveLength(1);
    jest.restoreAllMocks();
  });

  describe('con otro capítulo abierto en la pestaña', () => {
    it('si solo se estaba leyendo, se cambia por el suyo', async () => {
      await dejar();
      const { rerender } = montar({ clave: 't1:LBR:2' });
      await screen.findByText('Libro de prueba 2');

      rerender(laPestana({ clave: EL_CAPITULO }));

      expect(await screen.findByText('Libro de prueba 1')).toBeTruthy();
      expect(await escrito()).toBe(NOTA);
    });

    it('si tiene algo escrito, sigue ahí', async () => {
      await dejar();
      const { rerender } = montar({ clave: 't1:LBR:2' });
      await screen.findByText('Libro de prueba 2');
      await escribir('Otra cosa');

      rerender(laPestana({ clave: EL_CAPITULO }));

      await act(async () => new Promise((seguir) => setTimeout(seguir, 50)));
      expect(screen.getByText('Libro de prueba 2')).toBeTruthy();
      expect(await escrito()).toBe('Otra cosa');
    });

    it('cerrado el que tenía algo, ya se puede', async () => {
      await dejar();
      const { rerender } = montar({ clave: 't1:LBR:2' });
      await screen.findByText('Libro de prueba 2');
      await escribir('Otra cosa');
      await pulsar('Volver');
      await pulsar(salida.salir);
      await screen.findByRole('button', { name: 'Capítulo 3' });

      rerender(laPestana({ clave: EL_CAPITULO }));

      expect(await screen.findByText('Libro de prueba 1')).toBeTruthy();
      expect(await escrito()).toBe(NOTA);
    });
  });

  it('perder la red mientras se escribe no se lleva ni el texto ni la nota', async () => {
    // Al desbloquear se vuelve a pedir todo, y puede no haber red.
    let releer = async (): Promise<void> => undefined;
    const ConAcceso = () => {
      const consultas = useQueryClient();
      releer = () => consultas.invalidateQueries();
      return laPestana();
    };
    renderizar(<ConAcceso />);
    await abrirCapitulo();
    await escribir(NOTA);
    sinRed();

    await act(async () => {
      await releer();
      // Lo que se pinta va un paso por detrás de lo que se pide.
      await new Promise((seguir) => setTimeout(seguir, 50));
    });

    expect(screen.getByText(/Primer versículo/)).toBeTruthy();
    expect(await escrito()).toBe(NOTA);
    expect(screen.queryByText(biblia.sinConexion)).toBeNull();
  });
});

describe('subrayar un pasaje', () => {
  const pulsar = async (nombre: string | RegExp) => {
    const boton = await screen.findByRole('button', { name: nombre });
    await act(async () => {
      fireEvent.press(boton);
    });
  };

  it('tocar un versículo ofrece los colores', async () => {
    montar();
    await abrirCapitulo();

    await act(async () => {
      fireEvent.press(screen.getByText(/Primer versículo/));
    });

    expect(await screen.findByRole('button', { name: 'Amarillo' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Solo subrayado' })).toBeTruthy();
  });

  it('elegir un color cierra la paleta y deja el versículo marcado', async () => {
    // La paleta se cierra porque lo que se ha venido a hacer es leer: dejarla
    // abierta taparía el texto.
    montar();
    await abrirCapitulo();

    await act(async () => {
      fireEvent.press(screen.getByText(/Primer versículo/));
    });
    await pulsar('Amarillo');

    await esperarQueSeVaya(() => screen.queryByRole('button', { name: 'Verde' }));

    // Y al volver a abrirla ya se puede quitar: la marca está ahí.
    await act(async () => {
      fireEvent.press(screen.getByText(/Primer versículo/));
    });
    expect(
      await screen.findByRole('button', { name: 'Quitar el subrayado: Amarillo' }),
    ).toBeTruthy();
  });

  it('el versículo queda pintado del color elegido', async () => {
    // Es lo único que hace visible un subrayado: sin comprobarlo, la función
    // podría guardarlo todo bien y no pintar nada.
    montar();
    await abrirCapitulo();

    const antes = screen.getByText(/Primer versículo/).props.style;
    expect(JSON.stringify(antes ?? {})).not.toContain('backgroundColor');

    await act(async () => {
      fireEvent.press(screen.getByText(/Primer versículo/));
    });
    await pulsar('Amarillo');

    await waitFor(() => {
      const despues = screen.getByText(/Primer versículo/).props.style;
      expect(JSON.stringify(despues)).toContain('backgroundColor');
    });
  });

  it('dos colores sobre el mismo versículo: manda el último', async () => {
    // El esquema permite subrayados superpuestos a propósito —fundirlos
    // perdería lo que la persona marcó—, así que hay que decidir cuál se ve.
    // El último, como con dos rotuladores sobre papel.
    montar();
    await abrirCapitulo();

    await act(async () => {
      fireEvent.press(screen.getByText(/Primer versículo/));
    });
    await pulsar('Amarillo');
    const conAmarillo = JSON.stringify(screen.getByText(/Primer versículo/).props.style);

    await act(async () => {
      fireEvent.press(screen.getByText(/Primer versículo/));
    });
    await pulsar('Verde');

    await waitFor(() => {
      const conVerde = JSON.stringify(screen.getByText(/Primer versículo/).props.style);
      expect(conVerde).toContain('backgroundColor');
      expect(conVerde).not.toBe(conAmarillo);
    });
  });

  it('el estilo «solo subrayado» no tiñe la página', async () => {
    // Existe para quien prefiere no llenar su Biblia de color.
    montar();
    await abrirCapitulo();

    await act(async () => {
      fireEvent.press(screen.getByText(/Primer versículo/));
    });
    await pulsar('Solo subrayado');

    await waitFor(() => {
      const estilo = JSON.stringify(screen.getByText(/Primer versículo/).props.style);
      expect(estilo).toContain('underline');
      expect(estilo).not.toContain('backgroundColor');
    });
  });

  it('lo que se escribe al subrayar no sale en claro del dispositivo', async () => {
    // El servidor puede ver qué pasaje marcaste; lo que pensaste de él, no.
    montar();
    await abrirCapitulo();

    await act(async () => {
      fireEvent.press(screen.getByText(/Primer versículo/));
    });
    await pulsar('Verde');

    await act(async () => {
      await sincronizacion.motor.sincronizar();
    });

    const enElServidor = JSON.stringify(servidor.filas());
    // La referencia sí está, y es a propósito: hace falta para pintar el
    // capítulo sin descifrarlo todo.
    expect(enElServidor).toContain('LBR');
    expect(enElServidor).toContain('verde');
  });

  it('quitar el subrayado lo devuelve a como estaba', async () => {
    montar();
    await abrirCapitulo();

    await act(async () => {
      fireEvent.press(screen.getByText(/Primer versículo/));
    });
    await pulsar('Amarillo');
    await act(async () => {
      fireEvent.press(screen.getByText(/Primer versículo/));
    });
    await pulsar('Quitar el subrayado: Amarillo');

    await act(async () => {
      fireEvent.press(screen.getByText(/Primer versículo/));
    });
    await esperarQueSeVaya(() =>
      screen.queryByRole('button', { name: 'Quitar el subrayado: Amarillo' }),
    );
  });
});

describe('dónde lo dejé', () => {
  const { biblia, errores, comun } = es;
  const { marcadores: DONDE, marcar, quitarMarcador } = biblia.marcas;
  const boton = (nombre: string) => screen.queryByRole('button', { name: nombre });
  const pulsar = async (nombre: string) =>
    void fireEvent.press(await screen.findByRole('button', { name: nombre }));
  const traduccion = (id: string) => ({
    id,
    code: id,
    name: `Traducción ${id}`,
    language_code: 'es',
    offline_available: false,
  });
  let traducciones = [traduccion('t1')];
  const conRed = () =>
    mockPeticion.mockImplementation(async ({ ruta }: { ruta: string }) => ({
      estado: 200,
      codigo: null,
      filas: ruta.includes('bible_translations')
        ? traducciones
        : ruta.includes('bible_books')
          ? ['RUT', 'JHN'].map((codigo, orden) => ({
              book_code: codigo,
              book_name: `Libro ${codigo}`,
              testament: 'nuevo',
              book_order: orden,
              chapter_count: 4,
            }))
          : [{ book_code: 'RUT', chapter_number: 1, verse_number: 1, verse_text: 'Un texto.' }],
    }));

  beforeEach(() => {
    traducciones = [traduccion('t1')];
    conRed();
  });

  /** Lo deja guardado y cierra la aplicación. */
  const guardarEn = async (
    capitulos: readonly (readonly [string, number])[],
    traduccionId = 't1',
  ): Promise<void> => {
    for (const [libro, capitulo] of capitulos) {
      montar({ clave: [traduccionId, libro, capitulo].join(':') });
      await pulsar(marcar);
      await screen.findByRole('button', { name: quitarMarcador });
      screen.unmount();
    }
  };

  it('se ve al entrar en la Biblia y se sigue con un toque', async () => {
    await guardarEn([['RUT', 3]]);

    montar();
    expect(await screen.findByRole('header', { name: DONDE })).toBeTruthy();
    // Aún no se ha elegido traducción: el nombre es el de siempre.
    await pulsar('Rut 3');

    expect(await screen.findByRole('header', { name: 'Libro RUT 3' })).toBeTruthy();
    expect(await screen.findByText(/Un texto/)).toBeTruthy();
    // Y volver lleva a los capítulos de ese libro, con el suyo señalado.
    await pulsar('Volver');
    expect(await screen.findByRole('button', { name: 'Capítulo 3, con marcador' })).toBeTruthy();
    expect(boton('Capítulo 2')).toBeTruthy();
  });

  it('también está encima de los libros, y lo último va primero', async () => {
    await guardarEn([
      ['RUT', 1],
      ['JHN', 2],
      ['RUT', 4],
    ]);

    montar();
    await pulsar('Traducción t1');
    await screen.findByRole('button', { name: 'Libro JHN' });

    const nombres = screen.getAllByRole('button').map((uno) => uno.props.accessibilityLabel);
    expect(nombres).toEqual(['Libro RUT 4', 'Libro JHN 2', 'Libro RUT', 'Libro JHN']);
    // El anterior del mismo libro no se ha perdido.
    await pulsar('Libro RUT');
    expect(await screen.findByRole('button', { name: 'Capítulo 1, con marcador' })).toBeTruthy();
    expect(boton('Capítulo 4, con marcador')).toBeTruthy();
  });

  it('sin nada guardado no aparece', async () => {
    montar();
    expect(await screen.findByRole('button', { name: 'Traducción t1' })).toBeTruthy();
    expect(screen.queryByText(DONDE)).toBeNull();

    await pulsar('Traducción t1');
    expect(await screen.findByRole('button', { name: 'Libro RUT' })).toBeTruthy();
    expect(screen.queryByText(DONDE)).toBeNull();
  });

  it('al quitar el marcador desaparece', async () => {
    await guardarEn([['RUT', 3]]);
    montar();
    await pulsar('Rut 3');
    await pulsar(quitarMarcador);
    await screen.findByRole('button', { name: marcar });

    await pulsar(biblia.volverALibros);

    expect(await screen.findByRole('button', { name: 'Libro RUT' })).toBeTruthy();
    expect(screen.queryByText(DONDE)).toBeNull();
  });

  it('no espera a la red', async () => {
    await guardarEn([['RUT', 3]]);
    mockPeticion.mockImplementation(() => new Promise(() => undefined));

    montar();

    expect(await screen.findByRole('button', { name: 'Rut 3' })).toBeTruthy();
    expect(screen.getByText(biblia.cargandoLibros)).toBeTruthy();
  });

  it('sin red sigue ahí', async () => {
    await guardarEn([['RUT', 3]]);
    mockPeticion.mockImplementation(async () => ({ estado: 503, codigo: null, filas: [] }));

    montar();

    expect(await screen.findByText(biblia.librosSinConexion)).toBeTruthy();
    expect(boton('Rut 3')).toBeTruthy();
    // Y volviendo la red, se sigue por donde se iba.
    conRed();
    await pulsar(comun.reintentar);
    expect(await screen.findByRole('button', { name: 'Traducción t1' })).toBeTruthy();
  });

  it('si no se pudo leer, lo dice y se puede volver a pedir', async () => {
    await guardarEn([['RUT', 3]]);
    const { almacen } = sincronizacion;
    const listar = almacen.listar.bind(almacen);
    const roto = jest.spyOn(almacen, 'listar').mockImplementation(async (tipo, opciones) => {
      if (tipo === 'bible_bookmarks') throw new Error('disco roto');
      return listar(tipo, opciones);
    });

    montar();
    expect(await screen.findByText(errores.cargar)).toBeTruthy();
    expect(screen.getByRole('header', { name: DONDE })).toBeTruthy();
    // Lo demás sigue sirviendo.
    expect(await screen.findByRole('button', { name: 'Traducción t1' })).toBeTruthy();

    roto.mockRestore();
    await pulsar(comun.reintentar);
    expect(await screen.findByRole('button', { name: 'Rut 3' })).toBeTruthy();
    expect(screen.queryByText(errores.cargar)).toBeNull();
  });

  it('con varias traducciones dice de cuál es, y se puede pasar a otra', async () => {
    traducciones = [traduccion('t1'), traduccion('t2')];
    await guardarEn([['RUT', 3]], 't2');
    await guardarEn([['JHN', 1]], 't1');

    montar();
    const rut = await screen.findByRole('button', { name: 'Rut 3' });
    expect((await screen.findAllByText('Traducción t2')).length).toBe(2);
    fireEvent.press(rut);
    await screen.findByRole('header', { name: 'Libro RUT 3' });
    await pulsar(biblia.volverALibros);

    // En los libros de una traducción, solo lo suyo, y sin repetir su nombre.
    expect(await screen.findByRole('header', { name: 'Traducción t2' })).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Libro RUT 3' })).toBeTruthy();
    expect(boton('Libro JHN 1')).toBeNull();
    expect(screen.getAllByText('Traducción t2')).toHaveLength(1);

    await pulsar('Volver');
    // Por su etiqueta: en «Dónde lo dejé» también se lee su nombre.
    fireEvent.press(await screen.findByLabelText('Traducción t1'));
    expect(await screen.findByRole('button', { name: 'Libro JHN 1' })).toBeTruthy();
    expect(boton('Libro RUT 3')).toBeNull();
  });

  it('con una sola traducción no hay otra a la que volver', async () => {
    montar();
    await pulsar('Traducción t1');

    expect(await screen.findByRole('button', { name: 'Libro RUT' })).toBeTruthy();
    expect(boton('Volver')).toBeNull();
  });
});

describe('repasar lo subrayado', () => {
  const { biblia, comun, errores } = es;
  const { titulo: LO_SUBRAYADO, ninguno: sinSubrayados } = biblia.subrayados;
  const { sinTexto, estilos } = biblia.marcas;
  const boton = (nombre: string | RegExp) => screen.queryByRole('button', { name: nombre });
  const pulsar = async (nombre: string) =>
    void fireEvent.press(await screen.findByRole('button', { name: nombre }));
  const traduccion = (id: string) => ({
    id,
    code: id,
    name: `Traducción ${id}`,
    language_code: 'es',
    offline_available: false,
  });
  let traducciones = [traduccion('t1')];
  const pedidos = () =>
    mockPeticion.mock.calls
      .map(([{ ruta }]: [{ ruta: string }]) => ruta)
      .filter((ruta) => ruta.includes('bible_verses'));
  const conRed = () =>
    mockPeticion.mockImplementation(async ({ ruta }: { ruta: string }) => {
      const libro = /book_code=eq\.(\w+)/.exec(ruta)?.[1] ?? '';
      const capitulo = /chapter_number=eq\.(\d+)/.exec(ruta)?.[1] ?? '';
      return {
        estado: 200,
        codigo: null,
        filas: ruta.includes('bible_translations')
          ? traducciones
          : ruta.includes('bible_books')
            ? ['RUT', 'JHN'].map((codigo, orden) => ({
                book_code: codigo,
                book_name: `Libro ${codigo}`,
                testament: 'nuevo',
                book_order: orden,
                chapter_count: 40,
              }))
            : Array.from({ length: 12 }, (_, i) => ({
                book_code: libro,
                chapter_number: Number(capitulo),
                verse_number: i + 1,
                verse_text: `Texto ${libro} ${capitulo} v${i + 1}.`,
              })),
      };
    });
  const sinRed = () =>
    mockPeticion.mockImplementation(async () => ({ estado: 503, codigo: null, filas: [] }));

  beforeEach(() => {
    mockPeticion.mockClear();
    traducciones = [traduccion('t1')];
    conRed();
  });

  /** Los deja subrayados sin pasar por la pantalla. */
  const subrayados = async (
    ...pasajes: readonly (readonly [
      libro: string,
      capitulo: number,
      versiculos: readonly number[],
      extra?: { traduccionId?: string; nota?: string },
    ])[]
  ): Promise<void> => {
    const repositorio = crearRepositorioMarcasBiblicas({
      almacen: sincronizacion.almacen,
      motor: sincronizacion.motor,
      usuarioId: USUARIO,
      claveNotas: () => claveDeDominio('notaBiblica'),
      claveHash: () => clavesDerivadas().claveHash,
    });
    for (const [libro, capitulo, versiculos, extra] of pasajes) {
      // Nadie marca dos pasajes en el mismo milisegundo, y aquí empatarían.
      await new Promise((listo) => setTimeout(listo, 3));
      for (const versiculo of versiculos) {
        await repositorio.subrayar({
          traduccionId: 't1',
          libro,
          capitulo,
          versiculoInicio: versiculo,
          versiculoFin: versiculo,
          estilo: 'amarillo',
          ...extra,
        });
      }
    }
  };

  it('lo que se subraya al leer se encuentra después, y se abre con un toque', async () => {
    montar({ clave: 't1:RUT:3' });
    fireEvent.press(await screen.findByText(/Texto RUT 3 v5/));
    await pulsar(estilos.verde);
    await waitFor(async () =>
      expect(await sincronizacion.almacen.listar('bible_highlights')).toHaveLength(1),
    );
    screen.unmount();

    montar();
    await pulsar(LO_SUBRAYADO);

    expect(await screen.findByRole('button', { name: 'Rut 3:5' })).toBeTruthy();
    // Con su color, y sin los versículos que no se marcaron.
    const texto = await screen.findByText(/Texto RUT 3 v5/);
    expect(JSON.stringify(texto.props.style)).toContain(coloresClaro.subrayados.verde);
    expect(screen.queryByText(/Texto RUT 3 v4/)).toBeNull();

    await pulsar('Rut 3:5');
    expect(await screen.findByRole('header', { name: 'Libro RUT 3' })).toBeTruthy();
    expect(await screen.findByText(/Texto RUT 3 v4/)).toBeTruthy();
  });

  it('tres versículos seguidos son un pasaje, y se cita como tal', async () => {
    await subrayados(['RUT', 3, [7, 5, 6]], ['JHN', 1, [2]], ['RUT', 3, [9]]);
    montar();
    await pulsar(LO_SUBRAYADO);

    expect(await screen.findByRole('button', { name: 'Rut 3:5-7, 9' })).toBeTruthy();
    const nombres = screen
      .getAllByRole('button')
      .map(({ props }) => props.accessibilityLabel)
      .filter((nombre) => /\d:\d/.test(nombre));
    expect(nombres).toEqual(['Rut 3:5-7, 9', 'Juan 1:2']);
    // En orden de lectura, no en el que se marcaron.
    const textos = (await screen.findAllByText(/Texto RUT 3/)).map((uno) =>
      [uno.props.children].flat(3).at(-1),
    );
    expect(textos).toEqual([5, 6, 7, 9].map((n) => `Texto RUT 3 v${n}.`));
  });

  it('de un capítulo muy subrayado se ve el principio, y cuántos faltan', async () => {
    await subrayados(['RUT', 3, [1, 2, 3, 4, 5, 6, 7]], ['JHN', 1, [1, 2, 3, 4, 5, 6]]);
    montar();
    await pulsar(LO_SUBRAYADO);

    expect(await screen.findByText('Y 2 versículos más')).toBeTruthy();
    expect(await screen.findByText('Y 1 versículo más')).toBeTruthy();
    expect(screen.getByText(/Texto RUT 3 v5/)).toBeTruthy();
    expect(screen.queryByText(/Texto RUT 3 v6/)).toBeNull();
  });

  it('se ve lo que se escribió al marcarlo', async () => {
    await subrayados(['RUT', 3, [5], { nota: 'Para cuando dude' }]);
    montar();
    await pulsar(LO_SUBRAYADO);

    expect(await screen.findByText('Para cuando dude')).toBeTruthy();
  });

  it('volver lleva a lo subrayado, también después de seguir leyendo', async () => {
    await subrayados(['RUT', 3, [5]]);
    montar();
    await pulsar(LO_SUBRAYADO);
    await pulsar('Rut 3:5');
    await pulsar('Libro RUT 4');
    await screen.findByRole('header', { name: 'Libro RUT 4' });

    await pulsar(comun.volver);
    expect(await screen.findByRole('header', { name: LO_SUBRAYADO })).toBeTruthy();

    await pulsar(comun.volver);
    expect(await screen.findByRole('button', { name: 'Libro JHN' })).toBeTruthy();
    // Y leyendo por otro camino, se vuelve por ese camino.
    await pulsar('Libro JHN');
    await pulsar('Capítulo 2');
    await screen.findByRole('header', { name: 'Libro JHN 2' });
    await pulsar(comun.volver);
    expect(await screen.findByRole('button', { name: 'Capítulo 2' })).toBeTruthy();
  });

  it('al volver, lo subrayado está donde se dejó', async () => {
    await subrayados(['RUT', 3, [5]], ['JHN', 2, [1]]);
    montar();
    await pulsar(LO_SUBRAYADO);
    await screen.findByRole('button', { name: 'Rut 3:5' });
    bajarHasta(400);

    await pulsar('Rut 3:5');
    await screen.findByRole('header', { name: 'Libro RUT 3' });
    await pulsar(comun.volver);

    await screen.findByRole('button', { name: 'Libro RUT 3:5' });
    expect(seAbrePor()).toBe(400);
  });

  it('si los más antiguos no llegan se dice, y lo que había sigue a la vista', async () => {
    await subrayados(
      ...Array.from({ length: 14 }, (_, i) => ['RUT', i + 1, [1]] as [string, number, number[]]),
    );
    montar();
    await pulsar(LO_SUBRAYADO);
    await screen.findByRole('button', { name: 'Rut 14:1' });
    const roto = jest
      .spyOn(sincronizacion.almacen, 'listar')
      .mockRejectedValue(new Error('disco roto'));

    fireEvent(screen.getByTestId('lista-pasajes'), 'endReached');

    expect(await screen.findByText(errores.cargar)).toBeTruthy();
    expect(boton('Rut 14:1')).toBeTruthy();
    roto.mockRestore();
    await pulsar(comun.reintentar);
    await esperarQueSeVaya(() => screen.queryByText(errores.cargar));
  });

  it('al quitar el último, la lista lo dice y deja de ofrecerse', async () => {
    await subrayados(['RUT', 3, [5]]);
    montar();
    await pulsar(LO_SUBRAYADO);
    await pulsar('Rut 3:5');
    fireEvent.press(await screen.findByText(/Texto RUT 3 v5/));
    await pulsar('Quitar el subrayado: Amarillo');
    await waitFor(async () =>
      expect(await sincronizacion.almacen.listar('bible_highlights')).toEqual([]),
    );

    await pulsar(comun.volver);
    expect(await screen.findByText(sinSubrayados)).toBeTruthy();

    await pulsar(comun.volver);
    await screen.findByRole('button', { name: 'Libro JHN' });
    await esperarQueSeVaya(() => boton(LO_SUBRAYADO));
  });

  it('sin nada subrayado no se ofrece', async () => {
    montar();
    await pulsar('Traducción t1');
    expect(await screen.findByRole('button', { name: 'Libro RUT' })).toBeTruthy();
    expect(boton(LO_SUBRAYADO)).toBeNull();
  });

  it('también se ofrece encima de los libros', async () => {
    await subrayados(['RUT', 3, [5]]);
    montar();
    await pulsar('Traducción t1');
    expect(await screen.findByRole('button', { name: 'Libro RUT' })).toBeTruthy();
    expect(boton(LO_SUBRAYADO)).toBeTruthy();
  });

  it('sin red siguen ahí, y al volver la red llega el texto', async () => {
    await subrayados(['RUT', 3, [5, 6]]);
    sinRed();
    montar();
    await pulsar(LO_SUBRAYADO);

    expect(await screen.findByText(sinTexto)).toBeTruthy();
    expect(boton('Rut 3:5-6')).toBeTruthy();
    expect(screen.queryByText(errores.cargar)).toBeNull();

    conRed();
    await pulsar(comun.reintentar);
    expect(await screen.findByText(/Texto RUT 3 v6/)).toBeTruthy();
    expect(screen.queryByText(sinTexto)).toBeNull();
  });

  it('el texto se pide una vez por capítulo, y al abrirlo ya está', async () => {
    await subrayados(['RUT', 3, [5, 6]]);
    montar();
    await pulsar(LO_SUBRAYADO);
    await screen.findByText(/Texto RUT 3 v5/);
    expect(pedidos()).toHaveLength(1);

    sinRed();
    await pulsar('Rut 3:5-6');

    expect(await screen.findByText(/Texto RUT 3 v1\./)).toBeTruthy();
  });

  it('con varias traducciones dice de cuál es cada uno, y abre la suya', async () => {
    traducciones = [traduccion('t1'), traduccion('t2')];
    await subrayados(['RUT', 3, [5]], ['JHN', 1, [2], { traduccionId: 't2' }]);
    montar();
    await pulsar(LO_SUBRAYADO);

    expect(await screen.findByText('Traducción t1')).toBeTruthy();
    expect(screen.getByText('Traducción t2')).toBeTruthy();

    await pulsar('Juan 1:2');
    await pulsar(biblia.volverALibros);
    expect(await screen.findByRole('header', { name: 'Traducción t2' })).toBeTruthy();
  });

  it('con una sola traducción no la repite en cada tarjeta', async () => {
    await subrayados(['RUT', 3, [5]]);
    montar();
    await pulsar(LO_SUBRAYADO);
    await screen.findByText(/Texto RUT 3 v5/);

    expect(screen.queryByText('Traducción t1')).toBeNull();
  });

  it('los más antiguos llegan al bajar', async () => {
    await subrayados(
      ...Array.from({ length: 14 }, (_, i) => ['RUT', i + 1, [1]] as [string, number, number[]]),
    );
    montar();
    await pulsar(LO_SUBRAYADO);
    const lista = await screen.findByTestId('lista-pasajes');
    const cuantos = () => screen.getByTestId('lista-pasajes').props.data.length;
    expect(cuantos()).toBe(12);

    fireEvent(lista, 'endReached');

    await waitFor(() => expect(cuantos()).toBe(14));
  });

  describe('se abre por el versículo', () => {
    /** Dice dónde ha quedado lo que contiene un texto, y cuánto se ha bajado. */
    const colocar = async (texto: RegExp, y: number): Promise<void> =>
      void fireEvent(await screen.findByText(texto), 'layout', { nativeEvent: { layout: { y } } });
    const espiar = () =>
      jest
        .spyOn(screen.UNSAFE_getByType(ScrollView).instance as ScrollView, 'scrollTo')
        .mockImplementation(() => undefined);
    const abrir = async (): Promise<void> => {
      await subrayados(['RUT', 3, [8, 9]]);
      montar();
      await pulsar(LO_SUBRAYADO);
      await pulsar('Rut 3:8-9');
      await screen.findByText(/Texto RUT 3 v8/);
    };

    it('baja hasta el primero de los marcados, y una sola vez', async () => {
      await abrir();
      const bajar = espiar();

      await colocar(/Texto RUT 3 v8/, 900);
      // Aún no se sabe dónde empieza el texto.
      expect(bajar).not.toHaveBeenCalled();
      // El de otro versículo sin marcar es el del bloque entero.
      await colocar(/Texto RUT 3 v2/, 40);
      expect(bajar).toHaveBeenCalledWith({ y: 940 - espaciado.xl, animated: false });

      // Girar el teléfono vuelve a colocarlo todo, y ya se está leyendo.
      await colocar(/Texto RUT 3 v8/, 1200);
      expect(bajar).toHaveBeenCalledTimes(1);
    });

    it('el primer versículo no pide subir por encima del principio', async () => {
      await subrayados(['RUT', 3, [1]]);
      montar();
      await pulsar(LO_SUBRAYADO);
      await pulsar('Rut 3:1');
      await screen.findByText(/Texto RUT 3 v2/);
      const bajar = espiar();

      await colocar(/Texto RUT 3 v2/, 0);
      await colocar(/Texto RUT 3 v1\./, 0);

      expect(bajar).toHaveBeenCalledWith({ y: 0, animated: false });
    });

    it('el capítulo siguiente se abre por el principio', async () => {
      await abrir();
      await pulsar('Libro RUT 4');
      await screen.findByText(/Texto RUT 4 v8/);
      const bajar = espiar();

      await colocar(/Texto RUT 4 v2/, 40);
      await colocar(/Texto RUT 4 v8/, 900);

      expect(bajar).not.toHaveBeenCalled();
    });

    it('con una nota recuperada arriba no se baja: la escondería', async () => {
      montar({ clave: 't1:RUT:3' });
      await screen.findByText(/Texto RUT 3 v8/);
      fireEvent.changeText(screen.getByLabelText(biblia.campoNota), 'A medias');
      screen.unmount();
      await waitFor(async () =>
        expect(await sincronizacion.almacen.listarBorradores()).toHaveLength(1),
      );
      await abrir();
      expect(await screen.findByDisplayValue('A medias')).toBeTruthy();
      const bajar = espiar();

      await colocar(/Texto RUT 3 v2/, 400);
      await colocar(/Texto RUT 3 v8/, 900);

      expect(bajar).not.toHaveBeenCalled();
    });
  });
});

describe('guardar dónde voy', () => {
  const pulsar = async (nombre: string | RegExp) => {
    const boton = await screen.findByRole('button', { name: nombre });
    await act(async () => {
      fireEvent.press(boton);
    });
  };

  it('se ofrece guardar el punto de lectura', async () => {
    montar();
    await abrirCapitulo();

    expect(await screen.findByRole('button', { name: 'Guardar dónde voy' })).toBeTruthy();
  });

  it('una vez guardado, lo que se ofrece es quitarlo', async () => {
    // Volver a guardarlo no haría nada —el mismo sitio es el mismo marcador—,
    // así que ofrecerlo sería un botón que miente.
    montar();
    await abrirCapitulo();

    await pulsar('Guardar dónde voy');

    expect(await screen.findByRole('button', { name: 'Quitar el marcador' })).toBeTruthy();
    await esperarQueSeVaya(() => screen.queryByRole('button', { name: 'Guardar dónde voy' }));
  });

  it('quitarlo vuelve a ofrecer guardarlo', async () => {
    montar();
    await abrirCapitulo();

    await pulsar('Guardar dónde voy');
    await pulsar('Quitar el marcador');

    expect(await screen.findByRole('button', { name: 'Guardar dónde voy' })).toBeTruthy();
  });
});
