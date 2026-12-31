// Qué movimientos se ven, y repartidos por meses y por días.
import { abrirLibro } from '../use-cases/libro';
import {
  categoriaDe,
  loQueSeFiltra,
  losQueSeVen,
  porMesesYDias,
} from '../use-cases/verMovimientos';
import { cuenta, finanzas, movimiento } from './datosDePrueba';

const mercado = movimiento('gasto', 45_000, '2026-08-15', {
  id: 'mercado',
  categoria: 'alimentacion',
  cuenta: 'banco',
  descripcion: 'Mercado de la semana',
  etiquetas: ['Casa'],
  persona: 'Marta, Juan',
});
const sueldo = movimiento('ingreso', 2_000_000, '2026-08-01', {
  id: 'sueldo',
  categoria: 'salario',
  cuenta: 'banco',
});
const pasar = movimiento('traspaso', 100_000, '2026-07-30', {
  id: 'pasar',
  cuenta: 'banco',
  cuentaDestino: 'nequi',
});
const libroCaro = movimiento('gasto', 2550, '2026-07-30', {
  id: 'libro',
  moneda: 'USD',
  categoria: 'educacion',
  etiquetas: ['casa', 'Estudio'],
});
const todos = [mercado, sueldo, pasar, libroCaro];
const ids = (unos: readonly { readonly id: string }[]) => unos.map(({ id }) => id);
const sinNombres = () => [];

describe('filtrar', () => {
  it.each([
    ['nada', {}, ['mercado', 'sueldo', 'pasar', 'libro']],
    ['por tipo', { tipo: 'gasto' as const }, ['mercado', 'libro']],
    ['por categoría', { categoria: 'salario' }, ['sueldo']],
    ['por cuenta, también a la que llega', { cuenta: 'nequi' }, ['pasar']],
    ['por etiqueta, se escriba como se escriba', { etiqueta: 'casa' }, ['mercado', 'libro']],
    ['por persona, aunque haya varias', { persona: 'juan' }, ['mercado']],
    ['por mes', { mes: '2026-07' }, ['pasar', 'libro']],
    ['por dos cosas a la vez', { tipo: 'gasto' as const, mes: '2026-08' }, ['mercado']],
    ['por lo escrito, sin tildes ni orden', { palabras: 'SEMANA merc' }, ['mercado']],
    ['por la cifra seguida', { palabras: '45000' }, ['mercado']],
    ['por la cifra con puntos', { palabras: '45.000' }, ['mercado']],
    ['por algo que no está', { palabras: 'avión' }, []],
  ])('%s', (_que, filtro, esperados) => {
    expect(ids(losQueSeVen(todos, filtro, sinNombres))).toEqual(esperados);
  });

  it('también se encuentra por cómo se llama su cuenta', () => {
    const nombres = ({ cuenta: id }: { readonly cuenta: string | null }) => [
      id === null ? null : 'Bancolombia',
    ];
    expect(ids(losQueSeVen(todos, { palabras: 'bancolom' }, nombres))).toHaveLength(3);
  });
});

it('un traspaso no es de ninguna categoría, y un pago es de deudas', () => {
  expect(categoriaDe(pasar)).toBeNull();
  expect(categoriaDe(movimiento('pago', 1, '2026-08-01'))).toBe('deudas');
  expect(categoriaDe(movimiento('ingreso', 1, '2026-08-01'))).toBe('otrosIngresos');
});

it('van por meses y por días, y las monedas no se suman', () => {
  const libro = abrirLibro(
    finanzas({ cuentas: [cuenta('banco'), cuenta('nequi')], movimientos: todos }),
  );
  const tramos = porMesesYDias(todos, libro, ['COP', 'USD']);
  expect(tramos.map((uno) => (uno.clase === 'mes' ? uno.mes : uno.dia))).toEqual([
    '2026-08',
    '2026-08-15',
    '2026-08-01',
    '2026-07',
    '2026-07-30',
  ]);
  expect(tramos[0]).toMatchObject({
    totales: [{ moneda: 'COP', entra: 2_000_000, sale: 45_000 }],
  });
  // Lo que se pasó de una cuenta a otra ni entró ni salió.
  expect(tramos[3]).toMatchObject({ totales: [{ moneda: 'USD', entra: 0, sale: 2550 }] });
  expect(tramos[4]).toMatchObject({ movimientos: [pasar, libroCaro] });
});

it('solo se ofrece filtrar por lo que hay, y lo más usado delante', () => {
  expect(loQueSeFiltra(todos)).toEqual({
    tipos: ['gasto', 'ingreso', 'traspaso'],
    cuentas: ['banco', 'nequi'],
    categorias: ['alimentacion', 'salario', 'educacion'],
    etiquetas: ['Casa', 'Estudio'],
    personas: ['Marta', 'Juan'],
  });
});
