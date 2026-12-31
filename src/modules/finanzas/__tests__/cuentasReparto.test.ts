// Las cuentas con su saldo, cuánto suman y qué se guarda de una.
import { cuentaDe, formularioDeCuenta, puedeCambiarDeMoneda } from '../use-cases/formularioCuenta';
import { losDeLaCuenta, repartirCuentas, ultimoCuadre } from '../use-cases/lasCuentas';
import { abrirLibro } from '../use-cases/libro';
import { ahorro, cuenta, finanzas, movimiento } from './datosDePrueba';

const cuadre = (dia: string, cuando: string) => ({ dia, cuando, saldo: 0, diferencia: 0 });

it('las de ahorro van aparte, las cerradas a un lado y las monedas sin sumar', () => {
  const mias = finanzas({
    cuentas: [
      cuenta('banco', { inicial: 100 }),
      cuenta('nequi', { tipo: 'billetera', inicial: 50 }),
      cuenta('guardado', { tipo: 'ahorros', inicial: 900 }),
      cuenta('dolares', { moneda: 'USD', inicial: 7 }),
      cuenta('vieja', { cerrada: true, inicial: 5 }),
    ],
    ahorros: [ahorro('viaje', { cuenta: 'banco', inicial: 30 })],
  });
  const { abiertas, cerradas } = repartirCuentas(mias, abrirLibro(mias), ['COP', 'USD', 'EUR']);
  expect(abiertas.map(({ moneda }) => moneda)).toEqual(['COP', 'USD']);
  expect(abiertas[0]).toMatchObject({ suman: 150, apartado: 30, guardan: 900 });
  expect(cerradas).toMatchObject([{ cuenta: { id: 'vieja' }, saldo: 5 }]);
});

it('dice cuántos movimientos son de antes de empezar a llevarla', () => {
  const la = cuenta('banco', { desde: '2026-08-10' });
  const unos = [
    movimiento('gasto', 1, '2026-08-12', { cuenta: 'banco' }),
    movimiento('traspaso', 1, '2026-08-01', { cuenta: 'otra', cuentaDestino: 'banco' }),
    movimiento('gasto', 1, '2026-08-12', { cuenta: 'otra' }),
  ];
  const { suyos, deAntes } = losDeLaCuenta(unos, la);
  expect(suyos).toHaveLength(2);
  expect(deAntes).toBe(1);
});

it('el último cuadre es el último que se hizo', () => {
  expect(ultimoCuadre({ cuadres: [] })).toBeNull();
  const cuadres = [cuadre('2026-08-10', '2026-08-10T10'), cuadre('2026-08-12', '2026-08-12T10')];
  expect(ultimoCuadre({ cuadres })?.dia).toBe('2026-08-12');
});

describe('escribir una', () => {
  const nombre = (tipo: string) => `La de ${tipo}`;
  it('sin nombre se llama como lo que es, y sin cifra empieza en cero', () => {
    const vacia = {
      ...formularioDeCuenta(undefined, 'COP', '2026-08-15'),
      tipo: 'efectivo' as const,
    };
    expect(cuentaDe(vacia, undefined, nombre)).toMatchObject({
      nombre: 'La de efectivo',
      inicial: 0,
      desde: '2026-08-15',
      cerrada: false,
      cuadres: [],
    });
  });

  it('al cambiarla sigue cerrada y con sus cuadres', () => {
    const la = cuenta('banco', { cerrada: true, cuadres: [cuadre('2026-08-10', 'x')] });
    const cambiada = cuentaDe(
      { ...formularioDeCuenta(la, 'COP', '2026-08-15'), nombre: 'Otra' },
      la,
      nombre,
    );
    expect(cambiada).toMatchObject({ nombre: 'Otra', cerrada: true, cuadres: la.cuadres });
  });

  it('con algo dentro ya no cambia de moneda', () => {
    const usada = finanzas({
      cuentas: [cuenta('banco')],
      movimientos: [movimiento('traspaso', 1, '2026-08-01', { cuentaDestino: 'banco' })],
    });
    expect(puedeCambiarDeMoneda(usada, undefined)).toBe(true);
    expect(puedeCambiarDeMoneda(usada, 'banco')).toBe(false);
    expect(puedeCambiarDeMoneda(finanzas({ cuentas: [cuenta('banco')] }), 'banco')).toBe(true);
    expect(
      puedeCambiarDeMoneda(finanzas({ ahorros: [ahorro('a', { cuenta: 'banco' })] }), 'banco'),
    ).toBe(false);
  });
});
