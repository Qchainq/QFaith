// Ver solo lo de un día o lo de una etiqueta, con el módulo entero.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react-native';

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
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { tocarDia } from '@shared/testing/calendario';
import type { PorSeguir } from '@shared/navigation/tipos';
import { bajarHasta, seAbrePor } from '@shared/testing/desplazamiento';
import { ponerEtiquetas } from '@shared/testing/fichas';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import type { BorradorEntrada } from '../models/entradaDiario';
import { crearRepositorioDiario, type RepositorioDiario } from '../repositories/repositorioDiario';
import { DiarioContenedor } from '../screens/DiarioContenedor';

const { diario } = es;
const USUARIO = 'usuario-1';
let sincronizacion: Sincronizacion;
let repositorio: RepositorioDiario;
// Como el de la aplicación: lo leído se guarda un rato, y no se vuelve a leer porque sí.
let cliente: QueryClient;

/** Entre las de un mismo día, la última escrita va delante. */
const pasaUnRato = (): void => void jest.setSystemTime(Date.now() + 1000);
const escrita = (borrador: Partial<BorradorEntrada> & { readonly titulo: string }) => {
  pasaUnRato();
  return repositorio.guardar({
    cuerpo: 'Lo que pasó.',
    etiquetas: [],
    tipo: 'general',
    fecha: '2026-12-28',
    ...borrador,
  });
};

beforeEach(async () => {
  // Las diez y media de la noche del 28 en Bogotá.
  fingirHoy('2026-12-29T03:30:00.000Z');
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  cliente = new QueryClient({
    defaultOptions: { queries: { staleTime: 60_000 }, mutations: { gcTime: 0 } },
  });
  sincronizacion = crearSincronizacionDePrueba({
    usuarioId: USUARIO,
    remoto: crearServidorEnMemoria(),
  });
  repositorio = crearRepositorioDiario({
    motor: sincronizacion.motor,
    almacen: sincronizacion.almacen,
    usuarioId: USUARIO,
    claveDiario: () => claveDeDominio('diario'),
    claveHash: () => clavesDerivadas().claveHash,
  });
});
afterEach(() => {
  cleanup();
  cliente.clear();
  jest.useRealTimers();
});

const construir = async (): Promise<Sincronizacion> => sincronizacion;
const alBuscar = jest.fn();
const enElDiario = (porSeguir?: PorSeguir) => (
  <QueryClientProvider client={cliente}>
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="dispositivo-1"
      construir={construir}
      sincronizarEnSegundoPlano={false}
    >
      <DiarioContenedor alBuscar={alBuscar} porSeguir={porSeguir} />
    </ProveedorSincronizacion>
  </QueryClientProvider>
);
const montar = () => renderizar(enElDiario());
/** El «+» de la barra, con el diario delante. */
const desdeElMas = (montada: ReturnType<typeof montar>): void =>
  montada.rerender(enElDiario({ clave: 'nuevo' }));
const pulsar = async (name: string | RegExp): Promise<void> =>
  void fireEvent.press(await screen.findByRole('button', { name }));
/** Las entradas dicen de qué día son; los días del calendario, si los hay, no. */
const enLaLista = (): string[] =>
  within(screen.getByTestId('lista-diario'))
    .queryAllByRole('button')
    .filter(({ props }) => props.accessibilityValue?.text !== undefined)
    .map(({ props }) => props.accessibilityLabel as string);
const seVe = (...titulos: string[]) => waitFor(() => expect(enLaLista()).toEqual(titulos));

it('sin nada escrito no hay nada que filtrar', async () => {
  montar();
  expect(await screen.findByText(diario.sinEntradas)).toBeTruthy();
  for (const name of [diario.buscar, diario.calendario.titulo, diario.etiquetas.titulo]) {
    expect(screen.queryByRole('button', { name })).toBeNull();
  }
});

it('lo que se pide con algo a medio escribir se abre al guardarlo', async () => {
  const { id } = await escrita({ titulo: 'La de ayer' });
  const montada = montar();
  await seVe('La de ayer');
  desdeElMas(montada);
  fireEvent.changeText(await screen.findByLabelText(diario.campoTitulo), 'La de hoy');
  fireEvent.changeText(screen.getByLabelText(diario.campoCuerpo), 'Algo.');
  montada.rerender(enElDiario({ clave: id }));
  expect(screen.getByLabelText(diario.campoTitulo).props.value).toBe('La de hoy');
  await pulsar('Guardar');
  expect(await screen.findByDisplayValue('La de ayer')).toBeTruthy();
});

it('desde el diario y desde sus etiquetas se llega a la búsqueda', async () => {
  await escrita({ titulo: 'Hoy', etiquetas: ['campo'] });
  montar();
  await pulsar(diario.buscar);
  await pulsar(diario.etiquetas.titulo);
  await pulsar(diario.buscar);
  expect(alBuscar).toHaveBeenCalledTimes(2);
});

describe('por días', () => {
  const conPunto = (): string[] =>
    screen
      .getAllByRole('button', { name: /con algo escrito/ })
      .map(({ props }) => props.accessibilityLabel as string);

  beforeEach(async () => {
    await escrita({ titulo: 'Hoy' });
    await escrita({ titulo: 'Por la mañana', fecha: '2026-12-05' });
    await escrita({ titulo: 'Por la noche', fecha: '2026-12-05' });
    await escrita({ titulo: 'En agosto', fecha: '2026-08-04' });
  });

  const abrir = async (): Promise<void> => {
    await pulsar(diario.calendario.titulo);
    await screen.findByA11yHint(es.calendario.otroAno);
  };
  const volver = (): Promise<void> => pulsar(es.comun.volver);

  it('se señalan los que tienen algo, también al buscar otro mes y otro año', async () => {
    montar();
    await abrir();
    await waitFor(() =>
      expect(conPunto()).toEqual([
        'Sábado, 5 de diciembre de 2026, con algo escrito',
        'Lunes, 28 de diciembre de 2026, hoy, con algo escrito',
      ]),
    );
    fireEvent.press(screen.getByA11yHint(es.calendario.otroAno));
    expect(conPunto()).toEqual(['2026, con algo escrito']);
    await pulsar('2026, con algo escrito');
    expect(conPunto()).toEqual(['Agosto, con algo escrito', 'Diciembre, con algo escrito']);
  });

  it('se abre por hoy; se toca otro y se ve lo suyo debajo, y al volver está todo', async () => {
    montar();
    await abrir();
    await seVe('Hoy');
    tocarDia('2026-12-05');

    await seVe('Por la noche', 'Por la mañana');
    expect(screen.getByRole('header', { name: 'Sábado, 5 de diciembre' })).toBeTruthy();
    const suyo = screen.getByRole('button', { name: /^Sábado, 5 de/ });
    expect(suyo.props.accessibilityState).toMatchObject({ selected: true });

    await volver();
    await seVe('Hoy', 'Por la noche', 'Por la mañana', 'En agosto');
  });

  it('de uno sin nada se dice, y lo que se escriba entonces es de ese día', async () => {
    const montada = montar();
    await abrir();
    tocarDia('2026-12-10');
    expect(await screen.findByText(diario.calendario.sinNada)).toBeTruthy();

    await pulsar(diario.escribir);
    fireEvent.changeText(await screen.findByLabelText(diario.campoTitulo), 'Aquel jueves');
    fireEvent.changeText(screen.getByLabelText(diario.campoCuerpo), 'Lo cuento ahora.');
    expect(screen.getByRole('button', { name: 'Día: 10 de diciembre de 2026' })).toBeTruthy();
    await pulsar('Guardar');

    // Se vuelve a ese día, que ahora tiene algo.
    await seVe('Aquel jueves');
    await waitFor(() => expect(conPunto()).toHaveLength(3));
    await volver();
    await seVe('Hoy', 'Aquel jueves', 'Por la noche', 'Por la mañana', 'En agosto');
    // Y sin mirar ningún día, de hoy.
    desdeElMas(montada);
    expect(
      await screen.findByRole('button', { name: 'Día: 28 de diciembre de 2026' }),
    ).toBeTruthy();
  });

  it('lo escrito donde ya era mañana también se puede ver', async () => {
    await escrita({ titulo: 'En Tokio', fecha: '2026-12-29' });
    montar();
    await abrir();
    await screen.findByRole('button', { name: /^Martes, 29 de .*, con algo escrito$/ });
    tocarDia('2026-12-29');
    await seVe('En Tokio');
  });

  it('se puede cambiar de día algo ya escrito, y se le sigue hasta allí', async () => {
    montar();
    await abrir();
    tocarDia('2026-08-04');
    await pulsar('En agosto');
    await pulsar(/^Día: 4 de agosto/);
    // Una entrada es siempre de algún día.
    expect(screen.queryByRole('button', { name: es.calendario.quitar })).toBeNull();
    await pulsar(/, 6 de agosto de 2026/);
    // Al elegirlo, el calendario se recoge.
    expect(screen.queryByA11yHint(es.calendario.otroAno)).toBeNull();
    await pulsar('Guardar');

    expect(await screen.findByRole('header', { name: 'Jueves, 6 de agosto' })).toBeTruthy();
    await seVe('En agosto');
    expect((await repositorio.listar({ dia: '2026-08-06' })).total).toBe(1);
  });

  it('al volver del calendario, la lista sigue por donde iba', async () => {
    montar();
    await seVe('Hoy', 'Por la noche', 'Por la mañana', 'En agosto');
    bajarHasta(700);
    await abrir();
    tocarDia('2026-12-05');
    await seVe('Por la noche', 'Por la mañana');
    await volver();
    await seVe('Hoy', 'Por la noche', 'Por la mañana', 'En agosto');
    expect(seAbrePor()).toBe(700);
  });
});

describe('por etiquetas', () => {
  const abrir = async (): Promise<void> => {
    await pulsar(diario.etiquetas.titulo);
    await screen.findByText(diario.etiquetas.ayuda);
  };
  const verLoDe = (nombre: string): string => diario.etiquetas.ver.replace('{{nombre}}', nombre);
  /** Cuántas entradas tiene cada una, según su pantalla. */
  const cuantas = (nombre: string) =>
    within(screen.getByRole('button', { name: nombre })).queryByText(/^\d+ entradas?$/)?.props
      .children;

  it('salen las que se han usado, y tocando una se ve lo suyo', async () => {
    await escrita({ titulo: 'Uno', etiquetas: ['Familia', 'campo'], fecha: '2026-12-01' });
    await escrita({ titulo: 'Dos', etiquetas: ['familia'], fecha: '2026-12-02' });
    await escrita({ titulo: 'Tres', fecha: '2026-12-03' });
    montar();
    await abrir();
    expect([cuantas('familia'), cuantas('campo')]).toEqual(['2 entradas', '1 entrada']);
    await pulsar('familia');

    await seVe('Dos', 'Uno');
    const suya = screen.getByRole('button', { name: verLoDe('familia') });
    expect(suya.props.accessibilityState).toMatchObject({ selected: true });
    // De una a otra, sin salir de la lista.
    await pulsar(verLoDe('campo'));
    await seVe('Uno');
    await pulsar(diario.todo);
    await seVe('Tres', 'Dos', 'Uno');
  });

  it('sin ninguna, no hay por qué filtrar', async () => {
    await escrita({ titulo: 'Tres' });
    montar();
    await seVe('Tres');
    expect(screen.queryByRole('button', { name: diario.etiquetas.titulo })).toBeNull();
    expect(screen.queryByRole('button', { name: diario.todo })).toBeNull();
  });

  it('las de lo que está en el Arca no salen', async () => {
    await escrita({ titulo: 'A la vista', etiquetas: ['campo'] });
    await escrita({ titulo: 'Solo mío', etiquetas: ['secreto', 'campo'], protegidaConArca: true });
    montar();
    await abrir();

    expect(cuantas('campo')).toBe('1 entrada');
    expect(screen.queryByText(/secreto/)).toBeNull();
    expect(screen.getByText(diario.etiquetas.lasDelArca)).toBeTruthy();
    await pulsar('campo');
    await seVe('A la vista');
  });

  it('si se le quita a la última, deja de verse con ella', async () => {
    await escrita({ titulo: 'Uno', etiquetas: ['campo'] });
    montar();
    await pulsar(verLoDe('campo'));
    await pulsar('Uno');
    await pulsar(diario.quitarEtiqueta.replace('{{nombre}}', 'campo'));
    ponerEtiquetas('río');
    await pulsar('Guardar');

    expect(await screen.findByText(diario.etiquetas.sinNada)).toBeTruthy();
    await abrir();
    await waitFor(() => expect(cuantas('río')).toBe('1 entrada'));
    expect(screen.queryByRole('button', { name: 'campo' })).toBeNull();
  });

  it('lo nuevo se ve al guardarlo, con el filtro puesto o sin él', async () => {
    const montada = montar();
    const nueva = async (titulo: string, etiquetas: string): Promise<void> => {
      pasaUnRato();
      desdeElMas(montada);
      fireEvent.changeText(await screen.findByLabelText(diario.campoTitulo), titulo);
      fireEvent.changeText(screen.getByLabelText(diario.campoCuerpo), 'Algo.');
      ponerEtiquetas(etiquetas);
      await pulsar('Guardar');
      await screen.findByTestId('lista-diario');
    };
    await screen.findByText(diario.sinEntradas);
    await nueva('Uno', 'campo');
    await nueva('Otra', 'mar');
    await pulsar(verLoDe('campo'));
    await seVe('Uno');

    bajarHasta(300);
    await nueva('Dos', 'mar, Campo');
    await seVe('Dos', 'Uno');
    expect(seAbrePor()).toBe(0);
    // Con el filtro no se vería: se quita.
    await nueva('Tres', 'mar');
    await seVe('Tres', 'Dos', 'Otra', 'Uno');
    expect(
      screen.getByRole('button', { name: diario.todo }).props.accessibilityState,
    ).toMatchObject({ selected: true });
  });
});
