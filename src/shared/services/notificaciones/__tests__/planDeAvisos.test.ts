// Qué días suena cada cosa y qué se le pide al teléfono para que suene.
//
// Se cuenta sobre un calendario de verdad y no sobre «los lunes», que es donde estaba el
// fallo: con tres avisos un lunes, uno de cada día se callaba los siete.
import { diaDeLaSemanaDe, moverDia } from '@shared/i18n/calendario';

import { avisosParaProgramar, decidirAvisos, MAXIMO_EN_EL_TELEFONO } from '../planDeAvisos';
import { LIMITES_MAXIMOS } from '../politica';
import { DIAS_POR_DELANTE, type Repeticion } from '../programacion';
import {
  PREFERENCIAS_POR_DEFECTO,
  type Preferencias,
  type RecordatorioPedido,
} from '../servicioNotificaciones';

// Martes, y en Bogotá son las siete de la mañana.
const AHORA = new Date('2026-09-01T12:00:00.000Z');
const HOY = '2026-09-01';
const LUNES = '2026-09-07';
const ENCENDIDAS: Preferencias = { ...PREFERENCIAS_POR_DEFECTO, activas: true };
const alDia = (espiritualesAlDia: number): Preferencias => ({
  ...ENCENDIDAS,
  limites: { ...LIMITES_MAXIMOS, espiritualesAlDia },
});

const CADA_DIA: Repeticion = { tipo: 'diaria' };
const elDia = (fecha: string): Repeticion => ({ tipo: 'unica', fecha });
const cada = (...dias: number[]): Repeticion => ({ tipo: 'semanal', dias });

const pedir = (
  entidadId: string,
  minutoDelDia = 600,
  repeticion: Repeticion = CADA_DIA,
  resto: Partial<RecordatorioPedido> = {},
): RecordatorioPedido => ({
  entidadId,
  categoria: 'habito',
  ruta: 'Habitos',
  recordatorio: { minutoDelDia, repeticion },
  ...resto,
});

const decidir = (pedidos: readonly RecordatorioPedido[], preferencias = ENCENDIDAS) =>
  decidirAvisos(pedidos, preferencias, AHORA);
const motivos = (pedidos: readonly RecordatorioPedido[], preferencias = ENCENDIDAS) =>
  decidir(pedidos, preferencias).map(({ motivo }) => motivo?.split('.').pop() ?? 'suena');
const programar = (pedidos: readonly RecordatorioPedido[], preferencias = ENCENDIDAS) =>
  avisosParaProgramar(decidir(pedidos, preferencias), preferencias, AHORA);

/** Cuándo suena de verdad lo que se le ha pedido al teléfono, en los días que se miran. */
function loQueSuena(
  avisos: ReturnType<typeof programar>,
  dias = DIAS_POR_DELANTE,
): ReadonlyMap<string, readonly number[]> {
  const fechas = Array.from({ length: dias }, (_, i) => moverDia(HOY, i));
  return new Map(
    fechas.map((fecha) => [
      fecha,
      avisos
        .filter(({ cadencia }) => {
          switch (cadencia.tipo) {
            case 'diaria':
              return true;
            case 'semanal':
              return cadencia.dia === diaDeLaSemanaDe(fecha);
            case 'mensual':
              return cadencia.dia === Number(fecha.slice(8));
            case 'unica':
              return cadencia.fecha === fecha;
          }
        })
        .map(({ minutoDelDia }) => minutoDelDia)
        .sort((uno, otro) => uno - otro),
    ]),
  );
}

describe('la política manda', () => {
  it('en horario de silencio no suena, y se dice por qué', () => {
    expect(motivos([pedir('a', 23 * 60), pedir('b')])).toEqual(['enSilencio', 'suena']);
  });

  it('como mucho tres al día, y los que ya estaban van primero', () => {
    expect(motivos([pedir('a', 540), pedir('b', 600), pedir('c', 660), pedir('d', 720)])).toEqual([
      'suena',
      'suena',
      'suena',
      'limiteAlcanzado',
    ]);
  });

  it('uno que no va a sonar no gasta el sitio de otro', () => {
    expect(motivos([pedir('noche', 23 * 60), pedir('b')], alDia(1))).toEqual([
      'enSilencio',
      'suena',
    ]);
  });

  it('uno de un tipo apagado tampoco, y los de otros suenan', () => {
    const sinHabitos = { ...alDia(1), apagadas: new Set(['habito'] as const) };
    const oracion = pedir('b', 660, CADA_DIA, { categoria: 'oracion', ruta: 'Oracion' });

    expect(motivos([pedir('a'), oracion], sinHabitos)).toEqual(['tipoApagado', 'suena']);
  });

  it.each([1440, -30, 600.5, Number.NaN])('un minuto imposible (%s) no suena', (minuto) => {
    expect(motivos([pedir('a', minuto)])).toEqual(['horaInvalida']);
  });
});

describe('el máximo se cuenta por días de verdad', () => {
  it('uno de cada día suena los días que tienen sitio, y se sabe cuáles no', () => {
    const tresLosLunes = [540, 600, 660].map((minuto) => pedir(`${minuto}`, minuto, cada(1)));
    const [, , , diario] = decidir([...tresLosLunes, pedir('diario', 720)]);

    expect(diario?.motivo).toBeUndefined();
    expect(diario?.sinSitio.slice(0, 2)).toEqual([LUNES, moverDia(LUNES, 7)]);
    expect(diario?.sinSitio.every((dia) => diaDeLaSemanaDe(dia) === 1)).toBe(true);
    expect((diario?.dias.length ?? 0) + (diario?.sinSitio.length ?? 0)).toBe(DIAS_POR_DELANTE);
  });

  it('el que no tiene sitio ningún día lo dice, con los días', () => {
    const [, segundo] = decidir([pedir('a', 540), pedir('b', 600, cada(1))], alDia(1));
    expect(segundo?.motivo).toBe('notificaciones.errores.limiteAlcanzado');
    expect(segundo?.dias).toEqual([]);
    expect(segundo?.sinSitio[0]).toBe(LUNES);
  });

  it('los de días distintos no se estorban', () => {
    expect(
      motivos([pedir('lunes', 540, cada(1)), pedir('martes', 600, cada(2))], alDia(1)),
    ).toEqual(['suena', 'suena']);
  });

  it('el de cada mes cuenta en su fecha, y no en toda la semana', () => {
    // El 15 de septiembre es martes, y el 15 de octubre, jueves.
    const [, mensual, martes] = decidir(
      [
        pedir('lunes', 540, cada(1)),
        pedir('mensual', 600, { tipo: 'mensual', dia: 15 }),
        pedir('martes', 660, cada(2)),
      ],
      alDia(1),
    );
    expect(mensual?.dias).toEqual(['2026-09-15', '2026-10-15']);
    expect(martes?.sinSitio).toEqual(['2026-09-15']);
  });

  it('los de un solo día cuentan en su día', () => {
    const enElMismo = [540, 600, 660, 720].map((minuto) =>
      pedir(`${minuto}`, minuto, elDia(LUNES)),
    );
    expect(motivos(enElMismo)).toEqual(['suena', 'suena', 'suena', 'limiteAlcanzado']);

    const enOtros = ['2026-09-07', '2026-09-14', '2026-09-21', '2026-09-28'].map((dia, i) =>
      pedir(dia, 540 + i, elDia(dia)),
    );
    expect(motivos(enOtros)).toEqual(['suena', 'suena', 'suena', 'suena']);
  });

  it('uno muy lejano también mira lo que se repite ese día', () => {
    // El 6 de septiembre de 2027 es lunes.
    const lejos = pedir('lejos', 720, elDia('2027-09-06'));
    expect(motivos([pedir('lunes', 540, cada(1)), lejos], alDia(1))).toEqual([
      'suena',
      'limiteAlcanzado',
    ]);
    expect(motivos([pedir('martes', 540, cada(2)), lejos], alDia(1))).toEqual(['suena', 'suena']);
  });

  it('el que ya pasó no se programa: solo cuenta si ha sonado hoy', () => {
    const pasado = (dia: string, minuto: number) => pedir('a', minuto, elDia(dia));
    expect(motivos([pasado('2026-08-31', 600)])).toEqual(['yaPaso']);
    expect(motivos([pasado(HOY, 7 * 60)])).toEqual(['yaPaso']);
    expect(motivos([pasado(HOY, 7 * 60 + 1)])).toEqual(['suena']);

    const [, ayer] = decidir([pasado('2026-08-31', 420), pedir('b', 600)], alDia(1));
    expect(ayer?.sinSitio).toEqual([]);
    const [, hoy] = decidir([pasado(HOY, 420), pedir('b', 600)], alDia(1));
    expect(hoy?.sinSitio).toEqual([HOY]);
  });

  it('si la hora de hoy ya ha pasado, hoy no cuenta entre los que faltan', () => {
    const tresLosMartes = [540, 600, 660].map((minuto) => pedir(`${minuto}`, minuto, cada(2)));
    const [, , , diario] = decidir([...tresLosMartes, pedir('diario', 420)]);
    expect(diario?.sinSitio[0]).toBe('2026-09-08');
  });

  it('la agenda no gasta sitio ni se queda sin él', () => {
    const cita = pedir('cita', 600, elDia(LUNES), { categoria: 'agenda', ruta: 'Agenda' });
    expect(motivos([cita, pedir('a', 660), cita], alDia(1))).toEqual(['suena', 'suena', 'suena']);
  });
});

describe('lo que se le pide al teléfono', () => {
  it('lo que se repite sin estorbo se repite solo', () => {
    expect(programar([pedir('a')]).map(({ cadencia }) => cadencia)).toEqual([CADA_DIA]);
    expect(programar([pedir('a', 600, cada(1, 4))]).map(({ cadencia }) => cadencia)).toEqual([
      { tipo: 'semanal', dia: 1 },
      { tipo: 'semanal', dia: 4 },
    ]);
    const mensual: Repeticion = { tipo: 'mensual', dia: 28 };
    expect(programar([pedir('a', 600, mensual)]).map(({ cadencia }) => cadencia)).toEqual([
      mensual,
    ]);
  });

  it('con un día de la semana lleno, los otros seis se siguen repitiendo solos', () => {
    const llenos = [540, 600, 660].map((minuto) => pedir(`${minuto}`, minuto, cada(1)));
    const suyos = programar([...llenos, pedir('diario', 720)]).filter(
      ({ entidadId }) => entidadId === 'diario',
    );
    expect(suyos.map(({ cadencia }) => cadencia)).toEqual(
      [2, 3, 4, 5, 6, 7].map((dia) => ({ tipo: 'semanal', dia })),
    );
  });

  it('suena exactamente lo decidido, ni un aviso más ni uno menos', () => {
    const pedidos = [
      pedir('mensual', 540, { tipo: 'mensual', dia: 15 }),
      pedir('lunesYJueves', 600, cada(1, 4)),
      pedir('unDia', 615, elDia('2026-09-17')),
      pedir('diario', 660),
      pedir('otro', 720, cada(2, 4, 6)),
    ];
    const decisiones = decidir(pedidos, alDia(2));
    const esperado = [...loQueSuena([]).keys()].map((fecha) =>
      decisiones
        .filter(({ dias }) => dias.includes(fecha))
        .map(({ pedido }) => pedido.recordatorio.minutoDelDia)
        .sort((uno, otro) => uno - otro),
    );
    const suena = [...loQueSuena(programar(pedidos, alDia(2))).values()];

    expect(suena).toEqual(esperado);
    expect(Math.max(...suena.map((minutos) => minutos.length))).toBe(2);
  });

  it('caben en un iPhone: se quedan los que se repiten y los sueltos más próximos', () => {
    const citas = Array.from({ length: 80 }, (_, i) =>
      pedir(`cita-${i}`, 600 + i, elDia(moverDia(HOY, i + 1)), { categoria: 'agenda' }),
    ).reverse();
    const avisos = programar([...citas, pedir('habito', 480)]);

    expect(avisos).toHaveLength(MAXIMO_EN_EL_TELEFONO);
    expect(MAXIMO_EN_EL_TELEFONO).toBeLessThan(64);
    expect(avisos[0]?.entidadId).toBe('habito');
    expect(avisos.at(-1)?.entidadId).toBe(`cita-${MAXIMO_EN_EL_TELEFONO - 2}`);
  });

  it('cada uno tiene su nombre, y pedirlo dos veces da los mismos', () => {
    const pedidos = [
      pedir('a', 600, cada(1, 4)),
      pedir('b', 600, elDia(LUNES)),
      pedir('c', 660, { tipo: 'mensual', dia: 15 }),
    ];
    const ids = programar(pedidos).map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(programar(pedidos).map(({ id }) => id)).toEqual(ids);
  });
});

it('al teléfono solo le llega de qué avisa y cuándo, no de cuándo es lo que se recuerda', () => {
  const creadoEn = '2025-03-01T08:00:00.000Z';
  const [suelto] = programar([pedir('a', 1200, CADA_DIA, { creadoEn })]);
  const [juntos] = programar(
    ['a', 'b'].map((cual) => pedir(cual, 1200, CADA_DIA, { creadoEn, hastaEl: moverDia(HOY, 9) })),
  );
  expect(JSON.stringify([suelto, juntos])).not.toMatch(/creadoEn|2025|hastaEl/);
});

describe('lo que ya está hecho hoy', () => {
  it('no vuelve a avisar hoy, y mañana sí', () => {
    const suena = loQueSuena(programar([pedir('a', 1200, CADA_DIA, { hechoEl: HOY })]));
    expect(suena.get(HOY)).toEqual([]);
    expect([...suena.values()].slice(1).every((minutos) => minutos.length === 1)).toBe(true);
  });

  it('aunque no se abra la aplicación en meses, no se queda mudo', () => {
    // Los otros seis días se repiten para siempre; los martes, mientras duran los sueltos.
    const suena = [
      ...loQueSuena(programar([pedir('a', 1200, CADA_DIA, { hechoEl: HOY })]), 365).entries(),
    ];
    const callados = suena.filter(([dia, minutos]) => dia !== HOY && minutos.length === 0);
    expect(callados.every(([dia]) => diaDeLaSemanaDe(dia) === 2)).toBe(true);
    expect(callados[0]?.[0]).toBe('2026-11-03');
  });

  it('si ya había sonado antes de hacerlo, todo sigue igual', () => {
    const cadencias = programar([pedir('a', 420, CADA_DIA, { hechoEl: HOY })]).map(
      ({ cadencia }) => cadencia,
    );
    expect(cadencias).toEqual([CADA_DIA]);
  });

  it('y deja su sitio de hoy a otro', () => {
    const hecho = pedir('a', 1200, CADA_DIA, { hechoEl: HOY });
    const [, otro] = decidir([hecho, pedir('b', 1230)], alDia(1));
    expect(otro?.dias).toEqual([HOY]);
  });
});

describe('lo de la misma hora es un solo aviso', () => {
  const oracion = pedir('oracion', 600, CADA_DIA, { categoria: 'oracion', ruta: 'Oracion' });
  const cita = pedir('cita', 600, elDia(LUNES), {
    categoria: 'agenda',
    ruta: 'Agenda',
    dia: LUNES,
  });

  it('dice que son varias, sin contar cuáles', () => {
    const [aviso, ...mas] = programar([pedir('a'), oracion]);
    expect(mas).toEqual([]);
    expect(aviso).toMatchObject({
      categoria: 'resumen',
      claveTitulo: 'notificaciones.visible.generico.manana',
      claveCuerpo: 'notificaciones.visible.generico.varios',
      cadencia: CADA_DIA,
    });
    expect(aviso?.junto?.map(({ entidadId }) => entidadId)).toEqual(['a', 'oracion']);
  });

  it('con el área a la vista dice la suya si es la misma, y si no, que son varias cosas', () => {
    const area = { ...ENCENDIDAS, detalle: 'area' } as const;
    expect(programar([pedir('a'), pedir('b')], area)[0]?.claveTitulo).toBe(
      'notificaciones.visible.habito.titulo',
    );
    expect(programar([pedir('a'), oracion], area)[0]?.claveTitulo).toBe(
      'notificaciones.visible.resumen.titulo',
    );
  });

  it('cuenta como uno para el máximo del día', () => {
    const cuatro = ['a', 'b', 'c', 'd'].map((id) => pedir(id));
    expect(motivos(cuatro, alDia(1))).toEqual(['suena', 'suena', 'suena', 'suena']);
    expect(motivos([...cuatro, pedir('e', 660)], alDia(1)).at(-1)).toBe('limiteAlcanzado');
  });

  it('el lunes que coincide con una cita suena una vez, y como las de la agenda', () => {
    const avisos = programar([pedir('a'), cita]);
    expect([...loQueSuena(avisos).values()].every((minutos) => minutos.length === 1)).toBe(true);
    const elLunes = avisos.find(({ junto }) => junto !== undefined);
    expect(elLunes).toMatchObject({ categoria: 'agenda', cadencia: elDia(LUNES) });
    expect(elLunes?.junto).toEqual([
      { ruta: 'Habitos', entidadId: 'a', categoria: 'habito' },
      { ruta: 'Agenda', entidadId: 'cita', categoria: 'agenda', dia: LUNES },
    ]);
  });
});

it('un pago a la vez que un hábito suena como los pagos, y con una cita, como las citas', () => {
  const comunes = [pedir('a'), pedir('p', 600, elDia(LUNES), { categoria: 'finanzas' })];
  const elLunes = (pedidos: Parameters<typeof programar>[0]) =>
    programar(pedidos).find(({ junto }) => junto !== undefined);
  expect(elLunes(comunes)?.categoria).toBe('finanzas');
  const cita = pedir('cita', 600, elDia(LUNES), { categoria: 'agenda', ruta: 'Agenda' });
  expect(elLunes([...comunes, cita])?.categoria).toBe('agenda');
});

describe('lo que tiene último día', () => {
  const HASTA = moverDia(HOY, 39);
  const CUARENTA = pedir('a', 600, CADA_DIA, { hastaEl: HASTA });

  it('suena hasta ese día y ninguno más, aunque no se abra la aplicación', () => {
    const suena = [...loQueSuena(programar([CUARENTA]))].filter(([, horas]) => horas.length > 0);

    expect(suena).toHaveLength(40);
    expect(suena.at(-1)?.[0]).toBe(HASTA);
    // Nada que se repita solo: eso no sabe parar.
    expect(programar([CUARENTA]).every(({ cadencia }) => cadencia.tipo === 'unica')).toBe(true);
  });

  it('si aún queda lejos se repite como los demás', () => {
    const lejano = pedir('a', 600, CADA_DIA, { hastaEl: moverDia(HOY, 200) });

    expect(programar([lejano]).map(({ cadencia }) => cadencia)).toEqual([{ tipo: 'diaria' }]);
  });

  it('el que ya acabó no suena ni ocupa sitio', () => {
    const acabado = pedir('a', 600, CADA_DIA, { hastaEl: moverDia(HOY, -1) });

    expect(programar([acabado])).toEqual([]);
    expect(motivos([acabado, pedir('b', 660)], alDia(1))).toEqual(['suena', 'suena']);
  });

  it('al acabar deja su sitio a los demás', () => {
    const [, otro] = decidir([CUARENTA, pedir('b', 660)], alDia(1));

    expect(otro?.dias[0]).toBe(moverDia(HASTA, 1));
    // Y a lo que es de un día más lejano que los que se miran.
    const [, , lejos] = decidir(
      [CUARENTA, pedir('b', 660), pedir('c', 700, elDia(moverDia(HOY, 100)))],
      alDia(2),
    );
    expect(lejos?.dias).toHaveLength(1);
  });
});

describe('lo que todavía no ha empezado, y lo que descansa', () => {
  const deAqui = (cuantos: number): string => moverDia(HOY, cuantos);
  const susDias = (pedidos: readonly RecordatorioPedido[]): readonly string[] =>
    [...loQueSuena(programar(pedidos))].filter(([, horas]) => horas.length > 0).map(([d]) => d);

  it('no suena hasta su primer día, y desde ahí se repite solo cuanto antes', () => {
    const pedido = pedir('a', 600, CADA_DIA, { desdeEl: deAqui(3) });

    expect(susDias([pedido])[0]).toBe(deAqui(3));
    expect(susDias([pedido])).toHaveLength(DIAS_POR_DELANTE - 3);
    // Los cuatro días de la semana que no se pierden ninguna vez ya se repiten.
    const cadencias = programar([pedido]).map(({ cadencia }) => cadencia.tipo);
    expect(cadencias.filter((tipo) => tipo === 'semanal')).toHaveLength(4);
  });

  it('si empieza más allá de lo que se mira, se deja puesto su primer día', () => {
    const lejos = deAqui(90);
    const pedido = pedir('a', 600, cada(6, 7), { desdeEl: lejos });
    const [suyo, ...mas] = programar([pedido]);

    expect(mas).toEqual([]);
    expect(suyo?.cadencia).toEqual({ tipo: 'unica', fecha: '2026-12-05' });
    expect(diaDeLaSemanaDe('2026-12-05')).toBe(6);
    expect('2026-12-05' >= lejos).toBe(true);
  });

  it('en un descanso calla, con los dos días incluidos, y después sigue', () => {
    const descansos = [{ desde: deAqui(5), hasta: deAqui(8) }];
    const suena = susDias([pedir('a', 600, CADA_DIA, { descansos })]);

    expect(suena).toHaveLength(DIAS_POR_DELANTE - 4);
    expect(suena).toEqual(expect.arrayContaining([deAqui(4), deAqui(9)]));
    expect(suena).not.toEqual(expect.arrayContaining([deAqui(5)]));
    expect(suena).not.toEqual(expect.arrayContaining([deAqui(8)]));
  });

  it('mientras no suena deja su sitio a los demás', () => {
    const [, otro] = decidir(
      [pedir('a', 600, CADA_DIA, { desdeEl: deAqui(3) }), pedir('b', 660)],
      alDia(1),
    );
    expect(otro?.dias).toEqual([HOY, deAqui(1), deAqui(2)]);
  });
});
