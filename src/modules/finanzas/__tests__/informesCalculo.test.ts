import { abrirLibro } from '../use-cases/libro';
import {
  comoEstaElMes,
  compararConElDeAntes,
  evolucion,
  mesesHasta,
  movimientosDelTramo,
} from '../use-cases/informes';
import { ahorro, cuenta, deuda, finanzas, movimiento } from './datosDePrueba';

const HOY = '2026-08-15';
const gasto = (valor: number, dia: string, categoria: string) =>
  movimiento('gasto', valor, dia, { categoria });
const comparar = (de: ReturnType<typeof finanzas>, mes = '2026-08', hoy = HOY) =>
  compararConElDeAntes(de, abrirLibro(de), mes, hoy, 'COP');

/** Se apuntaba desde mucho antes: los meses de antes están enteros. */
const deAntes = gasto(1000, '2026-01-05', 'otros');

describe('comparar un mes con el de antes', () => {
  it('a mitad de mes, solo cuenta los mismos días del otro', () => {
    const todo = finanzas({
      movimientos: [
        deAntes,
        gasto(300_000, '2026-07-10', 'alimentacion'),
        // Después del día 15: todavía no se puede comparar.
        gasto(900_000, '2026-07-28', 'vivienda'),
        gasto(200_000, '2026-08-10', 'alimentacion'),
      ],
    });
    expect(comparar(todo)).toEqual({
      mismosDias: true,
      gastos: -100_000,
      bajo: { categoria: 'alimentacion', cuanto: 100_000 },
      subio: null,
    });
  });

  it('un mes acabado, con el anterior entero', () => {
    const todo = finanzas({
      movimientos: [
        deAntes,
        gasto(300_000, '2026-06-30', 'transporte'),
        gasto(500_000, '2026-07-31', 'transporte'),
        gasto(50_000, '2026-07-02', 'salud'),
      ],
    });
    expect(comparar(todo, '2026-07')).toMatchObject({
      mismosDias: false,
      gastos: 250_000,
      bajo: null,
      subio: { categoria: 'transporte', cuanto: 200_000 },
    });
  });

  it('no compara lo que se da', () => {
    const todo = finanzas({
      movimientos: [
        deAntes,
        gasto(200_000, '2026-06-05', 'generosidad'),
        gasto(100_000, '2026-06-05', 'salud'),
        gasto(100_000, '2026-07-05', 'salud'),
      ],
    });
    expect(comparar(todo, '2026-07')).toMatchObject({ bajo: null, subio: null });
  });

  it('no compara con un mes que se empezó a apuntar por la mitad, ni con uno sin nada', () => {
    const aMedias = finanzas({
      movimientos: [gasto(10_000, '2026-06-20', 'salud'), gasto(90_000, '2026-07-05', 'salud')],
    });
    expect(comparar(aMedias, '2026-07')).toBeNull();
    expect(comparar(finanzas({ movimientos: [gasto(5, HOY, 'salud')] }))).toBeNull();
  });

  it('el 31 se compara con el mes corto entero', () => {
    const todo = finanzas({
      movimientos: [
        deAntes,
        gasto(100_000, '2026-06-30', 'salud'),
        gasto(160_000, '2026-07-31', 'salud'),
      ],
    });
    expect(comparar(todo, '2026-07', '2026-07-31')?.gastos).toBe(60_000);
  });
});

describe('los meses', () => {
  it('dice cuál no está entero, y por qué', () => {
    const { movimientos } = finanzas({ movimientos: [gasto(1, '2026-07-12', 'otros')] });
    expect(comoEstaElMes({ movimientos }, '2026-07', HOY)).toEqual({
      enCurso: false,
      desde: '2026-07-12',
    });
    expect(comoEstaElMes({ movimientos }, '2026-08', HOY)).toEqual({ enCurso: true, desde: null });
  });

  it('salen seis, del más antiguo al que se mira, y nunca suma monedas', () => {
    const todo = finanzas({
      movimientos: [
        movimiento('ingreso', 100, '2026-03-02'),
        movimiento('ingreso', 999, '2026-03-02', { moneda: 'USD' }),
        gasto(40, '2026-08-02', 'otros'),
      ],
    });
    const seis = mesesHasta(todo, abrirLibro(todo), '2026-08', 'COP');
    expect(seis).toHaveLength(6);
    expect(seis[0]).toEqual({ mes: '2026-03', ingresos: 100, gastos: 0 });
    expect(seis.at(-1)).toEqual({ mes: '2026-08', ingresos: 0, gastos: 40 });
  });

  it('cuenta lo ahorrado y lo que se debía al acabar cada uno', () => {
    const todo = finanzas({
      cuentas: [cuenta('Banco', { desde: '2026-06-01', inicial: 5_000 })],
      ahorros: [ahorro('Viaje', { desde: '2026-06-10', inicial: 100, cerrado: true })],
      deudas: [deuda('Banco Central', { desde: '2026-07-01', inicial: 1_000 })],
      movimientos: [
        movimiento('aporte', 50, '2026-07-05', { ahorroId: 'Viaje' }),
        movimiento('pago', 400, '2026-08-05', { cuenta: 'Banco', deudaId: 'Banco Central' }),
      ],
    });
    const meses = evolucion(todo, abrirLibro(todo), '2026-08', HOY, 'COP', 4);
    expect(meses).toEqual([
      // Antes de apuntarlos no es que hubiera cero: es que no se sabe.
      { mes: '2026-05', ahorros: null, deudas: null },
      { mes: '2026-06', ahorros: 100, deudas: null },
      { mes: '2026-07', ahorros: 150, deudas: 1_000 },
      // Ya está cerrado: hoy se cuenta igual que en las demás pantallas.
      { mes: '2026-08', ahorros: 0, deudas: 600 },
    ]);
  });
});

it('el archivo lleva los del mes, los del año o todos', () => {
  const todo = finanzas({
    movimientos: ['2025-12-31', '2026-01-01', '2026-08-31'].map((dia) => gasto(1, dia, 'otros')),
  });
  const cuantos = (tramo: 'mes' | 'ano' | 'todo') =>
    movimientosDelTramo(todo, tramo, '2026-08').length;
  expect([cuantos('mes'), cuantos('ano'), cuantos('todo')]).toEqual([1, 2, 3]);
});
