// De qué lectura es el capítulo que se tiene abierto, y a cuál se pasa al acabarlo.
import { inicializarI18n } from '@shared/i18n';

import { claveDeDia, type DiaCompletado, type DiaPlan, type Inscripcion } from '../models/plan';
import type { PlanPropio } from '../models/planPropio';
import {
  estaLeida,
  laQueSigue,
  lecturaDelCapitulo,
  paradasDe,
} from '../use-cases/lecturaDelCapitulo';
import { planDesdeLecturas } from '../use-cases/planDesdeLecturas';
import { recorridoDe, type PlanConRecorrido } from '../use-cases/recorrido';
import { diaDePrueba, inscripcionDePrueba, planPropioDePrueba } from './planesDePrueba';

/** Un miércoles. */
const HOY = '2026-12-30';
const AYER = '2026-12-29T17:00:00.000Z';
const HOY_A_LAS_DOCE = '2026-12-30T17:00:00.000Z';

const plan = (
  lecturas: readonly string[],
  suya: Partial<Inscripcion> = {},
  dias: readonly DiaCompletado[] = [],
  propio: Partial<PlanPropio> = {},
): PlanConRecorrido => {
  const inscripcion = inscripcionDePrueba({
    propio: planPropioDePrueba({ lecturas: [...lecturas], ...propio }),
    ...suya,
  });
  const suPlan = planDesdeLecturas(inicializarI18n().t, 'es', inscripcion)!;
  return {
    ...suPlan,
    inscripcion,
    recorrido: recorridoDe({ inscripcion, total: lecturas.length, dias, hoy: HOY }),
  };
};
const GENESIS = ['GEN 1-3|MAT 1', 'GEN 4-6'];
const en = (
  planes: readonly PlanConRecorrido[],
  libro: string,
  capitulo: number,
  pedida?: string,
) => lecturaDelCapitulo(planes, { libro, capitulo }, { hoy: HOY, pedida });

describe('de qué lectura es', () => {
  it('la de hoy, y qué puesto ocupa', () => {
    expect(en([plan(GENESIS)], 'GEN', 2)).toMatchObject({
      inscripcionId: 'inscripcion-1',
      numero: 1,
      cual: 2,
      deHoy: true,
      leida: false,
      parada: { libro: 'GEN', capitulo: 2, claves: ['GEN 2'] },
    });
    expect(en([plan(GENESIS)], 'MAT', 1)).toMatchObject({ cual: 4 });
  });

  it('un capítulo que no toca hoy no es de ninguna, y no se dice nada', () => {
    expect(en([plan(GENESIS)], 'GEN', 4)).toBeNull();
    expect(en([], 'GEN', 1)).toBeNull();
    // Ni en pausa, ni un día en que no se lee.
    expect(en([plan(GENESIS, { estado: 'paused' })], 'GEN', 1)).toBeNull();
    expect(en([plan(GENESIS, {}, [], { dias: [6, 7] })], 'GEN', 1)).toBeNull();
  });

  it('leída la de hoy, abrir su capítulo por la Biblia vuelve a ser abrir un capítulo', () => {
    const leida = plan(GENESIS, { diaActual: 2 }, [diaDePrueba(1, HOY_A_LAS_DOCE)]);
    expect(en([leida], 'GEN', 1)).toBeNull();
    // Desde el plan sí: es lo que se ha pedido.
    expect(en([leida], 'GEN', 1, claveDeDia('inscripcion-1', 1))).toMatchObject({
      leida: true,
      deHoy: true,
    });
  });

  it('desde el plan es la que se pidió, sea de cuando sea', () => {
    const uno = plan(GENESIS, { diaActual: 2 }, [diaDePrueba(1, AYER)]);
    expect(en([uno], 'GEN', 1, 'inscripcion-1:1')).toMatchObject({
      numero: 1,
      deHoy: false,
      leida: true,
    });
    const enPausa = plan(GENESIS, { estado: 'paused' });
    expect(en([enPausa], 'GEN', 5, 'inscripcion-1:2')).toMatchObject({ numero: 2, leida: false });
  });

  it('si al pasar de capítulo se sale de la pedida, ya no es de ella', () => {
    const uno = plan(GENESIS, { diaActual: 2 }, [diaDePrueba(1, AYER)]);
    expect(en([uno], 'EXO', 1, 'inscripcion-1:1')).toBeNull();
  });
});

describe('a cuál se pasa', () => {
  const de = (capitulo: number, hechos: readonly string[], leida = false) => {
    const lectura = en([plan(['GEN 1-3'])], 'GEN', capitulo)!;
    return laQueSigue({ ...lectura, leida }, hechos)?.capitulo ?? null;
  };

  it('a la siguiente que quede, y en la última se acaba', () => {
    expect(de(1, [])).toBe(2);
    expect(de(1, ['GEN 2'])).toBe(3);
    expect(de(3, ['GEN 1', 'GEN 2'])).toBeNull();
  });

  it('quien empezó por en medio vuelve a la que le queda', () => {
    expect(de(3, ['GEN 2'])).toBe(1);
  });

  it('al releerla se va en orden, y no se da la vuelta', () => {
    expect(de(1, ['GEN 1', 'GEN 2', 'GEN 3'], true)).toBe(2);
    expect(de(3, ['GEN 1', 'GEN 2', 'GEN 3'], true)).toBeNull();
  });
});

it('dos pasajes del mismo capítulo son una sola parada, y se marcan los dos', () => {
  const dia: Pick<DiaPlan, 'referencias'> = {
    referencias: [
      { libro: 'MAT', capitulo: 5, versiculoInicial: 3, versiculoFinal: 12 },
      { libro: 'PSA', capitulo: 1 },
      { libro: 'MAT', capitulo: 5, versiculoInicial: 43, versiculoFinal: 48 },
    ],
  };
  const [primera, segunda] = paradasDe(dia);
  expect(primera).toEqual({
    libro: 'MAT',
    capitulo: 5,
    versiculo: 3,
    claves: ['MAT 5:3-12', 'MAT 5:43-48'],
  });
  expect(segunda).toEqual({ libro: 'PSA', capitulo: 1, versiculo: null, claves: ['PSA 1'] });
  expect(estaLeida(primera!, ['MAT 5:3-12'])).toBe(false);
  expect(estaLeida(primera!, ['MAT 5:43-48', 'MAT 5:3-12'])).toBe(true);
});
