import { comoVaElAhorro } from '../use-cases/ahorros';
import {
  alMes,
  creciendo,
  interesDe,
  tasaAnual,
  tasaDelMes,
  tasaPorVez,
} from '../use-cases/interes';
import { abrirLibro } from '../use-cases/libro';
import {
  compromisosDe,
  movimientoDeUnaVez,
  porPagar,
  vecesEntre,
  vezQueSeParece,
} from '../use-cases/pagos';
import { enPlan, simular, tablaDe } from '../use-cases/planDeDeudas';
import {
  deDondeTomar,
  lineasDelMes,
  mover,
  presupuestoDelMes,
  segunLoGastado,
} from '../use-cases/presupuesto';
import {
  ahorro,
  CADA_MES,
  cuando,
  deuda,
  fijo,
  finanzas,
  movimiento,
  presupuesto,
} from './datosDePrueba';

describe('el presupuesto', () => {
  const lineas = [
    { categoria: 'vivienda', valor: 1_000_000 },
    { categoria: 'alimentacion', valor: 500_000 },
    { categoria: 'ahorro', valor: 200_000 },
  ];
  const suyas = finanzas({
    presupuestos: [presupuesto('2026-01', { ingreso: 2_000_000, lineas })],
    movimientos: [
      movimiento('gasto', 1_000_000, '2026-02-05', { categoria: 'vivienda' }),
      movimiento('gasto', 430_000, '2026-02-06', { categoria: 'alimentacion' }),
      movimiento('gasto', 60_000, '2026-02-07', { categoria: 'salud' }),
      movimiento('gasto', 480_000, '2026-01-07', { categoria: 'alimentacion' }),
      movimiento('aporte', 150_000, '2026-02-08', { ahorroId: 'x' }),
    ],
  });

  it('el último sigue valiendo, y dice cuánto queda por gastar', () => {
    const febrero = presupuestoDelMes(suyas, abrirLibro(suyas), '2026-02');
    expect(febrero).toMatchObject({
      esDeEsteMes: false,
      presupuestado: 1_500_000,
      gastado: 1_490_000,
      queda: 10_000,
      ahorro: { presupuestado: 200_000, apartado: 150_000 },
      sinAsignar: 300_000,
    });
    expect(febrero?.lineas.map(({ categoria, va, queda }) => [categoria, va, queda])).toEqual([
      // Justo lo que se pensó no es pasarse.
      ['vivienda', 'cerca', 0],
      ['alimentacion', 'cerca', 70_000],
      ['salud', 'pasado', -60_000],
    ]);
    expect(febrero?.lineas[1]?.elMesPasado).toBe(480_000);
  });

  it('antes del primero no hay ninguno', () => {
    expect(presupuestoDelMes(suyas, abrirLibro(suyas), '2025-12')).toBeNull();
  });

  it('mover de una a otra solo cambia ese mes', () => {
    const base = presupuesto('2026-01', { lineas });
    const movido = mover(base, '2026-02', { de: 'alimentacion', a: 'salud', cuanto: 60_000 });
    expect(movido.mes).toBe('2026-02');
    expect(movido.lineas).toEqual(lineas);
    expect(lineasDelMes(movido, '2026-02')).toEqual([
      { categoria: 'vivienda', valor: 1_000_000 },
      { categoria: 'alimentacion', valor: 440_000 },
      { categoria: 'ahorro', valor: 200_000 },
      { categoria: 'salud', valor: 60_000 },
    ]);
    expect(lineasDelMes(movido, '2026-03')).toEqual(lineas);
    // Y devolverlo lo deja como estaba.
    const devuelto = mover(movido, '2026-02', { de: 'salud', a: 'alimentacion', cuanto: 60_000 });
    expect(lineasDelMes(devuelto, '2026-02').slice(0, 3)).toEqual(lineas);
  });

  it('no se puede tomar más de lo que hay', () => {
    const movido = mover(presupuesto('2026-01', { lineas }), '2026-01', {
      de: 'ahorro',
      a: 'salud',
      cuanto: 999_999,
    });
    expect(lineasDelMes(movido, '2026-01').at(-1)).toEqual({ categoria: 'salud', valor: 200_000 });
  });

  it('dice de dónde se podría tomar', () => {
    const febrero = presupuestoDelMes(suyas, abrirLibro(suyas), '2026-02');
    if (febrero === null) throw new Error('sin presupuesto');
    expect(deDondeTomar(febrero, 'salud').map(({ categoria }) => categoria)).toEqual([
      'alimentacion',
    ]);
  });

  it('para empezar propone lo que se ha gastado, en cifras redondas', () => {
    expect(segunLoGastado(suyas, abrirLibro(suyas), '2026-02-10')).toEqual([
      { categoria: 'alimentacion', valor: 480_000 },
    ]);
  });
});

describe('lo que toca pagar', () => {
  const HOY = '2026-03-10';

  it('de cada vez se sabe cómo está', () => {
    const suyas = finanzas({
      fijos: [fijo('arriendo', { cuando: cuando('2026-01-05', { saltadas: ['2026-02-05'] }) })],
      movimientos: [
        movimiento('gasto', 990_000, '2026-01-06', {
          origen: { fijoId: 'arriendo', dia: '2026-01-05' },
        }),
      ],
    });
    const veces = vecesEntre(suyas, abrirLibro(suyas), {
      desde: '2026-01-01',
      hasta: '2026-04-30',
      hoy: HOY,
    });
    expect(veces.map(({ dia, estado, valor }) => [dia, estado, valor])).toEqual([
      ['2026-01-05', 'pagada', 990_000],
      ['2026-02-05', 'saltada', 1_000_000],
      ['2026-03-05', 'vencida', 1_000_000],
      ['2026-04-05', 'pendiente', 1_000_000],
    ]);
  });

  it('suma lo de los próximos treinta días, también lo que quedó atrás, y no lo que entra', () => {
    const suyas = finanzas({
      fijos: [
        fijo('arriendo', { cuando: cuando('2026-03-05') }),
        fijo('luz', { valor: null, cuando: cuando('2026-03-20') }),
        fijo('sueldo', { de: 'ingreso', cuando: cuando('2026-03-30') }),
        fijo('parado', { enPausa: true, cuando: cuando('2026-03-12') }),
      ],
      deudas: [deuda('coop', { cuota: 300_000, inicial: 250_000, cuando: cuando('2026-03-15') })],
      ahorros: [ahorro('viaje', { aporte: 50_000, cuando: cuando('2026-03-16') })],
    });
    const { vencidas, pendientes, suma, sinValor } = porPagar(suyas, abrirLibro(suyas), HOY);
    expect(vencidas.map(({ compromiso }) => compromiso.nombre)).toEqual(['arriendo']);
    expect(pendientes.map(({ compromiso, dia }) => [compromiso.nombre, dia])).toEqual([
      ['coop', '2026-03-15'],
      ['viaje', '2026-03-16'],
      ['luz', '2026-03-20'],
      ['arriendo', '2026-04-05'],
    ]);
    // La última cuota es lo que falta, no la cuota entera.
    expect(suma).toBe(1_000_000 + 250_000 + 50_000 + 1_000_000);
    expect(sinValor).toBe(1);
  });

  it('una deuda saldada y un ahorro cumplido no piden nada más', () => {
    const suyas = finanzas({
      deudas: [deuda('coop', { inicial: 0, cuota: 10, cuando: cuando('2026-03-15') })],
      ahorros: [
        ahorro('viaje', { inicial: 100, objetivo: 100, aporte: 5, cuando: cuando('2026-03-16') }),
      ],
    });
    expect(compromisosDe(suyas, abrirLibro(suyas))).toEqual([]);
  });

  it('las cuotas se acaban cuando se acaban', () => {
    const suyas = finanzas({
      deudas: [
        deuda('coop', { cuota: 10, cuotas: 12, pagadasAntes: 10, cuando: cuando('2026-03-15') }),
      ],
    });
    const veces = vecesEntre(suyas, abrirLibro(suyas), {
      desde: HOY,
      hasta: '2026-12-31',
      hoy: HOY,
    });
    expect(veces.map(({ dia }) => dia)).toEqual(['2026-03-15', '2026-04-15']);
  });

  it('pagar una vez deja un movimiento que lo dice', () => {
    const suyas = finanzas({
      deudas: [deuda('coop', { cuota: 100_000, cuando: cuando('2026-03-15') })],
    });
    const [vez] = porPagar(suyas, abrirLibro(suyas), HOY).pendientes;
    if (vez === undefined) throw new Error('sin cuota');
    const pago = movimientoDeUnaVez(
      vez,
      { valor: 100_000, dia: HOY, cuenta: 'banco', interes: 12_000 },
      [],
    );
    expect(pago).toMatchObject({
      tipo: 'pago',
      deudaId: 'coop',
      interes: 12_000,
      origen: { fijoId: 'coop', dia: '2026-03-15' },
    });
  });

  it('reconoce lo que se apunta suelto y estaba pendiente', () => {
    const suyas = finanzas({ fijos: [fijo('arriendo', { cuando: cuando('2026-03-12') })] });
    const { pendientes } = porPagar(suyas, abrirLibro(suyas), HOY);
    const parecido = movimiento('gasto', 1_000_000, HOY, { categoria: 'vivienda' });
    expect(vezQueSeParece(parecido, pendientes)?.dia).toBe('2026-03-12');
    expect(vezQueSeParece({ ...parecido, valor: 80_000 }, pendientes)).toBeNull();
    expect(vezQueSeParece({ ...parecido, categoria: 'salud' }, pendientes)).toBeNull();
  });
});

describe('los intereses', () => {
  it('la tasa anual es la efectiva', () => {
    expect(tasaDelMes(26.82, 'anual')).toBeCloseTo(0.02, 4);
    expect(tasaDelMes(2, 'mensual')).toBeCloseTo(0.02, 10);
    expect(tasaAnual({ tasa: 2, tasaEs: 'mensual' })).toBeCloseTo(26.82, 1);
    expect(tasaDelMes(null, 'anual')).toBe(0);
  });

  it('cada quince días, la de quince días', () => {
    const quincena = { ...CADA_MES, cada: 'dia' as const, intervalo: 15, dias: [] };
    const tasa = tasaPorVez({ tasa: 2, tasaEs: 'mensual', cuando: { repeticion: quincena } });
    expect(tasa).toBeGreaterThan(0.0095);
    expect(tasa).toBeLessThan(0.01);
    expect(alMes(100_000, { repeticion: quincena })).toBe(202_778);
  });

  it('nunca son más que la cuota', () => {
    const cara = { tasa: 10, tasaEs: 'mensual' as const, cuando: null };
    expect(interesDe(cara, 1_000_000, 200_000)).toBe(100_000);
    expect(interesDe(cara, 1_000_000, 50_000)).toBe(50_000);
  });

  it('lo que se aparta con intereses crece más que lo puesto', () => {
    const curva = creciendo({ inicial: 0, aporte: 100_000, tasa: 10 }, 12);
    expect(curva).toHaveLength(13);
    expect(curva.at(-1)?.puesto).toBe(1_200_000);
    expect(curva.at(-1)?.total).toBeGreaterThan(1_250_000);
    expect(creciendo({ inicial: 5, aporte: 1, tasa: 0 }, 2).at(-1)).toEqual({
      puesto: 7,
      total: 7,
    });
  });
});

describe('el plan de las deudas', () => {
  const chica = { id: 'chica', saldo: 300_000, tasa: 0.01, cuota: 50_000 };
  const cara = { id: 'cara', saldo: 2_000_000, tasa: 0.03, cuota: 100_000 };
  const larga = { id: 'larga', saldo: 5_000_000, tasa: 0.01, cuota: 200_000 };
  const todas = [larga, cara, chica];

  it('la bola de nieve acaba antes con la pequeña, y la avalancha paga menos', () => {
    const bola = simular(todas, 'bola', 100_000);
    const avalancha = simular(todas, 'avalancha', 100_000);
    const comoAhora = simular(todas, null);
    expect(bola.orden[0]?.id).toBe('chica');
    expect(avalancha.intereses).toBeLessThanOrEqual(bola.intereses);
    expect(bola.intereses).toBeLessThan(comoAhora.intereses);
    expect(bola.meses).toBeLessThan(comoAhora.meses ?? 0);
    expect(bola.curva.at(-1)).toBe(0);
    expect(bola.curva).toHaveLength((bola.meses ?? 0) + 1);
  });

  it('sin intereses, son las cuotas que quedan', () => {
    const { meses, intereses } = simular([{ ...chica, tasa: 0 }], null);
    expect({ meses, intereses }).toEqual({ meses: 6, intereses: 0 });
  });

  it('si la cuota no llega a los intereses, lo dice', () => {
    const { meses, sinFin } = simular([{ ...cara, cuota: 50_000 }, chica], null);
    expect(meses).toBeNull();
    expect(sinFin).toEqual(['cara']);
    // Con algo más, sí se acaba.
    expect(simular([{ ...cara, cuota: 50_000 }, chica], 'avalancha', 100_000).meses).not.toBeNull();
  });

  it('lo que ya está saldado no entra', () => {
    expect(simular([{ ...chica, saldo: 0 }], 'bola')).toMatchObject({ meses: 0, orden: [] });
    expect(simular([], 'bola').meses).toBe(0);
  });

  it('cuota a cuota, hasta cero', () => {
    const coop = deuda('coop', {
      tasa: 2,
      tasaEs: 'mensual',
      cuota: 200_000,
      cuando: cuando('2026-03-15'),
    });
    const tabla = tablaDe(coop, 1_000_000, '2026-03-10');
    expect(tabla[0]).toEqual({
      numero: 1,
      dia: '2026-03-15',
      cuota: 200_000,
      interes: 20_000,
      capital: 180_000,
      queda: 820_000,
    });
    expect(tabla.at(-1)?.queda).toBe(0);
    expect(tabla.reduce((suma, { capital }) => suma + capital, 0)).toBe(1_000_000);
    expect(tablaDe({ ...coop, cuota: 20_000 }, 1_000_000, '2026-03-10')).toEqual([]);
    expect(enPlan(coop, 1_000_000)).toEqual({
      id: 'coop',
      saldo: 1_000_000,
      tasa: 0.02,
      cuota: 200_000,
    });
  });
});

describe('un ahorro', () => {
  const viaje = ahorro('viaje', {
    objetivo: 1_200_000,
    fecha: '2026-12-31',
    aporte: 100_000,
    cuando: cuando('2026-01-31'),
  });

  it('dice cuánto falta, cuánto haría falta cada vez y cuándo se llega', () => {
    expect(comoVaElAhorro(viaje, 300_000, '2026-04-01')).toMatchObject({
      falta: 900_000,
      parte: 0.25,
      cumplido: false,
      haceFalta: 100_000,
      llega: '2026-12-31',
      pasoLaFecha: false,
    });
  });

  it('cumplido, o con la fecha pasada', () => {
    expect(comoVaElAhorro(viaje, 1_300_000, '2026-04-01')).toMatchObject({
      cumplido: true,
      falta: 0,
      parte: 1,
      haceFalta: null,
      llega: null,
    });
    expect(comoVaElAhorro(viaje, 0, '2027-01-02')).toMatchObject({
      pasoLaFecha: true,
      haceFalta: null,
    });
  });

  it('sin objetivo, solo cuánto hay', () => {
    expect(comoVaElAhorro({ ...viaje, objetivo: null }, 5, '2026-04-01')).toMatchObject({
      apartado: 5,
      parte: null,
      falta: null,
    });
  });
});
