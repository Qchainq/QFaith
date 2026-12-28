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
import { diaElegido, tocarDia } from '@shared/testing/calendario';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { bajarHasta, seAbrePor } from '@shared/testing/desplazamiento';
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
  await olvidarDispositivo();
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
const montar = () =>
  renderizar(
    <QueryClientProvider client={cliente}>
      <ProveedorSincronizacion
        usuarioId={USUARIO}
        dispositivoId="dispositivo-1"
        construir={construir}
        sincronizarEnSegundoPlano={false}
      >
        <DiarioContenedor alBuscar={alBuscar} />
      </ProveedorSincronizacion>
    </QueryClientProvider>,
  );
const pulsar = async (name: string | RegExp): Promise<void> =>
  void fireEvent.press(await screen.findByRole('button', { name }));
const quitar = (filtro: string): Promise<void> =>
  pulsar(diario.verTodo.replace('{{filtro}}', filtro));
const enLaLista = (): string[] =>
  within(screen.getByTestId('lista-diario'))
    .queryAllByRole('button')
    .map(({ props }) => props.accessibilityLabel as string);
const seVe = (...titulos: string[]) => waitFor(() => expect(enLaLista()).toEqual(titulos));

it('sin nada escrito no hay nada que filtrar', async () => {
  montar();
  expect(await screen.findByText(diario.sinEntradas)).toBeTruthy();
  for (const name of [diario.buscar, diario.calendario.titulo, diario.etiquetas.titulo]) {
    expect(screen.queryByRole('button', { name })).toBeNull();
  }
});

it('desde el diario se llega a la búsqueda', async () => {
  await escrita({ titulo: 'Hoy' });
  montar();
  await pulsar(diario.buscar);
  expect(alBuscar).toHaveBeenCalledTimes(1);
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

  it('se señalan los que tienen algo, también al buscar otro mes y otro año', async () => {
    montar();
    await pulsar(diario.calendario.titulo);

    expect(await screen.findByText(diario.calendario.ayuda)).toBeTruthy();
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

  it('se toca uno y se ve lo suyo, hasta que se quita', async () => {
    montar();
    await pulsar(diario.calendario.titulo);
    tocarDia('2026-12-05');

    await seVe('Por la noche', 'Por la mañana');
    expect(screen.queryByText(diario.calendario.ayuda)).toBeNull();
    // Al volver al calendario se sabe cuál se está viendo.
    await pulsar(diario.calendario.titulo);
    expect(
      (await screen.findByRole('button', { name: /^Sábado, 5 de/ })).props.accessibilityState
        .selected,
    ).toBe(true);
    await pulsar('Cerrar');

    await quitar('5 de diciembre de 2026');
    await seVe('Hoy', 'Por la noche', 'Por la mañana', 'En agosto');
  });

  it('de uno sin nada se dice, y lo que se escriba entonces es de ese día', async () => {
    montar();
    await pulsar(diario.calendario.titulo);
    tocarDia('2026-12-10');
    expect(await screen.findByText(diario.calendario.sinNada)).toBeTruthy();

    await pulsar(diario.nueva);
    fireEvent.changeText(await screen.findByLabelText(diario.campoTitulo), 'Aquel jueves');
    fireEvent.changeText(screen.getByLabelText(diario.campoCuerpo), 'Lo cuento ahora.');
    expect(diaElegido(diario.campoFecha)).toBe('2026-12-10');
    await pulsar('Guardar');

    await seVe('Aquel jueves');
    await pulsar(diario.calendario.titulo);
    await waitFor(() => expect(conPunto()).toHaveLength(3));
    await pulsar('Cerrar');
    await quitar('10 de diciembre de 2026');
    await seVe('Hoy', 'Aquel jueves', 'Por la noche', 'Por la mañana', 'En agosto');
    // Y sin mirar ningún día, de hoy.
    await pulsar(diario.nueva);
    await screen.findByLabelText(diario.campoTitulo);
    expect(diaElegido(diario.campoFecha)).toBe('2026-12-28');
  });

  it('lo escrito donde ya era mañana también se puede ver', async () => {
    await escrita({ titulo: 'En Tokio', fecha: '2026-12-29' });
    montar();
    await pulsar(diario.calendario.titulo);
    await screen.findByRole('button', { name: /^Martes, 29 de .*, con algo escrito$/ });
    tocarDia('2026-12-29');
    await seVe('En Tokio');
  });

  it('se puede cambiar de día algo ya escrito', async () => {
    montar();
    await pulsar(diario.calendario.titulo);
    tocarDia('2026-08-04');
    await pulsar('En agosto');
    await pulsar(/^Día: 4 de agosto/);
    // Una entrada es siempre de algún día.
    expect(screen.queryByRole('button', { name: es.calendario.quitar })).toBeNull();
    await pulsar(/, 6 de agosto de 2026/);
    await pulsar('Guardar');

    expect(await screen.findByText(diario.calendario.sinNada)).toBeTruthy();
    expect((await repositorio.listar({ dia: '2026-08-06' })).total).toBe(1);
  });

  it('al dejar de filtrar, la lista sigue por donde iba', async () => {
    montar();
    await seVe('Hoy', 'Por la noche', 'Por la mañana', 'En agosto');
    bajarHasta(700);
    await pulsar(diario.calendario.titulo);
    tocarDia('2026-12-05');
    await seVe('Por la noche', 'Por la mañana');
    expect(seAbrePor()).toBe(0);
    bajarHasta(90);
    await quitar('5 de diciembre de 2026');
    await seVe('Hoy', 'Por la noche', 'Por la mañana', 'En agosto');
    expect(seAbrePor()).toBe(700);

    // Otro día empieza por arriba.
    await pulsar(diario.calendario.titulo);
    tocarDia('2026-08-04');
    await seVe('En agosto');
    expect(seAbrePor()).toBe(0);
  });
});

describe('por etiquetas', () => {
  const abrir = async (): Promise<void> => {
    await pulsar(diario.etiquetas.titulo);
    await screen.findByText(diario.etiquetas.ayuda);
  };

  it('salen las que se han usado, y tocando una se ve lo suyo', async () => {
    await escrita({ titulo: 'Uno', etiquetas: ['Familia', 'campo'], fecha: '2026-12-01' });
    await escrita({ titulo: 'Dos', etiquetas: ['familia'], fecha: '2026-12-02' });
    await escrita({ titulo: 'Tres', fecha: '2026-12-03' });
    montar();
    await abrir();
    expect(
      screen
        .getAllByRole('button', { name: /entradas?$/ })
        .map(({ props }) => props.accessibilityLabel),
    ).toEqual(['familia: 2 entradas', 'campo: 1 entrada']);

    await pulsar('familia: 2 entradas');

    await seVe('Dos', 'Uno');
    await abrir();
    expect(
      screen.getByRole('button', { name: 'familia: 2 entradas' }).props.accessibilityState.selected,
    ).toBe(true);
    await pulsar('campo: 1 entrada');
    await seVe('Uno');
    await quitar('campo');
    await seVe('Tres', 'Dos', 'Uno');
  });

  it('sin ninguna, se dice para qué son', async () => {
    await escrita({ titulo: 'Tres' });
    montar();
    await pulsar(diario.etiquetas.titulo);
    expect(await screen.findByText(diario.etiquetas.ninguna)).toBeTruthy();
  });

  it('las de lo que está en el Arca no salen', async () => {
    await escrita({ titulo: 'A la vista', etiquetas: ['campo'] });
    await escrita({ titulo: 'Solo mío', etiquetas: ['secreto', 'campo'], protegidaConArca: true });
    montar();
    await abrir();

    expect(screen.getByRole('button', { name: 'campo: 1 entrada' })).toBeTruthy();
    expect(screen.queryByText(/secreto/)).toBeNull();
    await pulsar('campo: 1 entrada');
    await seVe('A la vista');
  });

  it('si se le quita a la última, deja de verse con ella', async () => {
    await escrita({ titulo: 'Uno', etiquetas: ['campo'] });
    montar();
    await abrir();
    await pulsar('campo: 1 entrada');
    await pulsar('Uno');
    fireEvent.changeText(await screen.findByLabelText(diario.campoEtiquetas), 'río');
    await pulsar('Guardar');

    expect(await screen.findByText(diario.etiquetas.sinNada)).toBeTruthy();
    await abrir();
    expect(screen.queryByRole('button', { name: /^campo: / })).toBeNull();
    expect(screen.getByRole('button', { name: 'río: 1 entrada' })).toBeTruthy();
  });

  it('lo nuevo se ve al guardarlo, con el filtro puesto o sin él', async () => {
    const nueva = async (titulo: string, etiquetas: string): Promise<void> => {
      pasaUnRato();
      await pulsar(diario.nueva);
      fireEvent.changeText(await screen.findByLabelText(diario.campoTitulo), titulo);
      fireEvent.changeText(screen.getByLabelText(diario.campoCuerpo), 'Algo.');
      fireEvent.changeText(screen.getByLabelText(diario.campoEtiquetas), etiquetas);
      await pulsar('Guardar');
    };
    await escrita({ titulo: 'Uno', etiquetas: ['campo'], fecha: '2026-12-01' });
    await escrita({ titulo: 'Otra', fecha: '2026-12-01' });
    montar();
    await abrir();
    await pulsar('campo: 1 entrada');
    await seVe('Uno');

    bajarHasta(300);
    await nueva('Dos', 'mar, Campo');
    await seVe('Dos', 'Uno');
    expect(seAbrePor()).toBe(0);
    await nueva('Tres', 'mar');
    await waitFor(() => expect(enLaLista()).toHaveLength(4));
    expect(enLaLista()[0]).toBe('Tres');
    await esperarQueSeVaya(() => screen.queryByRole('button', { name: /^Dejar de ver solo/ }));
  });
});
