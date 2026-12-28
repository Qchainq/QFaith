// Las últimas lecturas y el mismo versículo en otras traducciones. Con el almacén, el
// cifrado y las pantallas de verdad; el texto es inventado.
import { act, fireEvent, screen } from '@testing-library/react-native';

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
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { bajarHasta, seAbrePor } from '@shared/testing/desplazamiento';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { LO_QUE_TARDA_EN_CONTAR } from '../hooks/useLecturas';
import type { Lugar } from '../models/biblia';
import { crearRepositorioLecturas } from '../repositories/repositorioLecturas';
import { BibliaContenedor } from '../screens/BibliaContenedor';

const { biblia, comun, errores } = es;
const { historial, comparar } = biblia;
const USUARIO = 'usuario-1';

const traduccion = (id: string, idioma = 'es') => ({
  id,
  code: id,
  name: `Traducción ${id}`,
  language_code: idioma,
  publisher: `Editorial ${id}`,
  offline_available: false,
});
let mockTraducciones = [traduccion('t1')];
let mockPedidos: string[] = [];
/** Las que no contestan, y los versículos que trae cada una. */
let mockSinRed: string[] = [];
let mockVersiculos: Record<string, number[]> = {};
jest.mock('@shared/services/supabase/rest', () => ({
  crearClienteRest: () => ({
    peticion: async ({ ruta }: { ruta: string }) => {
      const de = (campo: string): string =>
        new RegExp(`${campo}=eq\\.(\\w+)`).exec(ruta)?.[1] ?? '';
      const suya = de('translation_id');
      if (ruta.includes('bible_translations')) {
        return { estado: 200, codigo: null, filas: mockTraducciones };
      }
      if (ruta.includes('bible_books')) {
        return {
          estado: 200,
          codigo: null,
          filas: ['RUT', 'JHN'].map((codigo, orden) => ({
            book_code: codigo,
            book_name: codigo === 'RUT' ? 'Rut' : 'Juan',
            testament: 'nuevo',
            book_order: orden,
            chapter_count: 4,
          })),
        };
      }
      const libro = de('book_code');
      const capitulo = de('chapter_number');
      mockPedidos.push(`${suya} ${libro} ${capitulo}`);
      if (mockSinRed.includes(suya)) return { estado: 500, codigo: null, filas: [] };
      return {
        estado: 200,
        codigo: null,
        filas: (mockVersiculos[suya] ?? [1, 2, 3]).map((numero) => ({
          book_code: libro,
          chapter_number: Number(capitulo),
          verse_number: numero,
          verse_text: `Texto ${suya} ${libro} ${capitulo} v${numero}.`,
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
  mockPedidos = [];
  mockSinRed = [];
  mockVersiculos = {};
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const construir = async (): Promise<Sincronizacion> => sincronizacion;
const montar = (porSeguir?: PorSeguir) =>
  renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="dispositivo-1"
      construir={construir}
    >
      <BibliaContenedor porSeguir={porSeguir} />
    </ProveedorSincronizacion>,
  );

const boton = (nombre: string) => screen.queryByRole('button', { name: nombre });
const pulsar = async (nombre: string): Promise<void> => {
  const uno = await screen.findByRole('button', { name: nombre });
  await act(async () => void fireEvent.press(uno));
};
const tocar = async (texto: string): Promise<void> => {
  const uno = await screen.findByText(new RegExp(texto));
  await act(async () => void fireEvent.press(uno));
};
const titulo = (nombre: string) => screen.findByRole('header', { name: nombre });
const pasa = (tiempo: number) =>
  act(async () => void (await jest.advanceTimersByTimeAsync(tiempo)));

const repositorio = () =>
  crearRepositorioLecturas({
    almacen: sincronizacion.almacen,
    usuarioId: USUARIO,
    claveNotas: () => claveDeDominio('notaBiblica'),
    claveHash: () => clavesDerivadas().claveHash,
  });
const leidas = async () =>
  (await repositorio().listar()).map(
    ({ traduccionId, libro, capitulo }) => `${traduccionId} ${libro} ${capitulo}`,
  );
/** Deja anotadas unas cuantas, cada una en su momento. */
async function seLeyo(...cuales: readonly (readonly [string, string, number, string?])[]) {
  jest.useFakeTimers({ doNotFake: ['setTimeout', 'setInterval', 'setImmediate'] });
  for (const [cuando, libro, capitulo, traduccionId = 't1'] of cuales) {
    jest.setSystemTime(new Date(cuando));
    const lugar: Lugar = { traduccionId, libro, capitulo };
    await repositorio().anotar(lugar);
  }
}
const HOY = '2026-12-28T15:00:00.000Z';
const AYER = '2026-12-27T15:00:00.000Z';
const EN_NAVIDAD = '2026-12-25T15:00:00.000Z';

describe('las últimas lecturas', () => {
  it('un capítulo cuenta cuando lleva un rato abierto, y no antes', async () => {
    jest.useFakeTimers();
    montar({ clave: 't1:RUT:3' });
    await screen.findByText(/Texto t1 RUT 3 v1/);
    await pasa(LO_QUE_TARDA_EN_CONTAR - 1_000);
    expect(await leidas()).toEqual([]);
    await pasa(1_000);
    expect(await leidas()).toEqual(['t1 RUT 3']);
  });

  it('por los que se pasa de largo no se ha leído', async () => {
    jest.useFakeTimers();
    montar({ clave: 't1:RUT:1' });
    await screen.findByText(/Texto t1 RUT 1 v1/);
    await pulsar('Rut 2');
    await screen.findByText(/Texto t1 RUT 2 v1/);
    await pulsar('Rut 3');
    await screen.findByText(/Texto t1 RUT 3 v1/);
    await pasa(LO_QUE_TARDA_EN_CONTAR);
    expect(await leidas()).toEqual(['t1 RUT 3']);
  });

  it('sin texto no hay nada que haya leído', async () => {
    jest.useFakeTimers();
    mockVersiculos = { t1: [] };
    montar({ clave: 't1:RUT:3' });
    await screen.findByText(biblia.sinCapitulo);
    await pasa(LO_QUE_TARDA_EN_CONTAR * 2);
    expect(await leidas()).toEqual([]);
  });

  it('se ofrecen en cuanto hay alguna', async () => {
    jest.useFakeTimers();
    montar();
    await pulsar('Traducción t1');
    await screen.findByRole('button', { name: 'Rut' });
    expect(boton(historial.titulo)).toBeNull();
    await pulsar('Rut');
    await pulsar(biblia.capitulo.replace('{{numero}}', '2'));
    await screen.findByText(/Texto t1 RUT 2 v1/);
    await pasa(LO_QUE_TARDA_EN_CONTAR);
    await pulsar(comun.volver);
    await pulsar(comun.volver);
    expect(await screen.findByRole('button', { name: historial.titulo })).toBeTruthy();
  });

  it('van por días; se abre una y se vuelve a donde se estaba', async () => {
    await seLeyo([EN_NAVIDAD, 'JHN', 1], [AYER, 'JHN', 2], [HOY, 'RUT', 3], [HOY, 'JHN', 4]);
    montar();
    await pulsar(historial.titulo);
    await titulo(historial.titulo);
    expect(screen.getByText(historial.nota)).toBeTruthy();
    expect(
      screen
        .getAllByText(/^(Hoy|Ayer|25 de diciembre de 2026|(Rut|Juan) \d)$/)
        .map(({ props }) => props.children),
    ).toEqual(['Hoy', 'Juan 4', 'Rut 3', 'Ayer', 'Juan 2', '25 de diciembre de 2026', 'Juan 1']);
    // Con una sola traducción, decir cuál no aporta nada.
    expect(screen.queryByText('Traducción t1')).toBeNull();
    for (const malos of [sinNombre, sinRol, demasiadoPequenos]) {
      expect(malos(interactivosDe(screen.UNSAFE_root))).toEqual([]);
    }

    bajarHasta(120);
    await pulsar('Juan 2');
    expect(await screen.findByText(/Texto t1 JHN 2 v1/)).toBeTruthy();
    await pulsar(comun.volver);
    await titulo(historial.titulo);
    expect(seAbrePor()).toBe(120);
    await pulsar(comun.volver);
    expect(await screen.findByRole('button', { name: historial.titulo })).toBeTruthy();
  });

  it('con varias traducciones se dice en cuál, y se abre en esa', async () => {
    mockTraducciones = [traduccion('t1'), traduccion('t2')];
    await seLeyo([HOY, 'RUT', 3, 't2']);
    montar();
    await pulsar(historial.titulo);
    expect(await screen.findByText('Traducción t2')).toBeTruthy();
    await tocar('Traducción t2');
    expect(await screen.findByText(/Texto t2 RUT 3 v1/)).toBeTruthy();
  });

  it('se pueden borrar, después de decir qué se queda', async () => {
    await seLeyo([HOY, 'RUT', 3]);
    montar();
    await pulsar(historial.titulo);
    await pulsar(historial.borrar);
    expect(screen.getByText(historial.preguntaBorrar)).toBeTruthy();
    expect(await leidas()).toEqual(['t1 RUT 3']);
    await pulsar(historial.borrarSi);

    expect(await screen.findByText(historial.ninguna)).toBeTruthy();
    expect(boton(historial.borrar)).toBeNull();
    expect(await leidas()).toEqual([]);
    await pulsar(comun.volver);
    await screen.findByText(biblia.elegirTraduccion);
    await esperarQueSeVaya(() => boton(historial.titulo));
  });

  it('si no se borran, se dice y siguen a la vista', async () => {
    await seLeyo([HOY, 'RUT', 3]);
    jest
      .spyOn(sincronizacion.almacen, 'quitarDescargas')
      .mockRejectedValue(new Error('disco lleno'));
    montar();
    await pulsar(historial.titulo);
    await pulsar(historial.borrar);
    await pulsar(historial.borrarSi);
    expect(await screen.findByText(errores.cambio)).toBeTruthy();
    expect(boton('Rut 3')).toBeTruthy();
  });

  it('si no se pueden leer, se dice y se puede volver a intentar', async () => {
    await seLeyo([HOY, 'RUT', 3]);
    const { obtenerDescarga } = sincronizacion.almacen;
    const roto = jest
      .spyOn(sincronizacion.almacen, 'obtenerDescarga')
      .mockRejectedValue(new Error('disco roto'));
    montar();
    await pulsar(historial.titulo);
    await screen.findByRole('button', { name: comun.reintentar });
    expect(screen.queryByText(historial.ninguna)).toBeNull();
    roto.mockImplementation(obtenerDescarga);
    await pulsar(comun.reintentar);
    expect(await screen.findByRole('button', { name: 'Rut 3' })).toBeTruthy();
  });
});

describe('comparar un versículo', () => {
  const abrir = async (): Promise<void> => {
    montar({ clave: 't1:RUT:3' });
    await tocar('Texto t1 RUT 3 v2');
  };

  it('con una sola traducción no se ofrece', async () => {
    await abrir();
    expect(await screen.findByRole('button', { name: biblia.favoritos.anadir })).toBeTruthy();
    expect(boton(comparar.comparar)).toBeNull();
  });

  it('enseña el mismo versículo en otra, con su nombre y de quién es', async () => {
    mockTraducciones = [traduccion('t1'), traduccion('t2')];
    await abrir();
    // Hasta que no se pide, no se trae nada más.
    expect(mockPedidos).toEqual(['t1 RUT 3']);

    await pulsar(comparar.comparar);

    expect(await screen.findByText('Texto t2 RUT 3 v2.')).toBeTruthy();
    expect(screen.getByText('Traducción t2 · Editorial t2')).toBeTruthy();
    expect(screen.queryByText(/Texto t2 RUT 3 v[13]/)).toBeNull();
    expect(mockPedidos).toEqual(['t1 RUT 3', 't2 RUT 3']);
    for (const malos of [sinNombre, sinRol, demasiadoPequenos]) {
      expect(malos(interactivosDe(screen.UNSAFE_root))).toEqual([]);
    }

    await pulsar(comparar.comparar);
    expect(screen.queryByText('Texto t2 RUT 3 v2.')).toBeNull();
  });

  it('primero las del mismo idioma, y de tres en tres', async () => {
    mockTraducciones = [
      traduccion('t1'),
      traduccion('en1', 'en'),
      traduccion('t2'),
      traduccion('t3'),
      traduccion('en2', 'en'),
    ];
    await abrir();
    await pulsar(comparar.comparar);
    const nombres = () =>
      screen
        .getAllByText(/^Traducción \w+ · /)
        .map(({ props }) => String(props.children).split(' ')[1])
        // La primera es la que se está leyendo, al pie del capítulo.
        .filter((id) => id !== 't1');
    await screen.findByText('Texto en1 RUT 3 v2.');
    expect(nombres()).toEqual(['t2', 't3', 'en1']);
    expect(mockPedidos).not.toContain('en2 RUT 3');

    await pulsar(comparar.verMas);
    expect(await screen.findByText('Texto en2 RUT 3 v2.')).toBeTruthy();
    expect(nombres()).toEqual(['t2', 't3', 'en1', 'en2']);
    expect(boton(comparar.verMas)).toBeNull();
  });

  it('si una no tiene ese versículo, se dice en vez de dejar el hueco', async () => {
    mockTraducciones = [traduccion('t1'), traduccion('t2')];
    mockVersiculos = { t2: [1, 3] };
    await abrir();
    await pulsar(comparar.comparar);
    expect(await screen.findByText(comparar.sinVersiculo)).toBeTruthy();
    expect(screen.getByText('Traducción t2 · Editorial t2')).toBeTruthy();
  });

  it('la que no llega no se lleva a las demás, y se puede volver a pedir', async () => {
    mockTraducciones = [traduccion('t1'), traduccion('t2'), traduccion('t3')];
    mockSinRed = ['t2'];
    await abrir();
    await pulsar(comparar.comparar);
    expect(await screen.findByText('Texto t3 RUT 3 v2.')).toBeTruthy();
    await screen.findByText(comparar.sinTexto);
    // No se dice que no lo tiene: no se sabe.
    expect(screen.queryByText(comparar.sinVersiculo)).toBeNull();
    expect(screen.queryByText('Traducción t2 · Editorial t2')).toBeNull();

    mockSinRed = [];
    await pulsar(comun.reintentar);
    expect(await screen.findByText('Texto t2 RUT 3 v2.')).toBeTruthy();
    expect(boton(comun.reintentar)).toBeNull();
  });

  it('mientras llega, lo dice', async () => {
    mockTraducciones = [traduccion('t1'), traduccion('t2')];
    await abrir();
    let soltar = (): void => undefined;
    const { obtenerDescarga } = sincronizacion.almacen;
    jest.spyOn(sincronizacion.almacen, 'obtenerDescarga').mockImplementation(async (...que) => {
      await new Promise<void>((seguir) => {
        soltar = seguir;
      });
      return obtenerDescarga(...que);
    });
    await pulsar(comparar.comparar);
    expect(await screen.findByText(comun.cargando)).toBeTruthy();
    expect(screen.queryByText(comparar.sinVersiculo)).toBeNull();
    await act(async () => soltar());
    expect(await screen.findByText('Texto t2 RUT 3 v2.')).toBeTruthy();
  });
});
