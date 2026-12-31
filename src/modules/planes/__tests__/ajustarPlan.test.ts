// Cambiar un plan que ya se está leyendo: lo que saldría, antes de guardar nada.
import { inicializarI18n } from '@shared/i18n';

import { recorridoDe } from '../use-cases/recorrido';
import {
  ajustesDe,
  comoQueda,
  nombreTrasElCambio,
  seCambiaElRitmo,
  type PlanPorAjustar,
} from '../use-cases/ajustarPlan';
import { TODOS_LOS_DIAS } from '../models/planPropio';
import type { DiaCompletado, Inscripcion } from '../models/plan';
import { diaDePrueba, inscripcionDePrueba, planPropioDePrueba } from './planesDePrueba';

const HOY = '2026-08-10';
const LEIDA = '2026-08-09T18:00:00.000Z';

function porAjustar(
  extra: Partial<Inscripcion> = {},
  delUsuario: readonly DiaCompletado[] = [diaDePrueba(1, LEIDA)],
): PlanPorAjustar {
  const inscripcion = inscripcionDePrueba({
    propio: planPropioDePrueba(),
    diaActual: 2,
    ...extra,
  });
  const dias = inscripcion.propio?.lecturas.length ?? 7;
  return {
    inscripcion,
    delUsuario,
    plan: {
      id: inscripcion.planId,
      autor: 'user',
      titulo: inscripcion.propio?.nombre ?? 'Una semana',
      descripcion: '',
      idioma: 'es',
      dias,
      esDePago: false,
    },
    recorrido: recorridoDe({ inscripcion, total: dias, dias: delUsuario, hoy: HOY }),
  };
}
const formulario = (plan: PlanPorAjustar) => ajustesDe(plan.inscripcion, plan.recorrido, HOY);

describe('de entrada', () => {
  it('lo primero es dejarlo como está, y sale lo que ya hay puesto', () => {
    const plan = porAjustar();
    expect(formulario(plan)).toEqual({
      nombre: 'Rut y Judas, sin prisa',
      dias: [...TODOS_LOS_DIAS],
      aviso: null,
      ritmo: 'igual',
      // Quedan cuatro, y la primera es hoy.
      hasta: '2026-08-13',
      capitulos: 1,
    });
    expect(comoQueda(plan, formulario(plan), HOY)).toEqual({
      propuesta: null,
      termina: '2026-08-13',
    });
  });

  it('en uno del catálogo no hay nombre ni ritmo que cambiar, y sí sus días', () => {
    const plan = porAjustar({ propio: null });
    expect(formulario(plan)).toMatchObject({ nombre: '', capitulos: 1 });
    expect(seCambiaElRitmo(plan.inscripcion)).toBe(false);
    // Aunque el formulario lo dijera, lo escrito por otros no se reparte.
    const queda = comoQueda(plan, { ...formulario(plan), ritmo: 'alDia', capitulos: 3 }, HOY);
    expect(queda.propuesta).toBeNull();
  });
});

describe('el ritmo', () => {
  it('no se cambia en uno que se lee en grupo, ni en uno terminado', () => {
    const propio = planPropioDePrueba({
      grupo: {
        id: 'g1',
        empieza: '2026-08-01',
        dias: TODOS_LOS_DIAS,
        descansos: [],
        comparto: false,
      },
    });
    expect(seCambiaElRitmo({ propio, estado: 'active' })).toBe(false);
    expect(seCambiaElRitmo({ propio: planPropioDePrueba(), estado: 'completed' })).toBe(false);
    expect(seCambiaElRitmo({ propio: planPropioDePrueba(), estado: 'paused' })).toBe(true);
  });

  it('más deprisa junta lo que viene, y lo leído se queda como estaba', () => {
    const plan = porAjustar();
    const { propuesta, termina } = comoQueda(
      plan,
      { ...formulario(plan), ritmo: 'alDia', capitulos: 2 },
      HOY,
    );
    expect(propuesta?.lecturas).toEqual(['RUT 1', 'RUT 2-3', 'RUT 4|JUD 1']);
    expect(termina).toBe('2026-08-11');
  });

  it('hasta una fecha se reparte desde hoy, no desde que se empezó', () => {
    const plan = porAjustar();
    const { propuesta, termina } = comoQueda(
      plan,
      { ...formulario(plan), ritmo: 'fecha', hasta: '2026-08-11' },
      HOY,
    );
    expect(propuesta?.lecturas[0]).toBe('RUT 1');
    expect(termina).toBe('2026-08-11');
  });

  it('un día con algo apuntado no se mueve, aunque no se terminara de leer', () => {
    const conNota = diaDePrueba(2, null, { reflexion: 'A medias, pero mío.' });
    const plan = porAjustar({}, [diaDePrueba(1, LEIDA), conNota]);
    const { propuesta } = comoQueda(
      plan,
      { ...formulario(plan), ritmo: 'alDia', capitulos: 3 },
      HOY,
    );
    expect(propuesta?.lecturas.slice(0, 2)).toEqual(['RUT 1', 'RUT 2']);
  });
});

describe('los días', () => {
  it('leer menos días lleva la fecha más lejos, sin tocar las lecturas', () => {
    const plan = porAjustar();
    // El 10 de agosto de 2026 es lunes: 11, 14, 18 y 21.
    const { propuesta, termina } = comoQueda(plan, { ...formulario(plan), dias: [2, 5] }, HOY);
    expect(propuesta).toBeNull();
    expect(termina).toBe('2026-08-21');
  });

  it('sin ninguno no hay fecha que decir', () => {
    const plan = porAjustar();
    expect(comoQueda(plan, { ...formulario(plan), dias: [] }, HOY)).toEqual({
      propuesta: null,
      termina: null,
    });
  });
});

describe('el nombre, al cambiar de ritmo', () => {
  const i18n = inicializarI18n();
  const nombre = (deAntes: string, valores: Partial<ReturnType<typeof formulario>>) => {
    const plan = porAjustar({
      propio: planPropioDePrueba({ nombre: deAntes, que: { tipo: 'libros', libros: ['RUT'] } }),
    });
    return nombreTrasElCambio(i18n.t, 'es', plan.inscripcion, { ...formulario(plan), ...valores });
  };

  it('el que se puso solo deja de prometer un tiempo que ya no es', () => {
    expect(nombre('Rut en 4 días', { ritmo: 'alDia' })).toBe('Rut');
    expect(nombre('Rut en 4 días', { dias: [1, 3] })).toBe('Rut');
  });

  it('si al final se deja todo como estaba, vuelve el de antes', () => {
    expect(nombre('Rut en 4 días', { nombre: 'Rut' })).toBe('Rut en 4 días');
  });

  it('el que escribió la persona no se toca', () => {
    expect(nombre('Con mi madre', { ritmo: 'alDia' })).toBe('Con mi madre');
    expect(nombre('Rut en 4 días', { ritmo: 'alDia', nombre: 'Con mi madre' })).toBe(
      'Con mi madre',
    );
  });
});
