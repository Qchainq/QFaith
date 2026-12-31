// Lo que cada teléfono sabe de un plan guiado que se hace en grupo. Del servidor solo llega un
// número, que ha escrito otra persona: aquí se mira que no pueda llevar a nadie a otro plan.
import { inicializarI18n } from '@shared/i18n';

import { lecturasDelPlan, planDeLaCasa } from '../contenido/planesDeLaCasa';
import { cuantasSemanas, DIAS_DE_UNA_SEMANA } from '../models/guia';
import type { Plan } from '../models/plan';
import {
  conObjetivosDelGrupo,
  cuantasSemanasTiene,
  duraEnElGrupo,
  enElIdioma,
  nombreEnElGrupo,
  nombreEnFrase,
  planDelGrupo,
  semanaDeLaLectura,
  semanaDelGrupo,
} from '../use-cases/guiaDelGrupo';
import { RUT_Y_JUDAS } from './planesDePrueba';

const t = inicializarI18n().getFixedT('es');
const ORACION = { guia: 19, lecturas: lecturasDelPlan(19), dias: [1, 2, 3, 4, 5, 6, 7] };
const POR_CAPITULOS = { guia: null, lecturas: [...RUT_Y_JUDAS], dias: [1, 4] };
const titulo = (idioma: string): string => planDeLaCasa(19, idioma)!.plan.titulo;

describe('qué plan es', () => {
  it('el que dice el número, en el idioma de quien mira', () => {
    expect(planDelGrupo(ORACION, 'es')?.plan.titulo).toBe(titulo('es'));
    expect(planDelGrupo(ORACION, 'en')?.plan.titulo).toBe(titulo('en'));
  });

  it('por capítulos no hay ninguno, y uno que esta versión no conoce tampoco', () => {
    expect(planDelGrupo(POR_CAPITULOS, 'es')).toBeNull();
    expect(planDelGrupo({ ...ORACION, guia: 998 }, 'es')).toBeNull();
  });

  it('si no son los mismos días, no es ese plan: vale lo que dice la lista', () => {
    const otro = { ...ORACION, lecturas: [...RUT_Y_JUDAS] };
    expect(planDelGrupo(otro, 'es')).toBeNull();
    expect(nombreEnElGrupo(t, 'es', otro, 3)).toBe('Rut 3');
  });

  it('cada día se llama como en el plan, entre comillas dentro de una frase', () => {
    expect(nombreEnElGrupo(t, 'es', ORACION, 3)).toBe('Aprender a agradecer');
    expect(nombreEnFrase(t, 'es', ORACION, 3)).toBe('«Aprender a agradecer»');
    expect(nombreEnFrase(t, 'es', POR_CAPITULOS, 3)).toBe('Rut 3');
    expect(duraEnElGrupo(t, 'es', ORACION, 3)).toContain('10');
  });
});

describe('el título de la lectura', () => {
  const ficha = (suyo: string) => ({ ...ORACION, titulo: suyo });

  it('propuesta en inglés, quien la mira en español la ve en español', () => {
    expect(enElIdioma(ficha(titulo('en')), 'es').titulo).toBe(titulo('es'));
    expect(enElIdioma(ficha(titulo('es')), 'en').titulo).toBe(titulo('en'));
  });

  it('si le han puesto otro nombre, ese', () => {
    expect(enElIdioma(ficha('Oramos los jueves'), 'es').titulo).toBe('Oramos los jueves');
    expect(enElIdioma({ ...POR_CAPITULOS, titulo: titulo('en') }, 'es').titulo).toBe(titulo('en'));
  });
});

describe('las semanas', () => {
  it('en un plan guiado son de siete días; en los demás, de lo que se lee en una', () => {
    expect(cuantasSemanasTiene(ORACION)).toBe(cuantasSemanas(21, DIAS_DE_UNA_SEMANA));
    expect([1, 7, 8, 21].map((n) => semanaDeLaLectura(ORACION, n))).toEqual([1, 1, 2, 3]);
    // Dos días a la semana y cinco lecturas. La que sobra va con la última.
    expect(semanaDeLaLectura(POR_CAPITULOS, 1)).toBe(1);
    expect(semanaDeLaLectura(POR_CAPITULOS, 3)).toBe(2);
    expect(semanaDeLaLectura(POR_CAPITULOS, 5)).toBe(cuantasSemanasTiene(POR_CAPITULOS));
  });

  it('el objetivo es el que haya puesto quien organiza y, si no, el del plan', () => {
    const objetivos = [{ id: 'o2', semana: 2, texto: 'Llamar a alguien' }];
    const delPlan = planDeLaCasa(19, 'es')!.plan.guia.semanas;
    expect(semanaDelGrupo({ ...ORACION, objetivos }, 1, 'es')).toEqual({
      cual: 1,
      de: 3,
      titulo: delPlan[0]!.titulo,
      objetivo: { texto: delPlan[0]!.objetivo, id: null },
      delPlan: delPlan[0]!.objetivo,
    });
    expect(semanaDelGrupo({ ...ORACION, objetivos }, 2, 'es')).toMatchObject({
      objetivo: { texto: 'Llamar a alguien', id: 'o2' },
      delPlan: delPlan[1]!.objetivo,
    });
  });

  it('por capítulos no hay ninguno hasta que alguien lo pone', () => {
    expect(semanaDelGrupo({ ...POR_CAPITULOS, objetivos: [] }, 1, 'es')).toMatchObject({
      titulo: null,
      objetivo: null,
      delPlan: null,
    });
    // Un servidor que aún no sabe de objetivos es como si nadie los pusiera.
    expect(semanaDelGrupo({ ...POR_CAPITULOS, objetivos: null }, 1, 'es').objetivo).toBeNull();
  });
});

describe('en el plan de cada quien', () => {
  const porDentro = { plan: planDeLaCasa(19, 'es')!.plan as Plan, otraCosa: 1 };

  it('la semana lleva el objetivo de su grupo, y lo demás no cambia', () => {
    const { plan, otraCosa } = conObjetivosDelGrupo(porDentro, [
      { id: 'o2', semana: 2, texto: 'Llamar a alguien' },
    ]);
    expect(plan.guia!.semanas[1]!.objetivo).toBe('Llamar a alguien');
    expect(plan.guia!.semanas[0]).toEqual(porDentro.plan.guia!.semanas[0]);
    expect(otraCosa).toBe(1);
    // El contenido es de todos: no se ha tocado.
    expect(planDeLaCasa(19, 'es')!.plan.guia.semanas[1]!.objetivo).not.toBe('Llamar a alguien');
  });

  it('sin objetivos puestos es el mismo', () => {
    expect(conObjetivosDelGrupo(porDentro, [])).toBe(porDentro);
  });
});
