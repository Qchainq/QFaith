// Lo primero que se ve, y el único paso que se propone.
import { cabenAlLado } from '../components/resumen/cabenAlLado';
import { AJUSTES_DE_SERIE, type Finanzas, type QueSeQuierePrimero } from '../models/finanzas';
import { TEMAS } from '../models/temas';
import { abrirLibro } from '../use-cases/libro';
import { proximoPaso, temaDelDia } from '../use-cases/proximoPaso';
import { resumir } from '../use-cases/resumen';
import { ahorro, cuenta, deuda, finanzas, movimiento, presupuesto } from './datosDePrueba';

const HOY = '2026-08-15';
const conAjustes = (suyos: Partial<Finanzas['ajustes']>) => ({ ...AJUSTES_DE_SERIE, ...suyos });

describe('lo primero', () => {
  const ver = (mias: Finanzas) => resumir(mias, abrirLibro(mias), HOY, ['COP', 'USD', 'EUR']);
  const gasto = movimiento('gasto', 30, HOY, { categoria: 'alimentacion' });
  const ingreso = movimiento('ingreso', 100, HOY);

  it('sin nada no se inventa una cifra', () => {
    expect(ver(finanzas({})).primero).toEqual({ que: 'nada' });
  });

  it('sin cuentas no se dice que haya disponible, sino lo que va quedando del mes', () => {
    expect(ver(finanzas({ movimientos: [gasto, ingreso] })).primero).toEqual({
      que: 'delMes',
      valor: 70,
    });
  });

  it('con cuentas, lo disponible; y con presupuesto, lo que queda de él', () => {
    const conCuenta = finanzas({ cuentas: [cuenta('banco', { inicial: 500 })] });
    expect(ver(conCuenta).primero).toEqual({ que: 'disponible', valor: 500 });
    const conPresupuesto = finanzas({
      ...conCuenta,
      movimientos: [gasto],
      presupuestos: [
        presupuesto('2026-08', { lineas: [{ categoria: 'alimentacion', valor: 90 }] }),
      ],
    });
    expect(ver(conPresupuesto).primero).toMatchObject({ que: 'presupuesto', del: { queda: 60 } });
  });

  it('otra moneda va aparte, y la que no tiene nada no sale', () => {
    const mias = finanzas({
      movimientos: [gasto, movimiento('gasto', 5, HOY, { moneda: 'USD' })],
    });
    const { mes, otras } = ver(mias);
    expect(mes.gastos).toBe(30);
    expect(otras).toMatchObject([{ hay: { moneda: 'USD' }, mes: { gastos: 5 } }]);
  });
});

describe('el siguiente paso', () => {
  const paso = (mias: Finanzas) => proximoPaso(mias, abrirLibro(mias), HOY);

  it.each([
    [null, 'movimiento'],
    ['registrar', 'movimiento'],
    ['presupuesto', 'presupuesto'],
    ['deudas', 'deuda'],
    ['ahorro', 'ahorro'],
  ] as const)('a quien dijo «%s» se le propone %s', (primero, esperado) => {
    const ajustes = conAjustes({ primero: primero as QueSeQuierePrimero | null });
    expect(paso(finanzas({ ajustes }))).toEqual({ paso: esperado });
  });

  const lleno = {
    ajustes: conAjustes({}),
    cuentas: [cuenta('banco', { desde: '2026-08-01' })],
    movimientos: [movimiento('gasto', 1, '2026-08-02', { cuenta: 'banco' })],
    presupuestos: [presupuesto('2026-08')],
    ahorros: [ahorro('viaje')],
  };

  it('las deudas solo se le nombran a quien quiso empezar por ellas o ya tiene varias', () => {
    expect(paso(finanzas(lleno))).toMatchObject({ paso: 'tema' });
    expect(paso(finanzas({ ...lleno, deudas: [deuda('una'), deuda('otra')] }))).toEqual({
      paso: 'plan',
    });
    expect(paso(finanzas({ ...lleno, deudas: [deuda('una')] }))).toMatchObject({ paso: 'tema' });
  });

  it('a quien ya lo lleva todo, cuadrar una vez al mes si ha habido algo', () => {
    const deHaceTiempo = [cuenta('banco', { desde: '2026-07-01' })];
    expect(paso(finanzas({ ...lleno, cuentas: deHaceTiempo }))).toEqual({
      paso: 'cuadrar',
      cuenta: 'banco',
      nombre: 'banco',
    });
    const reciente = [
      cuenta('banco', {
        desde: '2026-07-01',
        cuadres: [{ dia: '2026-08-10', saldo: 0, diferencia: 0, cuando: '2026-08-10T10' }],
      }),
    ];
    expect(paso(finanzas({ ...lleno, cuentas: reciente }))).toMatchObject({ paso: 'tema' });
  });

  it('si no falta nada, no se inventa una tarea', () => {
    const ajustes = conAjustes({ leidos: TEMAS.map(({ id }) => id) });
    expect(paso(finanzas({ ...lleno, ajustes }))).toBeNull();
  });
});

it('el pasaje cambia cada día y pasa por los diez temas', () => {
  const dias = Array.from({ length: 10 }, (_, i) => `2026-08-${String(10 + i)}`);
  expect(new Set(dias.map((dia) => temaDelDia(dia).id)).size).toBe(TEMAS.length);
  expect(temaDelDia(HOY)).toBe(temaDelDia(HOY));
  expect(temaDelDia('2025-12-31')).toBeDefined();
});

describe('si las cifras caben una al lado de otra', () => {
  // Lo que queda dentro de la tarjeta en un teléfono de 390, y en uno de 360.
  const caben = (cifras: readonly string[], ancho: number, letra = 1) =>
    cabenAlLado(cifras, { ancho, hueco: 8, tamano: 16 * letra });

  it.each([
    [['$3.780.000', '$950.000', '$378.000'], 318, 1, true],
    // Con el código de la moneda son catorce caracteres.
    [['$3.780.000 COP', '$950.000 COP', '$378.000 COP'], 318, 1, false],
    [['$12.750.000', '$3.780.000', '$378.000'], 288, 1, false],
    [['$12.750.000', '$3.780.000', '$378.000'], 318, 1.3, false],
    [['•••••', '•••••', '•••••'], 288, 1, true],
    [['$12.750.000'], 288, 1.5, true],
    [[], 288, 1, true],
  ] as const)('%j en %d puntos, letra ×%d: %s', (cifras, ancho, letra, esperado) => {
    expect(caben(cifras, ancho, letra)).toBe(esperado);
  });
});
