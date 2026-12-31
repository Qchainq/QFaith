import { abrirLibro } from '../use-cases/libro';
import {
  aplicarFormulario,
  conPropuestas,
  FORMULARIO_VACIO,
  formularioDePresupuesto,
  ingresoMedio,
  ponerLinea,
  quitarLinea,
  sumaDelFormulario,
} from '../use-cases/escribirPresupuesto';
import { presupuestoVacio } from '../use-cases/presupuesto';
import { finanzas, movimiento, presupuesto } from './datosDePrueba';

const linea = (categoria: string, valor: number) => ({ categoria, valor });
const guardado = presupuesto('2026-08', {
  ingreso: 2_000_000,
  lineas: [linea('vivienda', 800_000), linea('salud', 100_000), linea('compras', 50_000)],
  soloEsteMes: [linea('vivienda', 750_000), linea('salud', 150_000)],
});
const alAbrir = formularioDePresupuesto(guardado);

describe('lo que se escribe en un presupuesto', () => {
  it('suma lo repartido y dice lo que queda, también si se pasa', () => {
    const valores = {
      ingreso: 1_000_000,
      lineas: [linea('vivienda', 800_000), { categoria: 'salud', valor: null }],
    };
    expect(sumaDelFormulario(valores)).toEqual({ repartido: 800_000, porRepartir: 200_000 });
    expect(sumaDelFormulario({ ...valores, ingreso: 700_000 }).porRepartir).toBe(-100_000);
    expect(sumaDelFormulario({ ...valores, ingreso: null }).porRepartir).toBeNull();
  });

  it('las propuestas rellenan los huecos y no tocan lo ya puesto', () => {
    const valores = {
      ingreso: null,
      lineas: [linea('vivienda', 1), { categoria: 'salud', valor: null }],
    };
    expect(
      conPropuestas(valores, [linea('vivienda', 9), linea('salud', 8), linea('compras', 7)]),
    ).toEqual([linea('vivienda', 1), linea('salud', 8), linea('compras', 7)]);
  });
});

describe('guardar lo escrito', () => {
  it('uno nuevo lleva solo las líneas con importe', () => {
    const valores = {
      ingreso: 900,
      lineas: [linea('vivienda', 500), { categoria: 'salud', valor: null }, linea('compras', 0)],
    };
    expect(
      aplicarFormulario(presupuestoVacio('2026-08', 'COP'), {
        alAbrir: FORMULARIO_VACIO,
        valores,
        moneda: 'COP',
      }),
    ).toMatchObject({ ingreso: 900, lineas: [linea('vivienda', 500), linea('compras', 0)] });
  });

  it('lo que se movió este mes sigue movido, menos en lo que se corrige', () => {
    const valores = { ...alAbrir, lineas: ponerLinea(alAbrir, 'vivienda', 820_000) };
    const queda = aplicarFormulario(guardado, { alAbrir, valores, moneda: 'COP' });
    expect(queda.lineas[0]).toEqual(linea('vivienda', 820_000));
    expect(queda.soloEsteMes).toEqual([linea('salud', 150_000)]);
  });

  it('no pisa lo que llegó de otro teléfono mientras se escribía', () => {
    const alLlegar = {
      ...guardado,
      ingreso: 2_500_000,
      lineas: [linea('vivienda', 790_000), linea('salud', 100_000), linea('transporte', 60_000)],
    };
    const valores = { ...alAbrir, lineas: ponerLinea(alAbrir, 'salud', 120_000) };
    const queda = aplicarFormulario(alLlegar, { alAbrir, valores, moneda: 'COP' });
    // Allí se cambió vivienda, se añadió transporte y se quitó compras; aquí, solo salud.
    expect(queda.ingreso).toBe(2_500_000);
    expect(queda.lineas).toEqual([
      linea('vivienda', 790_000),
      linea('salud', 120_000),
      linea('transporte', 60_000),
    ]);
  });

  it('quitar una línea la quita, con lo que se hubiera movido', () => {
    const valores = { ...alAbrir, lineas: quitarLinea(alAbrir, 'salud') };
    const queda = aplicarFormulario(guardado, { alAbrir, valores, moneda: 'COP' });
    expect(queda.lineas.map(({ categoria }) => categoria)).toEqual(['vivienda', 'compras']);
    expect(queda.soloEsteMes).toEqual([linea('vivienda', 750_000)]);
  });

  it('en otra moneda empieza de nuevo: unos pesos no son unos dólares', () => {
    const valores = { ingreso: 100, lineas: [linea('salud', 50)] };
    expect(aplicarFormulario(guardado, { alAbrir, valores, moneda: 'USD' })).toMatchObject({
      moneda: 'USD',
      ingreso: 100,
      lineas: [linea('salud', 50)],
      soloEsteMes: [],
    });
  });
});

it('lo que suele entrar sale de los meses de antes que tienen algo', () => {
  const todo = finanzas({
    movimientos: [
      movimiento('ingreso', 1_000, '2026-06-01'),
      movimiento('ingreso', 2_000, '2026-07-01'),
      // El de ahora no ha acabado.
      movimiento('ingreso', 9_000, '2026-08-01'),
    ],
  });
  expect(ingresoMedio(todo, abrirLibro(todo), '2026-08-15', 'COP')).toBe(1_500);
  expect(ingresoMedio(finanzas({}), abrirLibro(finanzas({})), '2026-08-15', 'COP')).toBeNull();
});
