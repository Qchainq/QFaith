// Qué avisos salen de lo apuntado. Hora de Bogotá, que no cambia; lo del cambio de hora se
// mira contando los días en el calendario.
import type { Repeticion } from '@shared/services/contenido/agenda';
import { avisosParaProgramar, decidirAvisos } from '@shared/services/notificaciones/planDeAvisos';
import { aHora, DIAS_POR_DELANTE } from '@shared/services/notificaciones/programacion';
import {
  PREFERENCIAS_POR_DEFECTO,
  type Preferencias,
  type RecordatorioPedido,
} from '@shared/services/notificaciones/servicioNotificaciones';

import {
  MAXIMO_PROGRAMADOS,
  proximoAvisoDe,
  recordatoriosDeAgenda,
  type ApunteConAviso,
} from '../use-cases/recordatoriosDeAgenda';

/** Martes 29 de diciembre de 2026, a las diez de la mañana. */
const AHORA = new Date('2026-12-29T15:00:00.000Z');
const HOY = '2026-12-29';
const UN_DIA = 1440;

const cita = (cambio: Partial<ApunteConAviso> = {}): ApunteConAviso => ({
  id: 'cita-1',
  clase: 'cita',
  fecha: HOY,
  hora: '17:00',
  aviso: 30,
  repeticion: null,
  saltadas: [],
  hechas: [],
  completadaEn: null,
  ...cambio,
});
const cada = (cambio: Partial<Repeticion>): Repeticion => ({
  cada: 'semana',
  intervalo: 1,
  dias: [],
  orden: null,
  hasta: null,
  ...cambio,
});
const cuando = ({ recordatorio: { repeticion, minutoDelDia } }: RecordatorioPedido): string =>
  `${repeticion.tipo === 'unica' ? repeticion.fecha : repeticion.tipo} ${aHora(minutoDelDia)}`;
const PREFERENCIAS: Preferencias = { ...PREFERENCIAS_POR_DEFECTO, activas: true };
const programar = (pedidos: readonly RecordatorioPedido[], preferencias = PREFERENCIAS) =>
  avisosParaProgramar(decidirAvisos(pedidos, preferencias, AHORA), preferencias, AHORA);
const suenan = (...apuntes: readonly ApunteConAviso[]): readonly string[] =>
  recordatoriosDeAgenda({ apuntes }, AHORA).map(cuando);

describe('cuándo suena', () => {
  it.each<[string, Partial<ApunteConAviso>, string]>([
    ['media hora antes', {}, '2026-12-29 16:30'],
    ['al empezar', { aviso: 0 }, '2026-12-29 17:00'],
    [
      'la noche de antes, si empieza pasada la medianoche',
      { fecha: '2026-12-31', hora: '00:10' },
      '2026-12-30 23:40',
    ],
    ['un día antes, a la misma hora', { fecha: '2027-01-02', aviso: UN_DIA }, '2027-01-01 17:00'],
    ['un día y una hora antes', { fecha: '2027-01-02', aviso: UN_DIA + 60 }, '2027-01-01 16:00'],
    [
      'sin hora, desde las nueve',
      { fecha: '2026-12-30', hora: null, aviso: 0 },
      '2026-12-30 09:00',
    ],
    [
      'cuatro semanas antes de lo que cae después',
      { fecha: '2027-03-20', aviso: 28 * UN_DIA },
      '2027-02-20 17:00',
    ],
  ])('%s', (_caso, cambio, esperado) => {
    expect(suenan(cita(cambio))).toEqual([esperado]);
  });

  it.each<[string, Partial<ApunteConAviso>]>([
    ['sin aviso', { aviso: null }],
    ['sin día', { clase: 'tarea', fecha: null, hora: null }],
    ['si su momento ya ha pasado', { hora: '10:20' }],
    ['de una tarea hecha', { clase: 'tarea', completadaEn: '2026-12-29T14:00:00.000Z' }],
    ['de lo que queda muy lejos: ya se pedirá', { fecha: '2027-06-01' }],
  ])('no suena %s', (_caso, cambio) => {
    expect(suenan(cita(cambio))).toEqual([]);
  });

  it('de una cita no se dice que esté hecha', () => {
    expect(suenan(cita({ completadaEn: '2026-12-29T14:00:00.000Z' }))).toHaveLength(1);
  });
});

describe('lo que se repite', () => {
  it('avisa cada vez, menos las saltadas y las hechas, y hasta donde se dijo', () => {
    const tarea = cita({
      clase: 'tarea',
      repeticion: cada({ dias: [2], hasta: '2027-01-26' }),
      saltadas: ['2027-01-05'],
      hechas: ['2027-01-12'],
    });

    expect(suenan(tarea)).toEqual(['2026-12-29 16:30', '2027-01-19 16:30', '2027-01-26 16:30']);
  });

  it('se piden las más próximas de todas, y caben en un iPhone', () => {
    const diaria = cita({ id: 'diaria', repeticion: cada({ cada: 'dia' }) });
    const otra = cita({ id: 'otra', hora: '12:00', repeticion: cada({ cada: 'dia' }) });

    const pedidos = recordatoriosDeAgenda({ apuntes: [diaria, otra] }, AHORA);

    expect(pedidos).toHaveLength(MAXIMO_PROGRAMADOS);
    expect(pedidos.slice(0, 3).map(({ entidadId }) => entidadId)).toEqual([
      'otra',
      'diaria',
      'otra',
    ]);
    expect(pedidos.map(cuando)).toEqual([...pedidos.map(cuando)].sort());
  });

  it('una sola llega hasta donde se programa', () => {
    const semanal = suenan(cita({ repeticion: cada({}) }));
    expect(semanal).toHaveLength(Math.floor(DIAS_POR_DELANTE / 7) + 1);
  });

  it('cada vez es un aviso distinto para el teléfono', () => {
    const pedidos = recordatoriosDeAgenda({ apuntes: [cita({ repeticion: cada({}) })] }, AHORA);
    const ids = programar(pedidos).map(({ id }) => id);

    expect(new Set(ids).size).toBe(pedidos.length);
  });
});

describe('lo que no son apuntes', () => {
  const persona = { id: 'rosa', cumple: '01-14', avisoDeCumple: true } as const;
  const predicacion = { id: 'sembrador', fecha: '2027-01-10', hora: '11:00', aviso: 1440 } as const;

  it('de un cumpleaños se avisa el día antes, a las nueve, y se abre en Personas', () => {
    const pedidos = recordatoriosDeAgenda({ apuntes: [], personas: [persona] }, AHORA);
    expect(pedidos.map(cuando)).toEqual(['2027-01-13 09:00']);
    expect(pedidos[0]).toMatchObject({ entidadId: 'rosa', ruta: 'Personas', dia: '2027-01-14' });
  });

  it('sin haberlo pedido, o sin saber cuándo es, no', () => {
    expect(
      recordatoriosDeAgenda(
        {
          apuntes: [],
          personas: [
            { ...persona, avisoDeCumple: false },
            { ...persona, cumple: null },
          ],
        },
        AHORA,
      ),
    ).toEqual([]);
  });

  it('el del 29 de febrero, donde no lo hay, es el 28', () => {
    const enFebrero = new Date('2027-02-01T15:00:00.000Z');
    const personas = [{ ...persona, cumple: '02-29' }];
    expect(recordatoriosDeAgenda({ apuntes: [], personas }, enFebrero).map(cuando)).toEqual([
      '2027-02-27 09:00',
    ]);
  });

  it('una predicación avisa cuando se ha pedido, y se abre en Predicaciones', () => {
    const pedidos = recordatoriosDeAgenda({ apuntes: [], predicaciones: [predicacion] }, AHORA);
    expect(pedidos.map(cuando)).toEqual(['2027-01-09 11:00']);
    expect(pedidos[0]?.ruta).toBe('Predicaciones');
    const sinDia = { ...predicacion, fecha: null };
    expect(recordatoriosDeAgenda({ apuntes: [], predicaciones: [sinDia] }, AHORA)).toEqual([]);
  });

  it('caben entre todos en un iPhone, y van los más próximos', () => {
    const diaria = cita({ repeticion: cada({ cada: 'dia' }) });
    const pedidos = recordatoriosDeAgenda({ apuntes: [diaria], personas: [persona] }, AHORA);
    expect(pedidos).toHaveLength(MAXIMO_PROGRAMADOS);
    expect(pedidos.some(({ entidadId }) => entidadId === 'rosa')).toBe(true);
  });
});

describe('la política', () => {
  const con = (cambio: Partial<ApunteConAviso>, detalle: 'generico' | 'area' = 'area') =>
    programar(recordatoriosDeAgenda({ apuntes: [cita(cambio)] }, AHORA), {
      ...PREFERENCIAS,
      detalle,
    });

  it('el máximo diario es de lo espiritual: la cuarta cita del día también avisa', () => {
    const citas = ['12:00', '13:00', '15:00', '17:00', '19:00'].map((hora, id) =>
      cita({ id: `cita-${id}`, hora }),
    );
    expect(programar(recordatoriosDeAgenda({ apuntes: citas }, AHORA))).toHaveLength(5);
  });

  it('respeta el horario de silencio', () => {
    const deNoche = recordatoriosDeAgenda({ apuntes: [cita({ hora: '23:00' })] }, AHORA);
    expect(decidirAvisos(deNoche, PREFERENCIAS, AHORA)[0]?.motivo).toBe(
      'notificaciones.errores.enSilencio',
    );
    expect(programar(deNoche)).toEqual([]);
  });

  it('dice que es de la agenda solo si se ha pedido, y nunca de qué', () => {
    expect(con({}, 'generico')[0]?.claveCuerpo).toMatch(/generico/);
    const [aviso] = con({});
    expect(aviso?.claveCuerpo).toBe('notificaciones.visible.agenda.cuerpo');
    expect(Object.keys(aviso ?? {}).sort()).toEqual([
      'cadencia',
      'categoria',
      'claveCuerpo',
      'claveTitulo',
      'dia',
      'entidadId',
      'id',
      'minutoDelDia',
      'ruta',
    ]);
  });
});

describe('lo que se dice antes de guardar', () => {
  const proximo = (cambio: Partial<ApunteConAviso>): string | undefined => {
    const pedido = proximoAvisoDe(cita(cambio), AHORA);
    return pedido === undefined ? undefined : cuando(pedido);
  };

  it.each<[string, Partial<ApunteConAviso>, string | undefined]>([
    ['el próximo', {}, '2026-12-29 16:30'],
    [
      'el de la semana que viene, si el de hoy ya ha pasado',
      { hora: '10:20', repeticion: cada({}) },
      '2027-01-05 09:50',
    ],
    ['aunque falte mucho', { fecha: '2028-06-01' }, '2028-06-01 16:30'],
    [
      'cuatro semanas antes de lo de cada día',
      { aviso: 28 * UN_DIA, repeticion: cada({ cada: 'dia' }) },
      '2026-12-29 17:00',
    ],
    ['el que ya ha pasado, si la cita todavía no', { hora: '10:20' }, '2026-12-29 09:50'],
    [
      'el de hoy sin hora, aunque sean más de las nueve',
      { hora: null, aviso: 0 },
      '2026-12-29 09:00',
    ],
    ['nada de lo que ya ocurrió', { hora: '09:00' }, undefined],
    ['nada de otro día', { fecha: '2026-12-01' }, undefined],
    ['nada sin aviso', { aviso: null }, undefined],
  ])('%s', (_caso, cambio, esperado) => {
    expect(proximo(cambio)).toBe(esperado);
  });
});
