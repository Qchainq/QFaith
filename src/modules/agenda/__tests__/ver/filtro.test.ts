// Ver solo una parte de la vida, sin que lo demás desaparezca callado.
import type { Habito } from '@modules/habitos/models/habito';

import {
  deOtrasPartes,
  entreCualesElegir,
  lasTareasDe,
  losDiasDe,
  sinDecirDeQue,
} from '../../use-cases/ver/filtro';
import { reunirTareas } from '../../use-cases/reunirDias';
import { apunte, enSusDias, LUNES, MARTES, renglon } from '../organizar/deEjemplo';

const HABITO = { id: 'h1' } as Habito;

describe('entre qué partes se elige', () => {
  it('ninguna, mientras no se haya dicho de nada de qué es', () => {
    expect(entreCualesElegir({ apuntes: [apunte({})], habitos: [HABITO] })).toEqual([]);
  });

  it('las que tienen algo, siempre en el mismo orden', () => {
    const apuntes = [apunte({ ambito: 'trabajo' }), apunte({ ambito: 'ministerio' }), apunte({})];
    expect(entreCualesElegir({ apuntes })).toEqual(['ministerio', 'trabajo']);
  });

  it('un rato apartado también lo dice, y lo de los demás sitios cuenta', () => {
    const apuntes = [apunte({ clase: 'cita', bloque: 'familia' })];
    expect(entreCualesElegir({ apuntes, habitos: [HABITO] })).toEqual(['familia', 'personal']);
  });
});

describe('con un filtro puesto', () => {
  const cena = renglon({ id: 'cena', ambito: 'familia' });
  const culto = renglon({ id: 'culto', de: 'iglesia' });
  const salmo = renglon({ id: 'salmo', de: 'habito', hecho: false });
  const dentista = renglon({ id: 'dentista' });
  const dias = enSusDias(cena, culto, salmo, dentista, { ...salmo, dia: MARTES });

  it('sin él, es lo mismo que había', () => {
    expect(losDiasDe(dias, null)).toBe(dias);
    expect(deOtrasPartes([culto], null)).toBe(0);
  });

  it('cada día queda con lo suyo, y el que se queda sin nada no está', () => {
    expect([...losDiasDe(dias, 'familia')]).toEqual([[LUNES, [cena]]]);
    expect(losDiasDe(dias, 'personal').get(MARTES)).toHaveLength(1);
  });

  it('dice cuántas cosas hay de otras partes, y lo de cada día cuenta una vez', () => {
    const todos = [...dias.values()].flat();
    expect(deOtrasPartes(todos, 'familia')).toBe(2);
  });

  it('lo que no dice de qué es se cuenta aparte, una vez cada cosa', () => {
    const otraVez = { ...dentista, dia: MARTES };
    expect(sinDecirDeQue([dentista, culto, cena, otraVez])).toEqual(['dentista']);
  });

  it('vale también para las tareas', () => {
    const apuntes = [apunte({ id: 'a', ambito: 'familia' }), apunte({ id: 'b' })];
    const tareas = reunirTareas({ apuntes }, LUNES);
    expect(lasTareasDe(tareas, 'familia').sinDia.map(({ id }) => id)).toEqual(['a']);
    expect(lasTareasDe(tareas, null)).toBe(tareas);
  });
});
