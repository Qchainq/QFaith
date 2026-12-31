// Los planes que van dentro de la aplicación: cómo se reconocen, y qué trae cada uno.
import {
  esDeLaCasa,
  guiaDe,
  idDePlanDeLaCasa,
  lecturasDelPlan,
  librosDelPlan,
  numeroDePlan,
  planDeLaCasa,
  planesDeLaCasa,
  referenciaEscrita,
} from '../contenido/planesDeLaCasa';
import { cuantasSemanas, diasDeLaSemana, semanaDelDia } from '../models/guia';

describe('el identificador', () => {
  it('sale del número y del idioma, como lo hacía el servidor, y de él se vuelve al número', () => {
    // El que ya está escrito en los teléfonos de quien empezó «ansiedad» cuando lo daba la base.
    expect(idDePlanDeLaCasa(1, 'es')).toBe('91a00000-0000-4000-8000-000000011000');
    expect(idDePlanDeLaCasa(1, 'en')).toBe('91a00000-0000-4000-8000-000000012000');
    expect(numeroDePlan(idDePlanDeLaCasa(42, 'en-US'))).toBe(42);
  });

  it('el de otro sitio, o el de un plan que esta versión no conoce, no tiene número', () => {
    expect(numeroDePlan('plan-1')).toBeNull();
    expect(numeroDePlan('5b0c3a52-7d0e-4a3c-9a55-000000011000')).toBeNull();
    expect(numeroDePlan('91a00000-0000-4000-8000-000099991000')).toBeNull();
    expect([esDeLaCasa(42), esDeLaCasa(4_200), esDeLaCasa(null)]).toEqual([true, false, false]);
  });

  it('una inscripción es de la casa por lo que guarda, o por el plan que seguía antes', () => {
    expect(guiaDe({ planId: 'mia', propio: { guia: 19 } })).toBe(19);
    expect(guiaDe({ planId: idDePlanDeLaCasa(3, 'es'), propio: null })).toBe(3);
    expect(guiaDe({ planId: 'mia', propio: { guia: null } })).toBeNull();
    expect(guiaDe({ planId: 'de-la-iglesia', propio: null })).toBeNull();
  });
});

describe('lo que trae', () => {
  it('las fichas están en los dos idiomas, y en otro cualquiera, en español', () => {
    const [es, en, pt] = ['es-MX', 'en-GB', 'pt'].map(planesDeLaCasa);
    expect(es).toHaveLength(42);
    expect(en?.map(({ guia }) => guia.numero)).toEqual(es?.map(({ guia }) => guia.numero));
    expect(en?.[0]?.titulo).not.toBe(es?.[0]?.titulo);
    expect(pt).toBe(es);
  });

  it('uno abierto trae sus días, con lo de cada uno y lo que se preguntó en el otro idioma', () => {
    const enEspanol = planDeLaCasa(19, 'es');
    const enIngles = planDeLaCasa(19, 'en');
    expect(enEspanol?.plan).toMatchObject({ dias: 21, guia: { numero: 19, minutos: 10 } });
    expect(enEspanol?.dias).toHaveLength(21);
    const dia = enEspanol?.dias[0];
    expect(dia?.guia).toMatchObject({ esRepaso: false, corto: { libro: expect.any(String) } });
    expect(dia?.guia?.oracion).not.toBe('');
    expect(dia?.guia?.accion).not.toBe('');
    expect(dia?.guia?.preguntasEnOtrosIdiomas).toEqual([enIngles?.dias[0]?.preguntas]);
    expect(
      enEspanol?.dias.filter(({ guia }) => guia?.esRepaso).map(({ numero }) => numero),
    ).toEqual([7, 14, 21]);
  });

  it('con el identificador de quien lo sigue, sus días son de ese plan; y se abre una vez', () => {
    const mio = planDeLaCasa(1, 'es', 'mio');
    expect(mio?.plan.id).toBe('mio');
    expect(mio?.dias.every(({ planId }) => planId === 'mio')).toBe(true);
    expect(planDeLaCasa(1, 'es', 'mio')).toBe(mio);
    expect(planDeLaCasa(99, 'es')).toBeNull();
  });

  it('lo que se lee, como se guarda en la inscripción', () => {
    expect(lecturasDelPlan(13)).toHaveLength(16);
    expect(lecturasDelPlan(99)).toEqual([]);
    expect(librosDelPlan(13)).toEqual(['MRK']);
    expect(librosDelPlan(1)).toEqual(expect.arrayContaining(['1KI', 'PSA']));
  });

  it('una cita se entiende con versículos, con uno o con el capítulo entero', () => {
    expect(referenciaEscrita('MRK 1')).toEqual({ libro: 'MRK', capitulo: 1 });
    expect(referenciaEscrita('PSA 55:22')).toMatchObject({
      versiculoInicial: 22,
      versiculoFinal: 22,
    });
    expect(referenciaEscrita('1KI 19:4-8')).toEqual({
      libro: '1KI',
      capitulo: 19,
      versiculoInicial: 4,
      versiculoFinal: 8,
    });
  });
});

describe('las semanas', () => {
  it.each([
    [7, 1],
    [10, 1],
    [14, 2],
    [16, 2],
    [21, 3],
    [24, 3],
    [31, 4],
    [3, 1],
  ])('%i días son %i, y ninguna se queda en unos días sueltos', (dias, semanas) => {
    expect(cuantasSemanas(dias)).toBe(semanas);
    expect(semanaDelDia(dias, dias)).toBe(semanas);
    expect(diasDeLaSemana(semanas, dias).hasta).toBe(dias);
  });

  it('cada día es de una, y entre todas los tienen todos', () => {
    const vistos = [1, 2].flatMap((semana) => {
      const { desde, hasta } = diasDeLaSemana(semana, 16);
      return Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i);
    });
    expect(vistos).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
    expect([1, 7, 8, 16].map((dia) => semanaDelDia(dia, 16))).toEqual([1, 1, 2, 2]);
    expect(semanaDelDia(0, 16)).toBe(1);
    // Con un grupo que lee cinco días por semana.
    expect(diasDeLaSemana(2, 20, 5)).toEqual({ desde: 6, hasta: 10 });
  });
});
