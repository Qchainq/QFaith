// La traducción de hábitos a recordatorios.
//
// Lo que más importa aquí no es lo que se programa sino **lo que no viaja**:
// un hábito puede llamarse «dejar de beber» o «llamar a mi madre», y eso no
// aparece en la pantalla bloqueada de nadie por muy útil que resultara.
import type { Habito } from '@modules/habitos/models/habito';

import {
  habitoDeLeer,
  recordatoriosDeHabitos,
  repeticionDeHabito,
} from '../use-cases/recordatoriosDeHabitos';

/** Un título del tipo que la gente pone de verdad, y que no puede salir. */
const TITULO = 'Dejar de beber';

const BASE: Habito = {
  id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
  titulo: TITULO,
  descripcion: 'Llamar a mi padrino cuando lo necesite',
  categoria: null,
  frecuencia: 'daily',
  configuracion: { dias: [] },
  fechaInicio: '2026-01-01',
  fechaFin: null,
  recordatorioActivo: true,
  horaRecordatorio: '07:30',
  activo: true,
  creadoEn: '2026-01-01T00:00:00.000Z',
  actualizadoEn: '2026-01-01T00:00:00.000Z',
};

const con = (cambios: Partial<Habito>): Habito => ({ ...BASE, ...cambios });

describe('qué se convierte en recordatorio', () => {
  it('un hábito activo con hora', () => {
    const [pedido] = recordatoriosDeHabitos([BASE]);

    expect(pedido?.entidadId).toBe(BASE.id);
    expect(pedido?.categoria).toBe('habito');
    expect(pedido?.recordatorio).toEqual({
      minutoDelDia: 7 * 60 + 30,
      repeticion: { tipo: 'diaria' },
    });
    expect(pedido?.ruta).toBe('Habitos');
  });

  it('uno sin recordatorio activo, no', () => {
    expect(recordatoriosDeHabitos([con({ recordatorioActivo: false })])).toHaveLength(0);
  });

  it('uno pausado, tampoco', () => {
    // Un hábito que alguien dejó a un lado y sigue avisando es de las cosas
    // que más rápido llevan a apagar las notificaciones enteras.
    expect(recordatoriosDeHabitos([con({ activo: false })])).toHaveLength(0);
  });

  it('uno sin hora, tampoco', () => {
    expect(recordatoriosDeHabitos([con({ horaRecordatorio: null })])).toHaveLength(0);
  });

  it('una hora mal escrita se salta sin llevarse los demás por delante', () => {
    const bueno = con({ id: '11111111-1111-4111-8111-111111111111' });

    const pedidos = recordatoriosDeHabitos([con({ horaRecordatorio: 'a las siete' }), bueno]);

    expect(pedidos).toHaveLength(1);
    expect(pedidos[0]?.entidadId).toBe(bueno.id);
  });
});

describe('cada cuánto avisa', () => {
  // El 31 de enero de 2026 es sábado, y el 1 de febrero, domingo.
  it.each<[string, Partial<Habito>, object]>([
    ['uno diario, cada día', {}, { tipo: 'diaria' }],
    ['uno a su manera sin días, cada día', { frecuencia: 'custom' }, { tipo: 'diaria' }],
    [
      'uno semanal, el día en que se empezó',
      { frecuencia: 'weekly', fechaInicio: '2026-01-31' },
      { tipo: 'semanal', dias: [6] },
    ],
    [
      'también si fue un domingo',
      { frecuencia: 'weekly', fechaInicio: '2026-02-01' },
      { tipo: 'semanal', dias: [7] },
    ],
    [
      'uno mensual, ese día del mes',
      { frecuencia: 'monthly', fechaInicio: '2026-01-15' },
      { tipo: 'mensual', dia: 15 },
    ],
    [
      'y nunca un día que falte en febrero',
      { frecuencia: 'monthly', fechaInicio: '2026-01-31' },
      { tipo: 'mensual', dia: 28 },
    ],
    [
      'los días elegidos mandan sobre todo lo demás',
      { frecuencia: 'monthly', configuracion: { dias: [5, 1, 5] } },
      { tipo: 'semanal', dias: [1, 5] },
    ],
    [
      'con una fecha estropeada avisa a diario en vez de fallar',
      { frecuencia: 'weekly', fechaInicio: 'ayer' },
      { tipo: 'diaria' },
    ],
  ])('%s', (_caso, cambios, esperado) => {
    expect(repeticionDeHabito(con(cambios))).toEqual(esperado);
  });
});

it('del que ya está hecho hoy se dice, para que hoy no avise', () => {
  const pedir = (dias: readonly string[]) =>
    recordatoriosDeHabitos([BASE], new Map([[BASE.id, dias]]), '2026-09-01')[0]?.hechoEl;

  expect(pedir(['2026-09-01', '2026-08-31'])).toBe('2026-09-01');
  expect(pedir(['2026-08-31'])).toBeUndefined();
});

it('el que tiene último día lo lleva, para que no avise después', () => {
  expect(recordatoriosDeHabitos([con({ fechaFin: '2026-10-10' })])[0]?.hastaEl).toBe('2026-10-10');
});

describe('lo que no viaja', () => {
  it('el recordatorio no lleva nada que la persona haya escrito', () => {
    // El hábito **sí** tiene título y descripción —«Dejar de beber», «Llamar
    // a mi padrino»— y son justo lo que no puede aparecer en la pantalla
    // bloqueada de un teléfono que está encima de una mesa.
    const pedidos = recordatoriosDeHabitos([BASE]);
    const crudo = JSON.stringify(pedidos);

    expect(crudo).not.toContain(TITULO);
    expect(crudo).not.toContain('padrino');
    expect(crudo).not.toContain('beber');
  });

  it('y no hay ningún campo por donde pudiera colarse', () => {
    // La otra mitad: aunque alguien quisiera pasarlo, `RecordatorioPedido` no
    // tiene dónde. La forma del tipo es la garantía; lo de arriba comprueba
    // que además nadie la ha rodeado.
    const pedidos = recordatoriosDeHabitos([BASE]);

    expect(Object.keys(pedidos[0] ?? {}).sort()).toEqual([
      'categoria',
      // Solo para saber a quién le toca antes: se queda aquí y no llega al teléfono.
      'creadoEn',
      'entidadId',
      'recordatorio',
      'ruta',
    ]);
  });
});

describe('el hábito de leer que ya avisa', () => {
  const HOY = '2026-12-29';
  const salmo = con({ categoria: 'lectura', titulo: 'Leer un salmo', horaRecordatorio: '07:00' });

  it('es el de esa categoría, y el primero del día si hay dos', () => {
    const deNoche = con({
      categoria: 'lectura',
      titulo: 'Leer antes de dormir',
      horaRecordatorio: '21:00',
    });
    expect(habitoDeLeer([BASE, deNoche, salmo], HOY)).toEqual({
      titulo: 'Leer un salmo',
      hora: '07:00',
    });
    // Se llame como se llame: por el título sería adivinar.
    expect(habitoDeLeer([con({ titulo: 'Leer la Biblia' })], HOY)).toBeNull();
  });

  it('no lo es el que no va a sonar', () => {
    for (const cambios of [
      { recordatorioActivo: false },
      { activo: false },
      { fechaFin: '2026-12-28' },
    ]) {
      expect(habitoDeLeer([{ ...salmo, ...cambios }], HOY)).toBeNull();
    }
    expect(habitoDeLeer([{ ...salmo, fechaFin: HOY }], HOY)).not.toBeNull();
  });
});
