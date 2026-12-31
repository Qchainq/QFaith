// Lo que se escribe de un movimiento, y lo que queda guardado de ello.
import type { GastoEntendido } from '../use-cases/entenderGasto';
import {
  alCambiar,
  conLoEntendido,
  formularioDe,
  formularioNuevo,
  interesPropuesto,
  monedaDe,
  monedaDelOtroLado,
  type FormularioMovimiento,
} from '../use-cases/formularioMovimiento';
import { abrirLibro } from '../use-cases/libro';
import {
  contenidoDe,
  fijoDe,
  loEscrito,
  loQueFalta,
  puedeRepetirse,
} from '../use-cases/movimientoEscrito';
import { vezCercana } from '../use-cases/vezCercana';
import { ahorro, cuando, cuenta, deuda, fijo, finanzas, movimiento } from './datosDePrueba';

const HOY = '2026-08-15';
const mias = finanzas({
  cuentas: [
    cuenta('banco', { inicial: 1_000_000 }),
    cuenta('nequi', { tipo: 'billetera' }),
    cuenta('dolares', { moneda: 'USD' }),
    cuenta('vieja', { cerrada: true }),
  ],
  deudas: [
    deuda('prestamo', { tasa: 2, tasaEs: 'mensual', cuota: 200_000, cuenta: 'banco' }),
    deuda('visa', { tipo: 'tarjeta', moneda: 'USD' }),
  ],
  ahorros: [
    ahorro('viaje', { inicial: 300_000, aporte: 50_000, cuenta: 'nequi' }),
    ahorro('casa', { moneda: 'USD' }),
  ],
});
const libro = abrirLibro(mias);
const donde = { libro, hoy: HOY };
const nuevo = (
  como: Parameters<typeof formularioNuevo>[0]['como'] = null,
  sobre: string | null = null,
): FormularioMovimiento => formularioNuevo({ como, sobre }, mias, libro, HOY);

describe('con qué se empieza', () => {
  it('un gasto de hoy, sin adivinar de qué cuenta si hay varias', () => {
    expect(nuevo()).toMatchObject({ tipo: 'gasto', dia: HOY, valor: null, cuenta: null });
  });

  it('la única cuenta abierta ya va puesta, y con varias la de la última vez', () => {
    const una = finanzas({ cuentas: [cuenta('banco'), cuenta('vieja', { cerrada: true })] });
    expect(formularioNuevo({ como: 'gasto', sobre: null }, una, abrirLibro(una), HOY).cuenta).toBe(
      'banco',
    );
    const varias = finanzas({
      ...mias,
      movimientos: [
        movimiento('gasto', 10, '2026-08-10', { cuenta: 'nequi' }),
        movimiento('gasto', 10, '2026-08-01', { cuenta: 'banco' }),
      ],
    });
    expect(
      formularioNuevo({ como: 'gasto', sobre: null }, varias, abrirLibro(varias), HOY).cuenta,
    ).toBe('nequi');
  });

  it('desde una cuenta, una tarjeta, una deuda o un ahorro, con ellos puestos', () => {
    expect(nuevo('traspaso', 'nequi')).toMatchObject({ tipo: 'traspaso', cuenta: 'nequi' });
    expect(nuevo('gasto', 'visa')).toMatchObject({ deudaId: 'visa', cuenta: null, moneda: 'USD' });
    expect(nuevo('pago', 'prestamo')).toMatchObject({
      tipo: 'pago',
      deudaId: 'prestamo',
      cuenta: 'banco',
      valor: 200_000,
    });
    expect(nuevo('aporte', 'viaje')).toMatchObject({ ahorroId: 'viaje', valor: 50_000 });
    expect(nuevo('usar', 'viaje')).toMatchObject({
      tipo: 'gasto',
      ahorroId: 'viaje',
      cuenta: 'nequi',
    });
    expect(nuevo('dar')).toMatchObject({ tipo: 'gasto', categoria: 'generosidad' });
  });

  it('otro igual es de hoy, y no es de la misma vez ni trae sus cambios', () => {
    const uno = movimiento('gasto', 45_000, '2026-07-01', {
      id: 'uno',
      categoria: 'alimentacion',
      etiquetas: ['casa', 'mercado'],
      origen: { fijoId: 'f', dia: '2026-07-01' },
    });
    const con = finanzas({ ...mias, movimientos: [uno] });
    const igual = formularioNuevo({ como: 'igual', sobre: 'uno' }, con, abrirLibro(con), HOY);
    expect(igual).toMatchObject({ valor: 45_000, dia: HOY, etiquetas: 'casa, mercado' });
    expect(contenidoDe(igual, con, 0)).toMatchObject({ origen: null, cambios: [] });
  });
});

describe('al cambiar algo', () => {
  it('la moneda sigue a la cuenta, y lo escrito sigue siendo lo mismo', () => {
    const veinte = { ...nuevo(), valor: 20 };
    const cambio = alCambiar(veinte, { cuenta: 'dolares' }, mias);
    // Veinte pesos eran 20; veinte dólares son 2000 centavos.
    expect(cambio).toMatchObject({ moneda: 'USD', valor: 2000 });
  });

  it('una categoría de gasto no se queda en un ingreso', () => {
    const gasto = { ...nuevo(), categoria: 'alimentacion' };
    expect(alCambiar(gasto, { tipo: 'ingreso' }, mias)).toMatchObject({ categoria: null });
    // Pero al ir a un traspaso y volver, sigue.
    expect(alCambiar(gasto, { tipo: 'traspaso' }, mias)).not.toHaveProperty('categoria');
  });

  it('la primera vez de lo que se repite va con la fecha, mientras no se le ponga otra', () => {
    expect(alCambiar(nuevo(), { dia: '2026-08-10' }, mias).cuando?.primera).toBe('2026-08-10');
    const conOtra = { ...nuevo(), cuando: cuando('2026-09-01') };
    expect(alCambiar(conOtra, { dia: '2026-08-10' }, mias)).not.toHaveProperty('cuando');
  });

  it('con otra deuda se vuelve a proponer el interés', () => {
    const suyo = { ...nuevo('pago', 'prestamo'), interes: 5, interesSuyo: true };
    expect(alCambiar(suyo, { deudaId: 'visa' }, mias)).toMatchObject({
      interes: null,
      interesSuyo: false,
    });
  });
});

describe('lo que falta', () => {
  const con = (suyo: Partial<FormularioMovimiento>): FormularioMovimiento => ({
    ...nuevo(),
    valor: 1000,
    ...suyo,
  });
  it.each([
    ['cuánto', con({ valor: 0 }), 'valor'],
    ['la deuda que se paga', con({ tipo: 'pago' }), 'elegirDeuda'],
    ['el ahorro para el que se aparta', con({ tipo: 'aporte' }), 'elegirAhorro'],
    [
      'la otra cuenta',
      con({ tipo: 'traspaso', cuenta: 'banco', cuentaDestino: 'banco' }),
      'dosCuentas',
    ],
    [
      'cuánto llegó en la otra moneda',
      con({ tipo: 'traspaso', cuenta: 'banco', cuentaDestino: 'dolares' }),
      'cuantoLlego',
    ],
    ['nada en el futuro', con({ dia: '2026-08-16' }), 'aunNoHaSido'],
    ['que haya lo que se saca', con({ tipo: 'retiro', ahorroId: 'casa' }), 'masDeLoApartado'],
    [
      'no sacar más de lo apartado',
      con({ tipo: 'retiro', ahorroId: 'viaje', valor: 300_001 }),
      'masDeLoApartado',
    ],
    [
      'que el interés quepa en el pago',
      con({ tipo: 'pago', deudaId: 'prestamo', interes: 1001, interesSuyo: true }),
      'interesDeMas',
    ],
  ] as const)('%s', (_que, valores, falta) => {
    expect(loQueFalta(valores, mias, donde)).toBe(falta);
  });

  it('un gasto sin cuenta ni categoría se puede guardar: ya se verá', () => {
    expect(loQueFalta(con({}), mias, donde)).toBeNull();
  });

  it('al cambiar lo que se sacó, no cuenta contra sí mismo', () => {
    const habia = movimiento('retiro', 300_000, HOY, { ahorroId: 'viaje' });
    const todo = finanzas({ ...mias, movimientos: [habia] });
    const { nota: _nota, ...resto } = formularioDe(habia);
    expect(
      loQueFalta({ ...resto, nota: 'Para los pasajes' }, todo, {
        libro: abrirLibro(todo),
        hoy: HOY,
        habia,
      }),
    ).toBeNull();
  });
});

describe('lo que se guarda', () => {
  it('solo lo de su tipo, aunque se haya escrito para otro', () => {
    const lleno: FormularioMovimiento = {
      ...nuevo(),
      valor: 1000,
      categoria: 'generosidad',
      dar: 'diezmo',
      cuenta: 'banco',
      cuentaDestino: 'nequi',
      deudaId: 'prestamo',
      ahorroId: 'viaje',
      etiquetas: 'Casa, casa,  , mercado',
      persona: ' Marta , ',
      descripcion: '  Dos cosas ',
    };
    expect(contenidoDe({ ...lleno, tipo: 'traspaso' }, mias, 5)).toMatchObject({
      categoria: null,
      dar: null,
      deudaId: null,
      ahorroId: null,
      interes: 0,
      cuenta: 'banco',
      cuentaDestino: 'nequi',
      etiquetas: ['Casa', 'mercado'],
      persona: 'Marta',
      descripcion: 'Dos cosas',
    });
    expect(contenidoDe({ ...lleno, tipo: 'pago' }, mias, 5)).toMatchObject({
      deudaId: 'prestamo',
      interes: 5,
      cuentaDestino: null,
    });
    // Lo que se aparta va a donde se guarda ese ahorro.
    expect(contenidoDe({ ...lleno, tipo: 'aporte' }, mias, 0)).toMatchObject({
      ahorroId: 'viaje',
      cuentaDestino: 'nequi',
    });
    expect(contenidoDe(lleno, mias, 0)).toMatchObject({ dar: 'diezmo', cuentaDestino: null });
  });

  it('entre monedas guarda las dos cifras, y en la misma solo una', () => {
    const traspaso = {
      ...nuevo('traspaso', 'banco'),
      valor: 400_000,
      cuentaDestino: 'dolares',
      valorDestino: 10_000,
    };
    expect(monedaDe(traspaso, mias)).toBe('COP');
    expect(monedaDelOtroLado(traspaso, mias)).toBe('USD');
    expect(contenidoDe(traspaso, mias, 0)).toMatchObject({ valor: 400_000, valorDestino: 10_000 });
    expect(contenidoDe({ ...traspaso, cuentaDestino: 'nequi' }, mias, 0).valorDestino).toBeNull();
  });

  it('el interés se propone con la tasa apuntada', () => {
    // El 2 % de un millón.
    expect(interesPropuesto(nuevo('pago', 'prestamo'), mias, libro)).toBe(20_000);
    expect(interesPropuesto(nuevo('gasto'), mias, libro)).toBe(0);
  });

  it('abrir y cerrar no es haber escrito nada, y escribir cuánto sí', () => {
    const partida = nuevo();
    expect(loEscrito({ ...partida, cuenta: 'banco' }, partida)).toBeNull();
    expect(loEscrito({ ...partida, valor: 5 }, partida)).not.toBeNull();
    expect(loEscrito({ ...partida, conAdjuntos: true }, partida)).not.toBeNull();
  });
});

describe('lo entendido de una frase', () => {
  const nada: GastoEntendido = {
    tipo: null,
    valor: null,
    moneda: null,
    dia: null,
    categoria: null,
    dar: null,
    cuenta: null,
    cuentaDestino: null,
    deudaId: null,
    ahorroId: null,
    descripcion: '',
  };
  it('lo dicho manda, y de lo demás se queda lo que había', () => {
    const valores = { ...nuevo('ingreso'), cuenta: 'banco' };
    expect(conLoEntendido(valores, { ...nada, valor: 45_000 }, mias)).toMatchObject({
      tipo: 'ingreso',
      valor: 45_000,
      cuenta: 'banco',
      dia: HOY,
    });
  });

  it('unos dólares no salen de una cuenta en pesos', () => {
    const valores = { ...nuevo(), cuenta: 'banco' };
    expect(conLoEntendido(valores, { ...nada, valor: 2000, moneda: 'USD' }, mias)).toMatchObject({
      cuenta: null,
      moneda: 'USD',
      valor: 2000,
    });
  });

  it('con la tarjeta, no sale también de la cuenta de siempre', () => {
    const valores = { ...nuevo(), cuenta: 'banco' };
    expect(
      conLoEntendido(valores, { ...nada, tipo: 'gasto', deudaId: 'visa' }, mias),
    ).toMatchObject({ cuenta: null, deudaId: 'visa', moneda: 'USD' });
  });
});

describe('hacerlo fijo', () => {
  it('solo lo que entra y lo que sale', () => {
    expect(puedeRepetirse({ tipo: 'gasto' })).toBe(true);
    expect(puedeRepetirse({ tipo: 'ingreso' })).toBe(true);
    expect(puedeRepetirse({ tipo: 'traspaso' })).toBe(false);
  });

  it('lleva lo mismo, y su clase sale de la categoría', () => {
    const luz = movimiento('gasto', 80_000, HOY, { categoria: 'servicios', cuenta: 'banco' });
    expect(fijoDe(luz, 'La luz', cuando(HOY))).toMatchObject({
      de: 'pago',
      que: 'servicios',
      nombre: 'La luz',
      valor: 80_000,
      cuenta: 'banco',
    });
    expect(fijoDe(movimiento('ingreso', 1, HOY), 'Sueldo', cuando(HOY)).de).toBe('ingreso');
  });
});

describe('si se parece a algo pendiente', () => {
  const con = finanzas({ fijos: [fijo('arriendo', { cuando: cuando('2026-08-05') })] });
  const suyo = abrirLibro(con);
  it('el arriendo unos días después es el arriendo', () => {
    const pago = movimiento('gasto', 1_000_000, '2026-08-09', { categoria: 'vivienda' });
    expect(vezCercana(pago, con, suyo, HOY)).toMatchObject({ dia: '2026-08-05' });
  });
  it('otra cosa de otro valor no lo es', () => {
    const otra = movimiento('gasto', 30_000, '2026-08-09', { categoria: 'vivienda' });
    expect(vezCercana(otra, con, suyo, HOY)).toBeNull();
  });
});
