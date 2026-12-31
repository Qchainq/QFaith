import { abrirLibro, estaCuadrado, loQueHayHoy, monedasEnUso } from '../use-cases/libro';
import { gastoMedio, periodoDeMes, totalesDe } from '../use-cases/periodo';
import { ahorro, cuenta, deuda, finanzas, movimiento } from './datosDePrueba';

const ENERO = periodoDeMes('2026-01');
const DIA = '2026-01-10';

describe('los saldos', () => {
  it('suma lo que entra y resta lo que sale', () => {
    const libro = abrirLibro(
      finanzas({
        cuentas: [cuenta('banco', { inicial: 100_000 }), cuenta('efectivo')],
        movimientos: [
          movimiento('ingreso', 500_000, DIA, { cuenta: 'banco' }),
          movimiento('gasto', 45_000, DIA, { cuenta: 'banco' }),
          movimiento('traspaso', 50_000, DIA, { cuenta: 'banco', cuentaDestino: 'efectivo' }),
          movimiento('ajuste', -5_000, DIA, { cuenta: 'efectivo' }),
        ],
      }),
    );
    expect(libro.cuentas.get('banco')).toBe(505_000);
    expect(libro.cuentas.get('efectivo')).toBe(45_000);
  });

  it('un traspaso no es ni un ingreso ni un gasto', () => {
    const suyas = finanzas({
      cuentas: [cuenta('banco'), cuenta('efectivo')],
      movimientos: [
        movimiento('traspaso', 200_000, DIA, { cuenta: 'banco', cuentaDestino: 'efectivo' }),
      ],
    });
    const totales = totalesDe(suyas, abrirLibro(suyas), ENERO, 'COP');
    expect(totales).toMatchObject({ ingresos: 0, gastos: 0, apartado: 0 });
  });

  it('entre monedas, a cada cuenta le llega lo suyo', () => {
    const libro = abrirLibro(
      finanzas({
        cuentas: [cuenta('banco', { inicial: 1_000_000 }), cuenta('dolares', { moneda: 'USD' })],
        movimientos: [
          movimiento('traspaso', 400_000, DIA, {
            cuenta: 'banco',
            cuentaDestino: 'dolares',
            valorDestino: 10_000,
          }),
        ],
      }),
    );
    expect(libro.cuentas.get('banco')).toBe(600_000);
    expect(libro.cuentas.get('dolares')).toBe(10_000);
  });

  it('lo de antes de empezar la cuenta es gasto, y no toca su saldo', () => {
    const suyas = finanzas({
      cuentas: [cuenta('banco', { inicial: 100_000, desde: '2026-01-15' })],
      movimientos: [movimiento('gasto', 30_000, DIA, { cuenta: 'banco' })],
    });
    const libro = abrirLibro(suyas);
    expect(libro.cuentas.get('banco')).toBe(100_000);
    expect(totalesDe(suyas, libro, ENERO, 'COP').gastos).toBe(30_000);
  });
});

describe('las deudas', () => {
  it('pedir un préstamo no es un ingreso: sube la cuenta y la deuda', () => {
    const suyas = finanzas({
      cuentas: [cuenta('banco')],
      deudas: [deuda('coop', { inicial: 0 })],
      movimientos: [movimiento('prestamo', 800_000, DIA, { cuenta: 'banco', deudaId: 'coop' })],
    });
    const libro = abrirLibro(suyas);
    expect(libro.cuentas.get('banco')).toBe(800_000);
    expect(libro.deudas.get('coop')).toBe(800_000);
    expect(totalesDe(suyas, libro, ENERO, 'COP').ingresos).toBe(0);
  });

  it('de una cuota, los intereses no bajan lo que se debe, y toda es gasto', () => {
    const suyas = finanzas({
      cuentas: [cuenta('banco', { inicial: 500_000 })],
      deudas: [deuda('coop', { inicial: 1_000_000 })],
      movimientos: [
        movimiento('pago', 200_000, DIA, { cuenta: 'banco', deudaId: 'coop', interes: 20_000 }),
      ],
    });
    const libro = abrirLibro(suyas);
    expect(libro.deudas.get('coop')).toBe(820_000);
    expect(libro.cuentas.get('banco')).toBe(300_000);
    const { gastos, porCategoria } = totalesDe(suyas, libro, ENERO, 'COP');
    expect(gastos).toBe(200_000);
    expect(porCategoria.get('deudas')).toBe(200_000);
  });

  it('lo comprado con la tarjeta se cuenta una vez, al comprar', () => {
    const suyas = finanzas({
      cuentas: [cuenta('banco', { inicial: 500_000 })],
      deudas: [deuda('tarjeta', { tipo: 'tarjeta', inicial: 0 })],
      movimientos: [
        movimiento('gasto', 100_000, DIA, { deudaId: 'tarjeta', categoria: 'compras' }),
        movimiento('pago', 110_000, '2026-01-20', {
          cuenta: 'banco',
          deudaId: 'tarjeta',
          interes: 10_000,
        }),
      ],
    });
    const libro = abrirLibro(suyas);
    expect(libro.deudas.get('tarjeta')).toBe(0);
    expect(libro.cuentas.get('banco')).toBe(390_000);
    const { gastos, porCategoria } = totalesDe(suyas, libro, ENERO, 'COP');
    // La compra, y los intereses de haberla pagado después.
    expect(gastos).toBe(110_000);
    expect(porCategoria.get('compras')).toBe(100_000);
    expect(porCategoria.get('deudas')).toBe(10_000);
  });

  it('lo que ya se debía al apuntarla sí cuenta al pagarlo', () => {
    const suyas = finanzas({
      deudas: [deuda('tarjeta', { tipo: 'tarjeta', inicial: 300_000 })],
      movimientos: [
        movimiento('gasto', 50_000, DIA, { deudaId: 'tarjeta', categoria: 'compras' }),
        movimiento('pago', 200_000, '2026-01-20', { deudaId: 'tarjeta' }),
      ],
    });
    expect(totalesDe(suyas, abrirLibro(suyas), ENERO, 'COP').porCategoria.get('deudas')).toBe(
      150_000,
    );
  });
});

describe('lo que hay hoy', () => {
  it('separa lo disponible, lo ahorrado y lo que se debe', () => {
    const suyas = finanzas({
      cuentas: [
        cuenta('banco', { inicial: 1_000_000 }),
        cuenta('guardado', { tipo: 'ahorros', inicial: 2_000_000 }),
        cuenta('vieja', { inicial: 999, cerrada: true }),
      ],
      ahorros: [
        // Apartado dentro de la cuenta de todos los días.
        ahorro('viaje', { cuenta: 'banco', inicial: 300_000 }),
        // En la de ahorros: ya está en su saldo.
        ahorro('emergencia', { cuenta: 'guardado', inicial: 500_000 }),
        // En una alcancía.
        ahorro('alcancia', { inicial: 40_000 }),
      ],
      deudas: [deuda('coop', { inicial: 600_000 })],
    });
    expect(loQueHayHoy(suyas, abrirLibro(suyas), 'COP')).toEqual({
      moneda: 'COP',
      conCuentas: true,
      disponible: 700_000,
      ahorros: 2_340_000,
      deudas: 600_000,
      patrimonio: 2_440_000,
    });
  });

  it('apartar y gastar de lo apartado no cambian lo que se tiene más que en lo gastado', () => {
    const base = {
      cuentas: [cuenta('banco', { inicial: 1_000_000 })],
      ahorros: [ahorro('viaje', { cuenta: 'banco' })],
    };
    const aporte = movimiento('aporte', 200_000, DIA, {
      cuenta: 'banco',
      cuentaDestino: 'banco',
      ahorroId: 'viaje',
    });
    const apartado = finanzas({ ...base, movimientos: [aporte] });
    expect(loQueHayHoy(apartado, abrirLibro(apartado), 'COP')).toMatchObject({
      disponible: 800_000,
      ahorros: 200_000,
      patrimonio: 1_000_000,
    });

    const usado = finanzas({
      ...base,
      movimientos: [
        aporte,
        movimiento('gasto', 150_000, '2026-01-20', {
          cuenta: 'banco',
          ahorroId: 'viaje',
          categoria: 'entretenimiento',
        }),
      ],
    });
    const libro = abrirLibro(usado);
    expect(loQueHayHoy(usado, libro, 'COP')).toMatchObject({
      disponible: 800_000,
      ahorros: 50_000,
      patrimonio: 850_000,
    });
    const totales = totalesDe(usado, libro, ENERO, 'COP');
    expect(totales).toMatchObject({ gastos: 150_000, conLoAhorrado: 150_000, apartado: 200_000 });
    expect(totales.delMes.size).toBe(0);
  });

  it('cada moneda por su lado', () => {
    const suyas = finanzas({
      cuentas: [cuenta('banco', { inicial: 10 }), cuenta('d', { inicial: 500, moneda: 'USD' })],
      movimientos: [movimiento('ingreso', 7, DIA, { cuenta: 'd', moneda: 'USD' })],
    });
    const libro = abrirLibro(suyas);
    expect(monedasEnUso(suyas)).toEqual(['COP', 'USD']);
    expect(loQueHayHoy(suyas, libro, 'COP').disponible).toBe(10);
    expect(loQueHayHoy(suyas, libro, 'USD').disponible).toBe(507);
    expect(totalesDe(suyas, libro, ENERO, 'COP').ingresos).toBe(0);
  });
});

describe('cuadrar con el banco', () => {
  const cuadre = (dia: string, cuando: string) => ({ dia, saldo: 0, diferencia: 0, cuando });

  it('un movimiento está cuadrado si se comparó después de apuntarlo', () => {
    const uno = movimiento('gasto', 10, DIA, {
      cuenta: 'banco',
      creadoEn: '2026-01-10T12:00:00.000Z',
    });
    const con = (...cuadres: ReturnType<typeof cuadre>[]) => [cuenta('banco', { cuadres })];
    expect(estaCuadrado(uno, con())).toBe(false);
    expect(estaCuadrado(uno, con(cuadre('2026-01-10', '2026-01-10T13:00:00.000Z')))).toBe(true);
    // Uno de un día anterior no lo miró.
    expect(estaCuadrado(uno, con(cuadre('2026-01-09', '2026-01-11T13:00:00.000Z')))).toBe(false);
  });

  it('y si después se cambia, deja de estarlo', () => {
    const uno = movimiento('gasto', 10, DIA, {
      cuenta: 'banco',
      cambios: [
        {
          cuando: '2026-01-12T08:00:00.000Z',
          tipo: 'gasto',
          valor: 9,
          dia: DIA,
          categoria: null,
          cuenta: 'banco',
        },
      ],
    });
    expect(
      estaCuadrado(uno, [
        cuenta('banco', { cuadres: [cuadre('2026-01-10', '2026-01-11T13:00:00.000Z')] }),
      ]),
    ).toBe(false);
  });
});

it('lo que se suele gastar sale solo de los meses que tienen algo', () => {
  const suyas = finanzas({
    movimientos: [
      movimiento('gasto', 300_000, '2026-02-03', { categoria: 'alimentacion' }),
      movimiento('gasto', 500_000, '2026-03-03', { categoria: 'alimentacion' }),
      // Este mes todavía no ha acabado: no cuenta.
      movimiento('gasto', 900_000, '2026-04-03', { categoria: 'alimentacion' }),
    ],
  });
  const medio = gastoMedio(suyas, abrirLibro(suyas), '2026-04-20', 'COP');
  expect(medio).toMatchObject({ meses: 2, alMes: 400_000 });
});
