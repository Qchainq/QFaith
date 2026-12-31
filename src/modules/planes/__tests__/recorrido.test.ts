// Por dónde se va y lo que se lleva. Se cuenta lo leído, y de lo demás solo cuándo tocaría.
import { inicializarI18n } from '@shared/i18n';
import { moverDia } from '@shared/i18n/calendario';

import type { DiaCompletado, Inscripcion } from '../models/plan';
import { ORDENES } from '../models/planPropio';
import { LIBROS_DE, ponerEnOrden, repartir } from '../models/reparto';
import { conLosPropios, planDesdeLecturas, type PlanConDias } from '../use-cases/planDesdeLecturas';
import {
  alTerminar,
  avisaEseDia,
  avisosDeLectura,
  lecturasDelDia,
  lecturasParaElDia,
  lecturasPorLibro,
  lecturasPorMes,
  librosQueTermina,
  loQueLlevas,
  recorridoDe,
  semanaDesde,
} from '../use-cases/recorrido';
import {
  diaDePrueba,
  inscripcionDePrueba,
  planPropioDePrueba,
  RUT_Y_JUDAS,
} from './planesDePrueba';

/** Un miércoles. */
const HOY = '2026-12-30';
const aMediodia = (dia: string): string => new Date(`${dia}T12:00:00`).toISOString();

const recorrer = (
  extra: Partial<Inscripcion>,
  dias: readonly DiaCompletado[] = [],
  hoy = HOY,
  total = 5,
) => recorridoDe({ inscripcion: inscripcionDePrueba(extra), total, dias, hoy });

describe('por dónde se va', () => {
  it('lo leído, en el día en que se leyó, y lo que queda, desde hoy', () => {
    const recorrido = recorrer({ diaActual: 3 }, [
      diaDePrueba(1, aMediodia('2026-12-01')),
      diaDePrueba(2, aMediodia('2026-12-02')),
    ]);
    expect(recorrido.enSuDia).toEqual([
      { numero: 1, dia: '2026-12-01', leida: true },
      { numero: 2, dia: '2026-12-02', leida: true },
      { numero: 3, dia: '2026-12-30', leida: false },
      { numero: 4, dia: '2026-12-31', leida: false },
      { numero: 5, dia: '2027-01-01', leida: false },
    ]);
    expect(recorrido).toMatchObject({ actual: 3, leidoHoy: false, termina: '2027-01-01' });
  });

  it('un mes sin abrirlo no deja ni una lectura en el pasado', () => {
    const recorrido = recorrer({ diaActual: 2 }, [diaDePrueba(1, aMediodia('2026-11-20'))]);
    for (let dia = '2026-11-21'; dia < HOY; dia = moverDia(dia, 1)) {
      expect(lecturasDelDia(recorrido, dia)).toEqual([]);
    }
  });

  it('leída la de hoy, la siguiente es mañana, y el día enseña lo leído', () => {
    const recorrido = recorrer({ diaActual: 2 }, [diaDePrueba(1, aMediodia(HOY))]);
    expect(recorrido.leidoHoy).toBe(true);
    expect(lecturasDelDia(recorrido, HOY)).toEqual([{ numero: 1, dia: HOY, leida: true }]);
    expect(recorrido.calendario[0]).toEqual({ numero: 2, dia: '2026-12-31' });
  });

  it('quien se adelanta ve las dos en hoy', () => {
    const recorrido = recorrer({ diaActual: 3 }, [
      diaDePrueba(1, aMediodia(HOY)),
      diaDePrueba(2, aMediodia(HOY)),
    ]);
    expect(lecturasDelDia(recorrido, HOY).map(({ numero }) => numero)).toEqual([1, 2]);
  });

  it('lo que se dejó a medias no cuenta como leído', () => {
    const recorrido = recorrer({}, [diaDePrueba(1, null, { hechos: ['RUT 1'] })]);
    expect(recorrido.leidas.size).toBe(0);
    expect([...recorrido.aMedias]).toEqual([1]);
  });

  it('las que ya se leyeron más adelante no vuelven a tocar', () => {
    const recorrido = recorrer({ diaActual: 2 }, [diaDePrueba(4, aMediodia('2026-12-28'))]);
    expect(recorrido.calendario.map(({ numero }) => numero)).toEqual([2, 3, 5]);
  });

  it('terminado no hay nada por delante', () => {
    const recorrido = recorrer({ estado: 'completed', diaActual: 5 }, [
      diaDePrueba(5, aMediodia(HOY)),
    ]);
    expect(recorrido).toMatchObject({ actual: null, calendario: [], termina: null });
  });

  it('los días de la persona mandan, y los descansos del grupo también', () => {
    const propio = planPropioDePrueba({
      dias: [3, 4],
      grupo: {
        id: 'g1',
        empieza: '2026-12-01',
        dias: [1],
        descansos: [{ desde: '2026-12-31', hasta: '2027-01-10' }],
        comparto: false,
      },
    });
    const recorrido = recorrer({ propio });
    expect(recorrido.calendario.slice(0, 2).map(({ dia }) => dia)).toEqual([HOY, '2027-01-13']);
  });

  it('una semana son siete días, cada uno con lo suyo', () => {
    const semana = semanaDesde(
      recorrer({ diaActual: 2 }, [diaDePrueba(1, aMediodia('2026-12-28'))]),
      '2026-12-28',
    );
    expect(
      semana.map(({ dia, lecturas }) => [dia.slice(8), lecturas.map((l) => l.numero)]),
    ).toEqual([
      ['28', [1]],
      ['29', []],
      ['30', [2]],
      ['31', [3]],
      ['01', [4]],
      ['02', [5]],
      ['03', []],
    ]);
  });
});

describe('todas las lecturas', () => {
  it('por libro, en trozos seguidos', () => {
    expect(lecturasPorLibro(planPropioDePrueba())).toEqual([
      { clave: 'RUT', numeros: [1, 2, 3, 4], libros: ['RUT'] },
      { clave: 'JUD', numeros: [5], libros: ['JUD'] },
    ]);
  });

  it('los que se leen enteros dentro de la lectura de otro también se nombran, una vez', () => {
    const lecturas = ['2TI 3-4', 'TIT 1-3|PHM 1|HEB 1', 'HEB 2-4'];
    expect(lecturasPorLibro({ lecturas, orden: 'seguido' })).toEqual([
      { clave: '2TI', numeros: [1], libros: ['2TI'] },
      { clave: 'TIT', numeros: [2], libros: ['TIT', 'PHM'] },
      { clave: 'HEB', numeros: [3], libros: ['HEB'] },
    ]);
  });

  it.each(ORDENES)('en el de toda la Biblia están los sesenta y seis, una vez: %s', (orden) => {
    const lecturas = repartir({ libros: LIBROS_DE.biblia, orden, cuantas: 365 });
    const nombrados = lecturasPorLibro({ lecturas, orden }).flatMap(({ libros }) => libros);
    expect(ponerEnOrden(nombrados)).toEqual(LIBROS_DE.biblia);
    expect(nombrados).toHaveLength(66);
  });

  it('con dos caminos a la vez, la misma lectura está en los dos', () => {
    const lecturas = ['GEN 1-2|MAT 1', 'GEN 3-4|MAT 2', 'EXO 1-2|MRK 1'];
    expect(lecturasPorLibro({ lecturas, orden: 'antiguoYNuevo' })).toEqual([
      { clave: 'GEN', numeros: [1, 2], libros: ['GEN'] },
      { clave: 'EXO', numeros: [3], libros: ['EXO'] },
      { clave: 'MAT', numeros: [1, 2], libros: ['MAT'] },
      { clave: 'MRK', numeros: [3], libros: ['MRK'] },
    ]);
  });

  it('por mes, con las que quedaron atrás en un grupo aparte y al final', () => {
    const recorrido = recorrer({ diaActual: 3 }, [diaDePrueba(1, aMediodia('2026-11-20'))]);
    expect(lecturasPorMes(recorrido)).toEqual([
      { clave: '2026-11', numeros: [1] },
      { clave: '2026-12', numeros: [3, 4] },
      { clave: '2027-01', numeros: [5] },
      { clave: null, numeros: [2] },
    ]);
  });

  it('están todas, una vez, en un plan de un año', () => {
    const lecturas = repartir({ libros: LIBROS_DE.biblia, orden: 'antiguoYNuevo', cuantas: 365 });
    const recorrido = recorrer({ diaActual: 40 }, [], HOY, 365);
    const todas = lecturasPorMes(recorrido).flatMap(({ numeros }) => numeros);
    expect([...todas].sort((a, b) => a - b)).toEqual(lecturas.map((_, i) => i + 1));
    const porLibro = lecturasPorLibro({ lecturas, orden: 'antiguoYNuevo' });
    expect(new Set(porLibro.flatMap(({ numeros }) => numeros)).size).toBe(365);
  });
});

describe('lo que se lleva', () => {
  const cuatro = [1, 2, 3, 4].map((n) => diaDePrueba(n, aMediodia(`2026-12-0${n}`)));

  it('capítulos, lecturas y libros terminados', () => {
    expect(loQueLlevas(RUT_Y_JUDAS, cuatro)).toEqual({
      lecturas: 4,
      capitulos: 4,
      libros: ['RUT'],
    });
    expect(loQueLlevas(RUT_Y_JUDAS, [])).toEqual({ lecturas: 0, capitulos: 0, libros: [] });
  });

  it('un capítulo suelto cuenta como capítulo, y no como lectura', () => {
    const dias = [diaDePrueba(1, null, { hechos: ['GEN 1', 'GEN 2'] })];
    expect(loQueLlevas(['GEN 1-3'], dias)).toEqual({ lecturas: 0, capitulos: 2, libros: [] });
  });

  it('el mismo capítulo dos veces es uno', () => {
    const dias = [diaDePrueba(1, aMediodia(HOY), { hechos: ['RUT 1'] })];
    expect(loQueLlevas(RUT_Y_JUDAS, dias).capitulos).toBe(1);
  });

  it('de una que después se repartió de otra manera, lo que se leyó de verdad', () => {
    const dias = [diaDePrueba(1, aMediodia(HOY), { hechos: ['RUT 1'] })];
    expect(loQueLlevas(['RUT 1-4'], dias)).toEqual({ lecturas: 1, capitulos: 1, libros: [] });
  });

  it('la lectura que acaba un libro lo dice, y las demás no', () => {
    expect(librosQueTermina(RUT_Y_JUDAS, cuatro.slice(0, 3), 4)).toEqual(['RUT']);
    expect(librosQueTermina(RUT_Y_JUDAS, cuatro.slice(0, 2), 3)).toEqual([]);
    expect(librosQueTermina(RUT_Y_JUDAS, cuatro, 5)).toEqual(['JUD']);
    // También si se pregunta después de marcarla.
    expect(librosQueTermina(RUT_Y_JUDAS, cuatro, 4)).toEqual(['RUT']);
  });

  it('leer unos capítulos de un libro no es haberlo leído', () => {
    expect(loQueLlevas(['MAT 26-28'], [diaDePrueba(1, aMediodia(HOY))]).libros).toEqual([]);
  });

  it('al terminar: del primer día al último, y lo que se escribió', () => {
    const escrito = diaDePrueba(2, aMediodia('2026-12-02'), { reflexion: 'Lo de Noemí.' });
    const cerrado = diaDePrueba(3, aMediodia('2026-12-09'), { ilegible: true });
    expect(alTerminar([diaDePrueba(1, aMediodia('2026-12-01')), escrito, cerrado])).toEqual({
      desde: '2026-12-01',
      hasta: '2026-12-09',
      escrito: [escrito, cerrado],
    });
    expect(alTerminar([])).toEqual({ desde: null, hasta: null, escrito: [] });
  });
});

describe('el recordatorio', () => {
  const conAviso = (extra: Partial<Inscripcion> = {}) =>
    inscripcionDePrueba({ aviso: '07:30', dias: [1, 3], ...extra });

  it('lleva la hora y los días, y nada de qué se lee', () => {
    expect(avisosDeLectura([conAviso()], HOY)).toEqual([
      { inscripcionId: 'inscripcion-1', hora: '07:30', dias: [1, 3], desde: null, descansos: [] },
    ]);
  });

  it.each(['paused', 'completed', 'abandoned'] as const)('uno %s no avisa', (estado) => {
    expect(avisosDeLectura([conAviso({ estado })], HOY)).toEqual([]);
  });

  it('sin hora no avisa, y antes de empezar tampoco', () => {
    expect(avisosDeLectura([inscripcionDePrueba()], HOY)).toEqual([]);
    const propio = planPropioDePrueba({ aviso: '07:30', empieza: '2027-01-04' });
    const [aviso] = avisosDeLectura([inscripcionDePrueba({ propio })], HOY);
    if (aviso === undefined) throw new Error('tenía que haber uno');
    expect(aviso.desde).toBe('2027-01-04');
    expect(avisaEseDia(aviso, '2027-01-03')).toBe(false);
    expect(avisaEseDia(aviso, '2027-01-04')).toBe(true);
  });
});

describe('un plan a medida, con la forma de los demás', () => {
  const i18n = inicializarI18n();

  it('su nombre, y un día por lectura con sus pasajes y tres preguntas', () => {
    const hecho = planDesdeLecturas(
      i18n.getFixedT('es'),
      'es',
      inscripcionDePrueba({
        planId: 'suyo',
        propio: planPropioDePrueba({ lecturas: ['GEN 1-2|MAT 1', 'GEN 3'] }),
      }),
    );
    expect(hecho?.plan).toMatchObject({ id: 'suyo', autor: 'user', dias: 2, esDePago: false });
    expect(hecho?.plan.titulo).toBe('Rut y Judas, sin prisa');
    expect(hecho?.dias[0]).toMatchObject({
      numero: 1,
      titulo: 'Génesis 1–2 · Mateo 1',
      lectura: 'GEN 1-2|MAT 1',
      referencias: [
        { libro: 'GEN', capitulo: 1 },
        { libro: 'GEN', capitulo: 2 },
        { libro: 'MAT', capitulo: 1 },
      ],
    });
    expect(hecho?.dias[0]?.preguntas).toHaveLength(3);
  });

  it('uno del catálogo, o que no se puede abrir, no sale de aquí', () => {
    expect(planDesdeLecturas(i18n.getFixedT('es'), 'es', inscripcionDePrueba())).toBeNull();
  });

  describe('junto a los bajados', () => {
    const t = i18n.getFixedT('es');
    const bajado = {
      plan: {
        id: 'plan-1',
        autor: 'qfaith',
        titulo: 'Siete días en calma',
        descripcion: '',
        idioma: 'es',
        dias: 7,
        esDePago: false,
      },
      dias: [],
    } as const;
    const bajados = new Map<string, PlanConDias>([['plan-1', bajado]]);
    const suya = inscripcionDePrueba({ id: 'suya', planId: 'suya', propio: planPropioDePrueba() });

    it('están los dos, y el que no se puede abrir no', () => {
      const cerrada = inscripcionDePrueba({ id: 'x', planId: 'x', esPropio: true, ilegible: true });
      const todos = conLosPropios(t, 'es', bajados, [inscripcionDePrueba(), suya, cerrada]);
      expect([...todos.keys()]).toEqual(['plan-1', 'suya']);
      expect(todos.get('plan-1')).toBe(bajado);
    });

    it('se construye una vez, y otra si cambia el plan o el idioma', () => {
      const pedir = (de: Inscripcion, idioma = 'es') =>
        conLosPropios(i18n.getFixedT(idioma), idioma, new Map(), [de]).get('suya');
      const primero = pedir(suya);
      expect(pedir({ ...suya, diaActual: 3 })).toBe(primero);
      expect(pedir(suya, 'en')?.dias[0]?.titulo).toBe('Ruth 1');
      const otroNombre = planPropioDePrueba({ nombre: 'Otro' });
      expect(pedir({ ...suya, propio: otroNombre })?.plan.titulo).toBe('Otro');
    });
  });
});

describe('las lecturas de un día, para la agenda y para Inicio', () => {
  const t = inicializarI18n().getFixedT('es');
  const plan = (id: string, extra: Partial<Inscripcion>, dias: readonly DiaCompletado[] = []) => {
    const inscripcion = inscripcionDePrueba({ id, planId: id, ...extra });
    const hecho = planDesdeLecturas(t, 'es', inscripcion);
    if (hecho === null) throw new Error('tenía que ser a medida');
    return {
      ...hecho,
      inscripcion,
      recorrido: recorridoDe({ inscripcion, total: hecho.plan.dias, dias, hoy: HOY }),
    };
  };
  const enElDia = (planes: ReturnType<typeof plan>[], dia: string) =>
    lecturasParaElDia(planes, dia).map(({ plan: de, lectura, leida, hora }) => [
      de.titulo,
      lectura.titulo,
      leida,
      hora,
    ]);

  it('de cada plan la suya, con las que tienen hora antes', () => {
    const sinHora = plan('a', { propio: planPropioDePrueba({ nombre: 'Sin hora' }) });
    const temprano = plan(
      'b',
      {
        diaActual: 2,
        propio: planPropioDePrueba({
          nombre: 'Temprano',
          aviso: '07:00',
          lecturas: ['JUD 1', 'RUT 1'],
        }),
      },
      [diaDePrueba(1, aMediodia('2026-12-29'))],
    );
    expect(enElDia([sinHora, temprano], HOY)).toEqual([
      ['Temprano', 'Rut 1', false, '07:00'],
      ['Sin hora', 'Rut 1', false, null],
    ]);
    // De ayer, solo lo que se leyó.
    expect(enElDia([sinHora, temprano], '2026-12-29')).toEqual([
      ['Temprano', 'Judas 1', true, '07:00'],
    ]);
  });

  it('en pausa no espera nadie, pero lo leído sigue en su día', () => {
    const parado = plan(
      'a',
      { diaActual: 2, estado: 'paused', propio: planPropioDePrueba({ nombre: 'Parado' }) },
      [diaDePrueba(1, aMediodia('2026-12-28'))],
    );
    expect(enElDia([parado], HOY)).toEqual([]);
    expect(enElDia([parado], '2026-12-28')).toEqual([['Parado', 'Rut 1', true, null]]);
  });
});
