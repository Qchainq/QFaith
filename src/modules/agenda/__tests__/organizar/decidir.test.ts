// Qué se puede hacer con lo que quedó de otro día, y de qué está hecha esa lista.
import type { AccionSermon } from '@modules/sermones/models/sermon';

import { accionPara, comoQueda, loQueSePuede, resumenDe } from '../../use-cases/organizar/decidir';
import { reunirTareas } from '../../use-cases/reunirDias';
import { apunte, LUNES, MARTES, MIERCOLES } from './deEjemplo';

const CADA_LUNES = { cada: 'semana', intervalo: 1, dias: [1], orden: null, hasta: null } as const;
const accion = (cambios: Partial<AccionSermon> = {}): AccionSermon => ({
  id: 's1',
  notaId: null,
  texto: 'Llamar a mi hermano',
  fechaLimite: LUNES,
  completadaEn: null,
  aviso: null,
  ...cambios,
});

it('lo que se repite no se queda de antes: solo viene su próxima vez', () => {
  const cadaLunes = apunte({
    id: 'r1',
    clase: 'tarea',
    fecha: '2026-12-14',
    repeticion: { ...CADA_LUNES, dias: [1] },
  });
  const suelta = apunte({ id: 't1', clase: 'tarea', fecha: LUNES });
  const encargada = apunte({ id: 't2', clase: 'tarea', fecha: LUNES, encargadaA: 'Rosa' });
  const { deAntes, masAdelante } = reunirTareas(
    { apuntes: [cadaLunes, suelta, encargada], acciones: [accion()] },
    MIERCOLES,
  );
  expect(deAntes.map(({ id }) => id).sort()).toEqual(['s1', 't1']);
  expect(masAdelante.map(({ id, dia }) => [id, dia])).toEqual([['r1', '2027-01-11']]);
});

describe('lo que se puede hacer', () => {
  const suelta = apunte({ clase: 'tarea' });
  const puede = (...de: Parameters<typeof loQueSePuede>) => [...loQueSePuede(...de)];

  it('con una tarea, todo; sin día, no se le puede quitar', () => {
    expect(puede({ de: 'tarea', dia: LUNES }, suelta)).toEqual([
      'pasar',
      'sinDia',
      'encargar',
      'hecha',
      'quitar',
    ]);
    expect(puede({ de: 'tarea', dia: '' }, suelta)).not.toContain('sinDia');
  });

  it('con una que se repite, solo con esa vez', () => {
    const repetida = apunte({ clase: 'tarea', repeticion: { ...CADA_LUNES, dias: [1] } });
    expect(puede({ de: 'tarea', dia: LUNES }, repetida)).toEqual(['pasar', 'hecha', 'quitar']);
  });

  it('con lo que vive en otro sitio, lo que ahí se deja', () => {
    expect(puede({ de: 'sermon', dia: LUNES }, undefined)).toEqual(['pasar', 'sinDia', 'hecha']);
    expect(puede({ de: 'paso', dia: LUNES }, undefined)).toEqual(['hecha']);
    // Se borró mientras se miraba.
    expect(puede({ de: 'tarea', dia: LUNES }, undefined)).toEqual([]);
  });
});

it('cambia de día, o de manos, y lo demás se queda igual', () => {
  const suelta = apunte({ clase: 'tarea', fecha: LUNES, notas: 'Con calma', lleva: 30 });
  expect(comoQueda(suelta, { que: 'pasar', a: MARTES })).toEqual({ ...suelta, fecha: MARTES });
  expect(comoQueda(suelta, { que: 'sinDia' })).toEqual({ ...suelta, fecha: null });
  expect(comoQueda(suelta, { que: 'encargar', quien: 'Rosa' })).toEqual({
    ...suelta,
    fecha: null,
    encargadaA: 'Rosa',
  });
});

it('el recordatorio de ese mismo día va con ella; el de otro, se queda', () => {
  const aviso = { hora: '09:00', fecha: LUNES, dias: [] };
  expect(accionPara(accion({ aviso }), MARTES)).toMatchObject({
    fechaLimite: MARTES,
    aviso: { ...aviso, fecha: MARTES },
  });
  expect(accionPara(accion({ aviso }), null)).toMatchObject({ fechaLimite: null, aviso: null });
  expect(accionPara(accion({ aviso: { ...aviso, fecha: '2027-01-02' } }), MARTES)).toEqual({
    id: 's1',
    texto: 'Llamar a mi hermano',
    fechaLimite: MARTES,
  });
});

it('cómo ha quedado todo, en orden y sin ceros', () => {
  expect(
    resumenDe(
      [
        { que: 'hecha' },
        { que: 'pasar', a: MARTES },
        { que: 'pasar', a: LUNES },
        { que: 'pasar', a: MARTES },
        { que: 'pasar', a: '2027-02-01' },
      ],
      LUNES,
    ),
  ).toEqual([
    { destino: 'hoy', cuantas: 1 },
    { destino: 'manana', cuantas: 2 },
    { destino: 'otroDia', cuantas: 1 },
    { destino: 'hecha', cuantas: 1 },
  ]);
});
