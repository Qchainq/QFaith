// Lo que se hace con un versículo, los favoritos y las notas de toda la Biblia. Con el
// almacén, el cifrado y las pantallas de verdad; el texto es inventado.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ScrollView, Share } from 'react-native';

import { crearRepositorioBorradores } from '@modules/borradores/repositories/repositorioBorradores';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import es from '@shared/i18n/locales/es.json';
import type { PorSeguir } from '@shared/navigation/tipos';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { bajarHasta, seAbrePor } from '@shared/testing/desplazamiento';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';
import { espaciado } from '@shared/theme/tokens';

import type { BorradorNota, NotaBiblica } from '../models/biblia';
import {
  crearRepositorioMarcasBiblicas,
  TIPO_MARCADOR,
} from '../repositories/repositorioMarcasBiblicas';
import { crearRepositorioNotasBiblicas, TIPO_NOTA } from '../repositories/repositorioNotasBiblicas';
import { BibliaContenedor } from '../screens/BibliaContenedor';
import { PantallaCapitulo } from '../screens/PantallaCapitulo';

const { biblia, borradores, comun, salida } = es;
const { favoritos, compartir, notas: textos } = biblia;
const USUARIO = 'usuario-1';

const mockCopiar = jest.fn(async (_texto: string) => true);
jest.mock('expo-clipboard', () => ({ setStringAsync: (texto: string) => mockCopiar(texto) }));

const traduccion = (id: string) => ({
  id,
  code: id,
  name: `Traducción ${id}`,
  language_code: 'es',
  publisher: 'Editorial de ejemplo',
  offline_available: false,
});
let mockTraducciones = [traduccion('t1')];
jest.mock('@shared/services/supabase/rest', () => ({
  crearClienteRest: () => ({
    peticion: async ({ ruta }: { ruta: string }) => {
      const libro = /book_code=eq\.(\w+)/.exec(ruta)?.[1] ?? '';
      const capitulo = Number(/chapter_number=eq\.(\d+)/.exec(ruta)?.[1]);
      return {
        estado: 200,
        codigo: null,
        filas: ruta.includes('bible_translations')
          ? mockTraducciones
          : ruta.includes('bible_books')
            ? ['RUT', 'JHN'].map((codigo, orden) => ({
                book_code: codigo,
                book_name: codigo === 'RUT' ? 'Rut' : 'Juan',
                testament: 'nuevo',
                book_order: orden,
                chapter_count: 4,
              }))
            : [1, 2, 3, 4, 5].map((numero) => ({
                book_code: libro,
                chapter_number: capitulo,
                verse_number: numero,
                verse_text: `Texto ${libro} ${capitulo} v${numero}.`,
              })),
      };
    },
    comoError: () => new Error('fallo del servidor'),
  }),
}));

let sincronizacion: Sincronizacion;
beforeEach(async () => {
  bloquear();
  await olvidarDispositivo();
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  sincronizacion = crearSincronizacionDePrueba({
    almacen: crearAlmacenEnMemoria(),
    usuarioId: USUARIO,
    remoto: crearServidorEnMemoria(),
    dispositivoId: 'dispositivo-1',
  });
  mockTraducciones = [traduccion('t1')];
  mockCopiar.mockClear();
});
afterEach(() => jest.restoreAllMocks());

const construir = async (): Promise<Sincronizacion> => sincronizacion;
const alBuscar = jest.fn();
const montar = (porSeguir?: PorSeguir) =>
  renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="dispositivo-1"
      construir={construir}
    >
      <BibliaContenedor porSeguir={porSeguir} alBuscar={alBuscar} />
    </ProveedorSincronizacion>,
  );

const boton = (nombre: string | RegExp) => screen.queryByRole('button', { name: nombre });
const pulsar = async (nombre: string | RegExp): Promise<void> => {
  const uno = await screen.findByRole('button', { name: nombre });
  await act(async () => void fireEvent.press(uno));
};
const tocar = async (texto: RegExp): Promise<void> => {
  const uno = await screen.findByText(texto);
  await act(async () => void fireEvent.press(uno));
};
const titulo = (nombre: string) => screen.findByRole('header', { name: nombre });
const escribir = async (texto: string): Promise<void> => {
  const campo = await screen.findByLabelText(biblia.campoNota);
  await act(async () => void fireEvent.changeText(campo, texto));
};
const escrito = async (): Promise<string> =>
  (await screen.findByLabelText(biblia.campoNota)).props.value;
const estrella = () => screen.queryByLabelText(favoritos.favorito, { exact: true });

const deps = () => ({
  almacen: sincronizacion.almacen,
  motor: sincronizacion.motor,
  usuarioId: USUARIO,
  claveNotas: () => claveDeDominio('notaBiblica'),
  claveHash: () => clavesDerivadas().claveHash,
});
/** La deja escrita sin pasar por la pantalla. */
const unaNota = async (texto: string, donde: Partial<BorradorNota> = {}): Promise<NotaBiblica> => {
  // Nadie escribe dos en el mismo milisegundo, y aquí empatarían.
  await new Promise((listo) => setTimeout(listo, 3));
  return crearRepositorioNotasBiblicas(deps()).guardar({
    texto,
    traduccionId: 't1',
    libro: 'RUT',
    capitulo: 3,
    versiculoInicio: null,
    versiculoFin: null,
    ...donde,
  });
};
const EL_CAPITULO = { clave: 't1:RUT:3' };

describe('un versículo favorito', () => {
  it('se marca al leer, se ve en el texto y se encuentra después', async () => {
    montar(EL_CAPITULO);
    await tocar(/Texto RUT 3 v5/);
    expect(estrella()).toBeNull();

    await pulsar(favoritos.anadir);

    // Se queda abierto: es ahí donde se ve que se ha guardado.
    expect(await screen.findByRole('button', { name: favoritos.quitar })).toBeTruthy();
    expect(estrella()).toBeTruthy();
    expect(boton(favoritos.anadir)).toBeNull();
    screen.unmount();

    montar();
    await pulsar(favoritos.titulo);
    expect(await screen.findByText(/Texto RUT 3 v5/)).toBeTruthy();
    expect(screen.queryByText(/Texto RUT 3 v4/)).toBeNull();
    await pulsar('Rut 3:5');
    expect(await titulo('Rut 3')).toBeTruthy();
    expect(await screen.findByText(/Texto RUT 3 v4/)).toBeTruthy();
    await pulsar(comun.volver);
    expect(await titulo(favoritos.titulo)).toBeTruthy();
  });

  it('no es por dónde se va leyendo, ni al revés', async () => {
    montar(EL_CAPITULO);
    await pulsar(biblia.marcas.marcar);
    await screen.findByRole('button', { name: biblia.marcas.quitarMarcador });
    expect(estrella()).toBeNull();
    screen.unmount();

    montar();
    await screen.findByText(biblia.marcas.marcadores);
    expect(boton(favoritos.titulo)).toBeNull();
    screen.unmount();

    montar(EL_CAPITULO);
    await tocar(/Texto RUT 3 v5/);
    await pulsar(favoritos.anadir);
    await screen.findByRole('button', { name: favoritos.quitar });
    // Quitar uno no se lleva el otro.
    await pulsar(biblia.marcas.quitarMarcador);
    await screen.findByRole('button', { name: biblia.marcas.marcar });
    expect(estrella()).toBeTruthy();
    screen.unmount();

    montar();
    await screen.findByRole('button', { name: favoritos.titulo });
    expect(screen.queryByText(biblia.marcas.marcadores)).toBeNull();
  });

  it('es de su traducción y de su capítulo', async () => {
    mockTraducciones = [traduccion('t1'), traduccion('t2')];
    const marcas = crearRepositorioMarcasBiblicas(deps());
    await marcas.marcar({ traduccionId: 't2', libro: 'RUT', capitulo: 3, versiculo: 5 });
    await marcas.marcar({ traduccionId: 't1', libro: 'RUT', capitulo: 2, versiculo: 5 });
    await marcas.marcar({ traduccionId: 't1', libro: 'JHN', capitulo: 3, versiculo: 5 });

    montar(EL_CAPITULO);
    await tocar(/Texto RUT 3 v5/);

    expect(await screen.findByRole('button', { name: favoritos.anadir })).toBeTruthy();
    expect(estrella()).toBeNull();
  });

  it('al quitar el último, la lista lo dice y deja de ofrecerse', async () => {
    const { marcar } = crearRepositorioMarcasBiblicas(deps());
    await marcar({ traduccionId: 't1', libro: 'RUT', capitulo: 3, versiculo: 5 });
    montar();
    await pulsar(favoritos.titulo);
    await pulsar('Rut 3:5');
    await tocar(/Texto RUT 3 v5/);
    await pulsar(favoritos.quitar);
    await screen.findByRole('button', { name: favoritos.anadir });
    expect(await sincronizacion.almacen.listar(TIPO_MARCADOR)).toEqual([]);

    await pulsar(comun.volver);
    expect(await screen.findByText(favoritos.ninguno)).toBeTruthy();
    await pulsar(comun.volver);
    await screen.findByRole('button', { name: 'Juan' });
    await esperarQueSeVaya(() => boton(favoritos.titulo));
  });

  it('cada lista se queda por donde iba', async () => {
    const marcas = crearRepositorioMarcasBiblicas(deps());
    const donde = { traduccionId: 't1', libro: 'RUT', capitulo: 3 };
    await marcas.marcar({ ...donde, versiculo: 5 });
    await marcas.subrayar({ ...donde, versiculoInicio: 1, versiculoFin: 1, estilo: 'verde' });
    montar();
    await pulsar(favoritos.titulo);
    await screen.findByRole('button', { name: 'Rut 3:5' });
    bajarHasta(400);
    await pulsar(comun.volver);
    await pulsar(biblia.subrayados.titulo);
    await screen.findByRole('button', { name: 'Rut 3:1' });
    expect(seAbrePor()).toBe(0);
    await pulsar(comun.volver);
    await pulsar(favoritos.titulo);
    await screen.findByRole('button', { name: 'Rut 3:5' });
    expect(seAbrePor()).toBe(400);
  });
});

describe('sacar un versículo de aquí', () => {
  const EL_MENSAJE = '«Texto RUT 3 v5.»\nRut 3:5 (Traducción t1)';

  it('se copia con su cita y su traducción, y se dice que se ha copiado', async () => {
    montar(EL_CAPITULO);
    await tocar(/Texto RUT 3 v5/);
    await pulsar(compartir.copiar);

    expect(await screen.findByRole('button', { name: compartir.copiado })).toBeTruthy();
    expect(mockCopiar.mock.calls).toEqual([[EL_MENSAJE]]);

    // Es de ese versículo: en otro aún no se ha copiado nada.
    await tocar(/Texto RUT 3 v2/);
    expect(await screen.findByRole('button', { name: compartir.copiar })).toBeTruthy();
    expect(boton(compartir.copiado)).toBeNull();
  });

  it('se comparte lo mismo, con el menú del teléfono', async () => {
    const compartido = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: Share.dismissedAction });
    montar(EL_CAPITULO);
    await tocar(/Texto RUT 3 v5/);
    await pulsar(compartir.compartir);

    expect(compartido.mock.calls).toEqual([[{ message: EL_MENSAJE }]]);
    // Cerrar el menú sin elegir nada no es un fallo.
    expect(screen.queryByText(compartir.fallo)).toBeNull();
  });

  it('si no sale se dice, y no que se ha copiado', async () => {
    mockCopiar.mockRejectedValueOnce(new Error('no hay portapapeles'));
    montar(EL_CAPITULO);
    await tocar(/Texto RUT 3 v5/);
    await pulsar(compartir.copiar);
    expect(await screen.findByText(compartir.fallo)).toBeTruthy();
    expect(boton(compartir.copiado)).toBeNull();

    await pulsar(compartir.copiar);
    expect(await screen.findByRole('button', { name: compartir.copiado })).toBeTruthy();
    expect(screen.queryByText(compartir.fallo)).toBeNull();
  });

  it('sin saber de qué traducción es, no se ofrece', async () => {
    montar({ clave: 'retirada:RUT:3' });
    await tocar(/Texto RUT 3 v5/);
    expect(await screen.findByRole('button', { name: favoritos.anadir })).toBeTruthy();
    expect(boton(compartir.copiar)).toBeNull();
    expect(boton(compartir.compartir)).toBeNull();
  });

  it('al pie del capítulo se dice de quién es el texto', async () => {
    montar(EL_CAPITULO);
    expect(await screen.findByText('Traducción t1 · Editorial de ejemplo')).toBeTruthy();
  });
});

describe('las notas de toda la Biblia', () => {
  it('juntas, la última que se tocó primero, y con su pasaje', async () => {
    await unaNota('La primera');
    await unaNota('La segunda', { libro: 'JHN', capitulo: 1, versiculoInicio: 2 });
    montar();
    await pulsar(biblia.misNotas);

    await screen.findByText('La primera');
    const nombres = screen
      .getAllByRole('button')
      .map(({ props }) => props.accessibilityLabel)
      .filter((nombre) => /\d/.test(nombre));
    expect(nombres).toEqual(['Juan 1:2', 'Rut 3']);
    expect(screen.getByText('La segunda')).toBeTruthy();
  });

  it('sin ninguna no se ofrecen', async () => {
    montar();
    await pulsar('Traducción t1');
    await screen.findByRole('button', { name: 'Rut' });
    expect(boton(biblia.misNotas)).toBeNull();
  });

  it('una se abre, se cambia y sigue siendo la misma', async () => {
    const { id } = await unaNota('Volver a leerlo');
    montar();
    await pulsar(biblia.misNotas);
    await pulsar('Rut 3');
    expect(await titulo('Rut 3')).toBeTruthy();
    expect(await escrito()).toBe('Volver a leerlo');
    await escribir('Volver a leerlo despacio');
    await pulsar(biblia.guardarNota);

    expect(await titulo(biblia.misNotas)).toBeTruthy();
    expect(await screen.findByText('Volver a leerlo despacio')).toBeTruthy();
    const registros = await sincronizacion.almacen.listar(TIPO_NOTA);
    expect(registros).toMatchObject([
      { id, metadatos: { book_code: 'RUT', chapter_number: 3, translation_id: 't1' } },
    ]);
    expect(JSON.stringify(registros)).not.toContain('despacio');
    expect(await sincronizacion.almacen.listarBorradores()).toEqual([]);
  });

  it('en blanco no se guarda', async () => {
    await unaNota('Volver a leerlo');
    montar();
    await pulsar(biblia.misNotas);
    await pulsar('Rut 3');
    await escribir('  ');
    await pulsar(biblia.guardarNota);
    expect(await screen.findByText(biblia.errores.notaVacia)).toBeTruthy();
  });

  it('de la nota al pasaje, y de vuelta', async () => {
    await unaNota('Volver a leerlo', { versiculoInicio: 4 });
    montar();
    await pulsar(biblia.misNotas);
    await pulsar('Rut 3:4');
    await pulsar(textos.leer);
    expect(await screen.findByText(/Texto RUT 3 v1/)).toBeTruthy();

    // Se abre por su versículo.
    const bajar = jest
      .spyOn(screen.UNSAFE_getByType(ScrollView).instance as ScrollView, 'scrollTo')
      .mockImplementation(() => undefined);
    const colocar = (texto: RegExp, y: number) =>
      fireEvent(screen.getByText(texto), 'layout', { nativeEvent: { layout: { y } } });
    colocar(/Texto RUT 3 v4/, 500);
    colocar(/Texto RUT 3 v1/, 40);
    expect(bajar).toHaveBeenCalledWith({ y: 540 - espaciado.xl, animated: false });

    await pulsar(comun.volver);
    expect(await screen.findByRole('button', { name: textos.leer })).toBeTruthy();
    expect(await escrito()).toBe('Volver a leerlo');
    await pulsar(comun.volver);
    expect(await titulo(biblia.misNotas)).toBeTruthy();
    await pulsar(comun.volver);
    expect(await screen.findByRole('button', { name: biblia.buscar })).toBeTruthy();
  });

  it('si su traducción ya no se publica, se lee en la que haya', async () => {
    await unaNota('Volver a leerlo', { traduccionId: 'retirada' });
    montar();
    await pulsar(biblia.misNotas);
    await pulsar('Rut 3');
    await pulsar(textos.leer);
    expect(await screen.findByText('Traducción t1 · Editorial de ejemplo')).toBeTruthy();
  });

  it('se lee en la traducción en que se escribió', async () => {
    mockTraducciones = [traduccion('t1'), traduccion('t2')];
    await unaNota('Volver a leerlo', { traduccionId: 't2' });
    montar();
    await pulsar(biblia.misNotas);
    await pulsar('Rut 3');
    await pulsar(textos.leer);
    expect(await screen.findByText('Traducción t2 · Editorial de ejemplo')).toBeTruthy();
  });

  it('con un cambio a medias se pregunta antes de ir a leerlo', async () => {
    await unaNota('Volver a leerlo');
    montar();
    await pulsar(biblia.misNotas);
    await pulsar('Rut 3');
    await escribir('Volver a leerlo despacio');
    await pulsar(textos.leer);
    expect(await screen.findByText(salida.titulo)).toBeTruthy();
    await pulsar(salida.seguir);
    expect(await escrito()).toBe('Volver a leerlo despacio');
  });

  it('sin ninguna traducción no se ofrece leerlo', async () => {
    mockTraducciones = [];
    await unaNota('Volver a leerlo');
    montar();
    await pulsar(biblia.misNotas);
    await pulsar('Rut 3');
    expect(await escrito()).toBe('Volver a leerlo');
    expect(boton(textos.leer)).toBeNull();
  });

  it('desde su capítulo se abre, y se vuelve a las notas y no al principio', async () => {
    await unaNota('Volver a leerlo');
    montar(EL_CAPITULO);
    await pulsar('Volver a leerlo');
    expect(await screen.findByRole('button', { name: biblia.eliminarNota })).toBeTruthy();
    // Se viene de leerlo.
    expect(boton(textos.leer)).toBeNull();
    await escribir('Leído otra vez');
    await pulsar(biblia.guardarNota);

    const nota = await screen.findByRole('button', { name: 'Leído otra vez' });
    await screen.findByText(/Texto RUT 3 v1/);
    const bajar = jest
      .spyOn(screen.UNSAFE_getByType(ScrollView).instance as ScrollView, 'scrollTo')
      .mockImplementation(() => undefined);
    fireEvent(nota, 'layout', { nativeEvent: { layout: { y: 1200 } } });
    expect(bajar).toHaveBeenCalledWith({ y: 1200 - espaciado.xl, animated: false });

    // Y de ahí, por el camino de siempre.
    await pulsar(comun.volver);
    expect(await screen.findByText(biblia.elegirCapitulo)).toBeTruthy();
  });

  it('de los favoritos a una nota del capítulo, y el camino entero de vuelta', async () => {
    await unaNota('Volver a leerlo');
    const { marcar } = crearRepositorioMarcasBiblicas(deps());
    await marcar({ traduccionId: 't1', libro: 'RUT', capitulo: 3, versiculo: 5 });
    montar();
    await pulsar(favoritos.titulo);
    await pulsar('Rut 3:5');
    await pulsar('Volver a leerlo');
    await screen.findByRole('button', { name: biblia.eliminarNota });
    await pulsar(comun.volver);
    await screen.findByText(/Texto RUT 3 v1/);
    await pulsar(comun.volver);
    expect(await titulo(favoritos.titulo)).toBeTruthy();
  });

  it('mientras el texto no llega no se baja: las notas aún no están en su sitio', () => {
    const nada = (): undefined => undefined;
    const capitulo = (cargando: boolean) => (
      <PantallaCapitulo
        titulo="Rut 3"
        versiculos={[]}
        notas={[]}
        empezarEn="notas"
        cargando={cargando}
        alGuardarNota={async () => undefined}
        alAbrirNota={nada}
        alSubrayar={nada}
        alQuitarSubrayado={nada}
        alAlternarFavorito={nada}
        anterior={null}
        siguiente={null}
        alVolver={nada}
        alVerLibros={nada}
      />
    );
    const { rerender } = renderizar(capitulo(true));
    const bajar = jest
      .spyOn(screen.UNSAFE_getByType(ScrollView).instance as ScrollView, 'scrollTo')
      .mockImplementation(() => undefined);
    const colocar = (y: number) =>
      fireEvent(screen.getByText(biblia.sinNotas), 'layout', { nativeEvent: { layout: { y } } });
    colocar(80);
    expect(bajar).not.toHaveBeenCalled();
    rerender(capitulo(false));
    colocar(900);
    expect(bajar.mock.calls).toEqual([[{ y: 900 - espaciado.xl, animated: false }]]);
  });

  it('con otra a medias en el capítulo se pregunta antes de abrirla', async () => {
    await unaNota('Volver a leerlo');
    montar(EL_CAPITULO);
    await escribir('Otra cosa');
    await pulsar('Volver a leerlo');
    expect(await screen.findByText(salida.titulo)).toBeTruthy();
    await pulsar(salida.seguir);
    expect(await escrito()).toBe('Otra cosa');
  });

  it('eliminada va a la papelera y sale de la lista', async () => {
    const { id } = await unaNota('Volver a leerlo');
    montar();
    await pulsar(biblia.misNotas);
    await pulsar('Rut 3');
    await pulsar(biblia.eliminarNota);

    expect(await screen.findByText(textos.ninguna)).toBeTruthy();
    expect((await sincronizacion.almacen.obtener(TIPO_NOTA, id))?.eliminadoEn).not.toBeNull();
    await pulsar(comun.volver);
    await screen.findByRole('button', { name: biblia.buscar });
    await esperarQueSeVaya(() => boton(biblia.misNotas));
  });

  it('las que no se pueden abrir se cuentan, y no se dice que no hay ninguna', async () => {
    const { id } = await unaNota('Volver a leerlo');
    const registro = (await sincronizacion.almacen.obtener(TIPO_NOTA, id))!;
    await sincronizacion.almacen.guardar({ ...registro, metadatos: {} });
    montar();
    await pulsar(biblia.misNotas);
    expect(await screen.findByText('Hay 1 nota que este dispositivo no puede abrir.')).toBeTruthy();
    expect(screen.queryByText(textos.ninguna)).toBeNull();
  });

  it('las más antiguas llegan al bajar, y la lista se queda por donde iba', async () => {
    for (let i = 0; i < 31; i += 1) await unaNota(`Nota ${i}`);
    montar();
    await pulsar(biblia.misNotas);
    const lista = await screen.findByTestId('lista-notas');
    const cuantas = () => screen.getByTestId('lista-notas').props.data.length;
    expect(cuantas()).toBe(30);
    fireEvent(lista, 'endReached');
    await waitFor(() => expect(cuantas()).toBe(31));

    bajarHasta(300);
    await act(
      async () => void fireEvent.press(screen.getAllByRole('button', { name: 'Rut 3' })[0]!),
    );
    await pulsar(comun.volver);
    await screen.findByTestId('lista-notas');
    expect(seAbrePor()).toBe(300);
  });
});

describe('una nota que se quedó a medio cambiar', () => {
  const aMedias = () => sincronizacion.almacen.listarBorradores();
  const dejar = async (): Promise<string> => {
    const { id } = await unaNota('Volver a leerlo');
    montar({ clave: id });
    await escribir('Volver a leerlo con calma');
    screen.unmount();
    await waitFor(async () => expect(await aMedias()).toHaveLength(1));
    return id;
  };

  it('se va derecho a ella, y al guardar no se duplica', async () => {
    const id = await dejar();
    montar({ clave: id });
    expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
    expect(await titulo('Rut 3')).toBeTruthy();
    expect(await escrito()).toBe('Volver a leerlo con calma');
    await pulsar(biblia.guardarNota);

    expect(await titulo(biblia.misNotas)).toBeTruthy();
    expect(await sincronizacion.almacen.listar(TIPO_NOTA)).toMatchObject([{ id }]);
    await waitFor(async () => expect(await aMedias()).toEqual([]));
  });

  it('si se borró mientras tanto, se puede guardar como nueva, en su pasaje', async () => {
    const id = await dejar();
    await crearRepositorioNotasBiblicas(deps()).eliminar(id);
    montar({ clave: id });
    expect(await titulo('Rut 3')).toBeTruthy();
    expect(await escrito()).toBe('Volver a leerlo con calma');
    // Ya no hay nada que eliminar.
    expect(boton(biblia.eliminarNota)).toBeNull();
    await pulsar(biblia.guardarNota);

    expect(await screen.findByText('Volver a leerlo con calma')).toBeTruthy();
    const [nueva, ...demas] = await sincronizacion.almacen.listar(TIPO_NOTA);
    expect(demas).toEqual([]);
    expect(nueva?.id).not.toBe(id);
    expect(nueva?.metadatos).toMatchObject({ book_code: 'RUT', chapter_number: 3 });
  });

  it('si no está y no se escribió nada, se dice', async () => {
    const { id } = await unaNota('Volver a leerlo');
    await crearRepositorioNotasBiblicas(deps()).eliminar(id);
    montar({ clave: id });
    expect(await screen.findByText(textos.yaNoEsta)).toBeTruthy();
    await pulsar(comun.volver);
    expect(await screen.findByText(textos.ninguna)).toBeTruthy();
  });

  it('si se cambió en otro teléfono, se avisa', async () => {
    const id = await dejar();
    await unaNota('Leído en familia', { id });
    montar({ clave: id });
    expect(await screen.findByText(borradores.cambiado)).toBeTruthy();
  });

  it('con otra nota a medias delante, no se cambia por la que se pide', async () => {
    const una = await unaNota('Una');
    const otra = await unaNota('Otra', { capitulo: 4 });
    const conClave = (clave: string) => (
      <ProveedorSincronizacion
        usuarioId={USUARIO}
        dispositivoId="dispositivo-1"
        construir={construir}
      >
        <BibliaContenedor porSeguir={{ clave }} alBuscar={alBuscar} />
      </ProveedorSincronizacion>
    );
    const { rerender } = renderizar(conClave(una.id));
    await escribir('Una, con más');
    rerender(conClave(otra.id));
    await act(async () => new Promise((seguir) => setTimeout(seguir, 30)));
    expect(await escrito()).toBe('Una, con más');
  });
});

it('el borrador de una nota va cifrado', async () => {
  const { id } = await unaNota('Volver a leerlo');
  montar({ clave: id });
  await escribir('Por mi hermano');
  screen.unmount();
  await waitFor(async () =>
    expect(await sincronizacion.almacen.listarBorradores()).toHaveLength(1),
  );
  expect(JSON.stringify(await sincronizacion.almacen.listarBorradores())).not.toContain('hermano');
  // Y Inicio sabe que lo hay, sin abrirlo.
  const pendientes = await crearRepositorioBorradores({
    almacen: sincronizacion.almacen,
    usuarioId: USUARIO,
    claveDeDominio,
    claveHash: () => clavesDerivadas().claveHash,
  }).listar();
  expect(pendientes).toMatchObject([{ tipo: 'bible_notes', clave: id }]);
});

it('se busca desde la Biblia, también mientras llega o sin haber elegido traducción', async () => {
  montar();
  await pulsar(biblia.buscar);
  expect(alBuscar).toHaveBeenCalledTimes(1);
  await pulsar('Traducción t1');
  await screen.findByRole('button', { name: 'Rut' });
  await pulsar(biblia.buscar);
  expect(alBuscar).toHaveBeenCalledTimes(2);
});

describe('sin esperar a que caduque lo que ya se había leído', () => {
  // Como en la aplicación, que da por bueno durante un minuto lo que acaba de traer.
  let cliente: QueryClient;
  beforeEach(() => {
    cliente = new QueryClient({
      defaultOptions: {
        // Sin caducidad: su temporizador sobreviviría a la prueba si acaba a media lectura.
        queries: { staleTime: 60_000, gcTime: Infinity },
        mutations: { gcTime: 0 },
      },
    });
  });
  afterEach(() => {
    cleanup();
    cliente.clear();
  });
  const conCache = () =>
    renderizar(
      <QueryClientProvider client={cliente}>
        <ProveedorSincronizacion
          usuarioId={USUARIO}
          dispositivoId="dispositivo-1"
          construir={construir}
        >
          <BibliaContenedor alBuscar={alBuscar} />
        </ProveedorSincronizacion>
      </QueryClientProvider>,
    );

  it('un favorito que se quita deja de estar en la lista', async () => {
    const { marcar } = crearRepositorioMarcasBiblicas(deps());
    await marcar({ traduccionId: 't1', libro: 'RUT', capitulo: 3, versiculo: 5 });
    conCache();
    await pulsar(favoritos.titulo);
    await pulsar('Rut 3:5');
    await tocar(/Texto RUT 3 v2/);
    await pulsar(favoritos.anadir);
    await screen.findByRole('button', { name: favoritos.quitar });
    await pulsar(comun.volver);
    expect(await screen.findByRole('button', { name: 'Rut 3:2, 5' })).toBeTruthy();
  });

  it('una nota cambiada o eliminada se ve así en la lista', async () => {
    await unaNota('Volver a leerlo');
    conCache();
    await pulsar(biblia.misNotas);
    await pulsar('Rut 3');
    await escribir('Leído otra vez');
    await pulsar(biblia.guardarNota);
    expect(await screen.findByText('Leído otra vez')).toBeTruthy();

    await pulsar('Rut 3');
    expect(await escrito()).toBe('Leído otra vez');
    await pulsar(biblia.eliminarNota);
    expect(await screen.findByText(textos.ninguna)).toBeTruthy();
    await pulsar(comun.volver);
    await screen.findByRole('button', { name: biblia.buscar });
    await esperarQueSeVaya(() => boton(biblia.misNotas));
  });
});
