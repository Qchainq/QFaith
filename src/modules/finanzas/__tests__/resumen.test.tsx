// La portada: lo que dice según lo que haya apuntado.
import { screen, waitFor, within } from '@testing-library/react-native';
import { StyleSheet, useWindowDimensions, type ViewProps } from 'react-native';

import type { TextoDelPasaje } from '@modules/biblia/hooks/useTextoDelPasaje';
import type { Versiculo } from '@modules/biblia/models/biblia';
import es from '@shared/i18n/locales/es.json';

import { guardarPresupuesto } from '../use-cases/apuntar';
import { temaDelDia } from '../use-cases/proximoPaso';
import { cuando } from './datosDePrueba';
import {
  contenido,
  estrenar,
  guardadas,
  HOY,
  montar,
  pulsar,
  repositorio,
  sembrar,
} from './montado';

// El texto lo trae la Biblia de la aplicación, que tiene sus pruebas.
type Leido = { texto: string; cita: string; atribucion: string } | null;
const mockLeido = jest.fn<Leido, []>();
jest.mock('@modules/biblia/hooks/usePasaje', () => ({ usePasaje: () => mockLeido() }));
jest.mock('@modules/biblia/hooks/useTextoDelPasaje', () => ({
  useTextoDelPasaje: (): TextoDelPasaje => ({
    versiculos: [{ numero: 1, texto: 'Otro texto.' }] as unknown as Versiculo[],
    traduccion: null,
    buscando: false,
    sinTexto: null,
  }),
}));

// Lo de otro teléfono que en este aún no se puede abrir.
const mockIlegibles = { cuantos: 0 };
jest.mock('../repositories/repositorioFinanzas', () => {
  const real = jest.requireActual<typeof import('../repositories/repositorioFinanzas')>(
    '../repositories/repositorioFinanzas',
  );
  return {
    ...real,
    crearRepositorioFinanzas: (...con: Parameters<typeof real.crearRepositorioFinanzas>) => {
      const suyo = real.crearRepositorioFinanzas(...con);
      return {
        ...suyo,
        leer: async () => ({ ...(await suyo.leer()), ilegibles: mockIlegibles.cuantos }),
      };
    },
  };
});

jest.mock('react-native/Libraries/Utilities/useWindowDimensions');
const conPantalla = (width: number, fontScale: number): void =>
  void jest
    .mocked(useWindowDimensions)
    .mockReturnValue({ width, height: 844, scale: 2, fontScale });

const { resumen, mayordomia } = es.finanzas;
beforeEach(async () => {
  mockLeido.mockReturnValue(null);
  mockIlegibles.cuantos = 0;
  conPantalla(390, 1);
  await estrenar();
});

/** Una celda se lee entera, su nombre y su cifra. La entrada a su parte se llama igual, sin cifra. */
const cifraDe = async (nombre: string): Promise<string | undefined> =>
  (await screen.findAllByRole('button', { name: nombre }))
    .map((una) => una.props as { accessibilityValue?: { text?: string } })
    .map(({ accessibilityValue }) => accessibilityValue?.text)
    .find((texto) => texto !== undefined);

it('sin nada, dice por dónde empezar, y no enseña ceros ni apartados vacíos', async () => {
  montar();
  await screen.findByText(resumen.sinNada);
  screen.getByRole('button', { name: new RegExp(resumen.paso.movimiento.titulo) });
  for (const titulo of [resumen.esteMes, resumen.loQueTienes, resumen.viene, resumen.otrasMonedas])
    expect(screen.queryByText(titulo)).toBeNull();
  expect(screen.queryByText(/\$/)).toBeNull();
});

it('los ocho indicadores, y lo primero lo que queda para gastar', async () => {
  const banco = await sembrar(contenido.cuenta({ inicial: 2_000_000 }));
  const visa = await sembrar(contenido.deuda({ inicial: 700_000 }));
  await sembrar(contenido.ahorro({ inicial: 300_000, cuenta: banco }));
  await guardarPresupuesto(
    repositorio,
    contenido.presupuesto('2026-08', { lineas: [{ categoria: 'alimentacion', valor: 600_000 }] }),
  );
  const enBanco = { cuenta: banco };
  await sembrar(
    contenido.movimiento('ingreso', 1_500_000, '2026-08-01', { ...enBanco, categoria: 'salario' }),
  );
  await sembrar(
    contenido.movimiento('gasto', 150_000, '2026-08-02', { ...enBanco, categoria: 'alimentacion' }),
  );
  await sembrar(
    contenido.movimiento('gasto', 100_000, '2026-08-03', {
      ...enBanco,
      categoria: 'generosidad',
      dar: 'diezmo',
    }),
  );
  await sembrar(contenido.movimiento('pago', 200_000, '2026-08-04', { ...enBanco, deudaId: visa }));
  montar();

  await screen.findByText('Te queda para gastar en agosto');
  expect(await cifraDe(resumen.disponible)).toBe('$2.750.000');
  expect(await cifraDe(resumen.ingresos)).toBe('$1.500.000');
  expect(await cifraDe(resumen.generosidad)).toBe('$100.000');
  expect(await cifraDe(resumen.ahorros)).toBe('$300.000');
  expect(await cifraDe(resumen.deudas)).toBe('$500.000');
  // Lo que se tiene, con lo apartado, menos lo que se debe.
  expect(await cifraDe(resumen.patrimonio)).toBe('$2.550.000');
  screen.getByText(resumen.patrimonioExplica);
});

it('lo que no tiene nada no sale como un cero', async () => {
  await sembrar(contenido.cuenta({ inicial: 80_000 }));
  await sembrar(contenido.movimiento('gasto', 5000, HOY));
  montar();
  await screen.findByText(resumen.esteMes);
  expect(await cifraDe(resumen.patrimonio)).toBe('$80.000');
  for (const que of ['generosidad', 'ahorros', 'deudas'] as const)
    expect(await cifraDe(resumen[que])).toBeUndefined();
});

describe('en teléfonos de distinto tamaño', () => {
  /** Cómo van puestas las tres cifras del mes. */
  const comoVan = async (): Promise<unknown> => {
    await sembrar(contenido.movimiento('ingreso', 12_750_000, HOY));
    await sembrar(contenido.movimiento('gasto', 3_780_000, HOY, { categoria: 'generosidad' }));
    montar();
    let caja = (await screen.findByRole('button', { name: resumen.ingresos })).parent;
    while (caja !== null) {
      const { flexDirection } = StyleSheet.flatten((caja.props as ViewProps).style) ?? {};
      const juntas = within(caja).queryByRole('button', { name: resumen.gastos }) !== null;
      if (juntas && flexDirection !== undefined) return flexDirection;
      caja = caja.parent;
    }
    return undefined;
  };

  it.each([
    ['ancho y con letra normal, al lado', 430, 1, 'row'],
    ['corriente, con cifras de ocho dígitos, debajo', 360, 1, 'column'],
    ['ancho y con letra grande, debajo', 430, 1.6, 'column'],
  ])('%s', async (_que, ancho, letra, esperado) => {
    conPantalla(ancho, letra);
    expect(await comoVan()).toBe(esperado);
  });
});

it('si se pasó de lo planeado lo dice sin signo menos ni reproche', async () => {
  await guardarPresupuesto(
    repositorio,
    contenido.presupuesto('2026-08', { lineas: [{ categoria: 'alimentacion', valor: 100_000 }] }),
  );
  await sembrar(contenido.movimiento('gasto', 130_000, HOY, { categoria: 'alimentacion' }));
  montar();
  await screen.findByText('Por encima de lo que planeaste para agosto');
  screen.getByText('$30.000');
});

it('las cifras se tapan y se destapan, y así se quedan', async () => {
  await sembrar(contenido.cuenta({ inicial: 80_000 }));
  montar();
  await screen.findByText(resumen.disponible);
  expect(screen.getAllByText('$80.000').length).toBeGreaterThan(0);
  await pulsar(resumen.tapar);
  await waitFor(() => expect(screen.queryByText(/\$80\.000/)).toBeNull());
  expect((await guardadas()).finanzas.ajustes.tapadas).toBe(true);
  expect(await cifraDe(resumen.patrimonio)).toBe(es.finanzas.tapada);
  await pulsar(resumen.destapar);
  expect((await screen.findAllByText('$80.000')).length).toBeGreaterThan(0);
});

it('si algo no se puede abrir lo dice: las cifras se quedan cortas', async () => {
  mockIlegibles.cuantos = 2;
  montar();
  await screen.findByText(es.finanzas.pagos.ilegibles_other.replace('{{count}}', '2'));
});

it('de lo que viene enseña tres, y lo que se pasó va delante', async () => {
  const dias = { Luz: '2026-08-10', Agua: '2026-08-18', Gas: '2026-08-20', Internet: '2026-08-22' };
  for (const [nombre, primera] of Object.entries(dias)) {
    await sembrar(contenido.fijo({ nombre, valor: 50_000, cuando: cuando(primera) }));
  }
  montar();
  await screen.findByText(resumen.viene);
  const nombres = Object.keys(dias).filter((nombre) => screen.queryByText(nombre) !== null);
  expect(nombres).toEqual(['Luz', 'Agua', 'Gas']);
  await pulsar(/^Ver los \d+ pagos que vienen$/);
  await screen.findByText('Internet');
});

it('lo de otra moneda va aparte y no se suma', async () => {
  await sembrar(contenido.cuenta({ inicial: 80_000 }));
  await sembrar(contenido.cuenta({ nombre: 'Dólares', moneda: 'USD', inicial: 12_500 }));
  montar();
  await screen.findByText(resumen.otrasMonedas);
  screen.getByText('Disponible · USD');
  // Con más de una moneda, cada cifra dice la suya.
  expect(screen.getAllByText('$80.000 COP').length).toBeGreaterThan(0);
  screen.getByText('$125 USD');
});

it('«Gasto» e «Ingreso» abren cada uno el suyo', async () => {
  montar();
  await pulsar(es.finanzas.tipos.gasto);
  await screen.findByRole('header', { name: es.finanzas.movimientos.nuevos.gasto });
});

describe('la palabra de hoy', () => {
  const { id } = temaDelDia(HOY);

  it('con la Biblia, trae el texto; y al tocarla se abre su tema', async () => {
    mockLeido.mockReturnValue({
      texto: 'Un texto de prueba.',
      cita: 'Cita 1:1',
      atribucion: 'Una',
    });
    montar();
    await screen.findByText('Un texto de prueba.');
    await pulsar(/Un texto de prueba\. Cita 1:1/);
    await screen.findByRole('header', { name: mayordomia.temas[id].titulo });
  });

  it('sin la Biblia se ve dónde está, y se abre igual', async () => {
    montar();
    await pulsar(new RegExp(`^${resumen.palabra}\\. .+\\d+:\\d+`));
    await screen.findByRole('header', { name: mayordomia.temas[id].titulo });
  });
});

it('a cada parte se llega desde aquí, y se vuelve', async () => {
  montar();
  await screen.findByText(resumen.todo);
  for (const parte of ['movimientos', 'cuentas', 'mayordomia', 'informes'] as const) {
    await pulsar(resumen.partes[parte]);
    await waitFor(() => expect(screen.queryByText(resumen.todo)).toBeNull());
    await pulsar(es.comun.volver);
    await screen.findByText(resumen.todo);
  }
});
