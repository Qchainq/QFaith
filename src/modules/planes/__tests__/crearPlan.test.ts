// De lo que se elige al plan. Lo que se ve al crear uno y al cambiarlo de ritmo.
import { diaDeLaSemanaDe, moverDia } from '@shared/i18n/calendario';
import { inicializarI18n } from '@shared/i18n';

import type { Plazo } from '../models/calendarioDelPlan';
import { capitulosDe } from '../models/lectura';
import { esquemaPlanPropio, LARGO_DEL_NOMBRE, TODOS_LOS_DIAS } from '../models/planPropio';
import { LIBROS_DE, LIBROS_EN_ORDEN, repartir } from '../models/reparto';
import {
  comienzosDesde,
  elLunesQueViene,
  esquemaFormularioPlan,
  formularioPlanEnBlanco,
  planConEstasLecturas,
  planEnProyecto,
  type FormularioPlan,
} from '../use-cases/crearPlan';
import {
  esNombrePuesto,
  nombreParaElPlan,
  plazoConCalma,
  plazoDeEntrada,
  plazosPara,
  proponer,
  reajustar,
  ritmoDe,
  type ParaReajustar,
} from '../use-cases/proponerPlan';
import { azarCon } from './planesDePrueba';

const i18n = inicializarI18n();
const t = i18n.getFixedT('es');
const HOY = '2026-12-30';
const UN_ANO: Plazo = { clase: 'anos', cuantos: 1 };

const proyecto = (extra: Partial<FormularioPlan>, hoy = HOY) =>
  planEnProyecto(t, 'es', { ...formularioPlanEnBlanco(HOY), ...extra }, hoy);

describe('lo que se propone', () => {
  it('la Biblia en un año: unos tres capítulos, diez minutos, y se acaba el 29 de diciembre', () => {
    const propuesta = proponer({
      libros: LIBROS_DE.biblia,
      orden: 'seguido',
      plazo: UN_ANO,
      dias: TODOS_LOS_DIAS,
      empieza: HOY,
    });
    expect(propuesta).toMatchObject({
      capitulosAlDia: 3,
      termina: '2027-12-29',
      sobraTiempo: false,
      conEstosDias: null,
    });
    expect(propuesta?.minutosAlDia).toBeGreaterThanOrEqual(8);
    expect(propuesta?.minutosAlDia).toBeLessThanOrEqual(12);
    expect(propuesta?.lecturas).toHaveLength(365);
  });

  it('leyendo de lunes a viernes acaba dentro del año, con lecturas más largas', () => {
    const propuesta = proponer({
      libros: LIBROS_DE.biblia,
      orden: 'seguido',
      plazo: UN_ANO,
      dias: [1, 2, 3, 4, 5],
      empieza: HOY,
    });
    expect(propuesta?.lecturas).toHaveLength(261);
    expect(propuesta?.termina).toBe('2027-12-29');
  });

  it('un ritmo dice hasta cuándo: tres capítulos al día', () => {
    const propuesta = proponer({
      libros: LIBROS_DE.nuevo,
      orden: 'seguido',
      plazo: { clase: 'alDia', capitulos: 3 },
      dias: TODOS_LOS_DIAS,
      empieza: HOY,
    });
    expect(propuesta?.lecturas).toHaveLength(87);
    expect(propuesta?.termina).toBe(moverDia(HOY, 86));
  });

  it('si se pide más tiempo del que da, se dice, y con qué días lo llenaría', () => {
    const propuesta = proponer({
      libros: LIBROS_DE.nuevo,
      orden: 'seguido',
      plazo: UN_ANO,
      dias: TODOS_LOS_DIAS,
      empieza: HOY,
    });
    // El Nuevo son 260 capítulos: uno cada día laborable llena el año.
    expect(propuesta).toMatchObject({ sobraTiempo: true, conEstosDias: [1, 2, 3, 4, 5] });
    expect(propuesta?.lecturas).toHaveLength(260);
  });

  it('por un día de menos no se dice que sobre tiempo', () => {
    // Los cuatro Evangelios son 89 capítulos.
    const propuesta = proponer({
      libros: LIBROS_DE.evangelios,
      orden: 'seguido',
      plazo: { clase: 'dias', cuantos: 90 },
      dias: TODOS_LOS_DIAS,
      empieza: HOY,
    });
    expect(propuesta?.lecturas).toHaveLength(89);
    expect(propuesta?.sobraTiempo).toBe(false);
  });

  it('si unos días toca uno y otros dos, no dice «un capítulo»', () => {
    const conUn = (plazo: Plazo) =>
      proponer({
        libros: LIBROS_DE.nuevo,
        orden: 'seguido',
        plazo,
        dias: TODOS_LOS_DIAS,
        empieza: HOY,
      });
    expect(conUn({ clase: 'meses', cuantos: 6 })).toMatchObject({
      capitulosAlDia: 1,
      unoODos: true,
    });
    expect(conUn({ clase: 'alDia', capitulos: 1 })).toMatchObject({
      capitulosAlDia: 1,
      unoODos: false,
    });
    expect(conUn({ clase: 'dias', cuantos: 90 })).toMatchObject({
      capitulosAlDia: 3,
      unoODos: false,
    });
  });

  it('cuando pide más de una hora se dice, y en cuánto se leería con calma', () => {
    const biblia = { tipo: 'biblia', libros: LIBROS_DE.biblia } as const;
    const comun = { orden: 'seguido', dias: TODOS_LOS_DIAS, empieza: HOY } as const;
    const enUnMes = proyecto({ tipo: 'biblia', plazo: { clase: 'dias', cuantos: 30 } });
    expect(enUnMes?.propuesta.esMucho).toBe(true);
    expect(enUnMes?.conCalma).toEqual(UN_ANO);
    expect(plazoConCalma(biblia, comun)).toEqual(UN_ANO);
    // Leyendo un día a la semana ni en un año: se ofrece el siguiente que sí.
    expect(plazoConCalma(biblia, { ...comun, dias: [7] })).toEqual({ clase: 'anos', cuantos: 2 });
    expect(proyecto({ tipo: 'biblia' })).toMatchObject({
      propuesta: { esMucho: false },
      conCalma: null,
    });
  });

  it('cuando ningún día de la semana lo arregla, no se inventa', () => {
    const propuesta = proponer({
      libros: ['JUD'],
      orden: 'seguido',
      plazo: UN_ANO,
      dias: TODOS_LOS_DIAS,
      empieza: HOY,
    });
    expect(propuesta).toMatchObject({
      sobraTiempo: true,
      conEstosDias: null,
      lecturas: ['JUD 1'],
      termina: HOY,
    });
  });

  it('sin libros, sin días o acabando antes de empezar no hay plan', () => {
    const pedido = {
      libros: ['RUT'],
      orden: 'seguido',
      plazo: UN_ANO,
      dias: TODOS_LOS_DIAS,
      empieza: HOY,
    } as const;
    expect(proponer({ ...pedido, libros: [] })).toBeNull();
    expect(proponer({ ...pedido, dias: [] })).toBeNull();
    expect(proponer({ ...pedido, plazo: { clase: 'hasta', dia: '2026-12-29' } })).toBeNull();
  });

  it('lo que se dice que acaba es lo que acaba, en cien planes al azar', () => {
    const azar = azarCon(99);
    for (let i = 0; i < 100; i += 1) {
      const empieza = moverDia(HOY, azar.entero(0, 400));
      const dias = azar.algunas(TODOS_LOS_DIAS);
      const hasta = moverDia(empieza, azar.entero(0, 900));
      const propuesta = proponer({
        libros: azar.algunas(LIBROS_EN_ORDEN),
        orden: azar.deEntre(['seguido', 'antiguoYNuevo', 'conSalmos'] as const),
        plazo: { clase: 'hasta', dia: hasta },
        dias,
        empieza,
      });
      if (propuesta === null) throw new Error('tenía que haber una');
      expect(dias).toContain(diaDeLaSemanaDe(propuesta.termina));
      expect(propuesta.termina >= empieza).toBe(true);
      // No se pasa de la fecha, salvo que antes de ella no haya ni un día en que leer.
      if (propuesta.lecturas.length > 1) expect(propuesta.termina <= hasta).toBe(true);
    }
  });
});

describe('las fichas de tiempo', () => {
  it.each([
    ['biblia', [1, 2, 3], 'anos'],
    ['evangelios', [30, 60, 90], 'dias'],
  ] as const)('%s', (tipo, cuantos, clase) => {
    expect(plazosPara({ tipo, libros: LIBROS_DE[tipo] })).toEqual(
      cuantos.map((c) => ({ clase, cuantos: c })),
    );
  });

  it('un libro corto se ofrece en semanas', () => {
    expect(plazosPara({ tipo: 'libros', libros: ['MRK'] })[0]).toEqual({
      clase: 'semanas',
      cuantos: 1,
    });
  });

  it('todo lo que se puede elegir tiene al menos una, y todas caben', () => {
    const azar = azarCon(5);
    const elecciones = [
      ...LIBROS_EN_ORDEN.map((libro) => [libro]),
      ...Array.from({ length: 60 }, () => azar.algunas(LIBROS_EN_ORDEN)),
    ];
    for (const libros of elecciones) {
      const eleccion = { tipo: 'libros', libros } as const;
      const plazos = plazosPara(eleccion);
      expect(plazos.length).toBeGreaterThan(0);
      expect(plazos.length).toBeLessThanOrEqual(3);
      expect(plazos).toContainEqual(plazoDeEntrada(eleccion));
      for (const plazo of plazos) {
        const propuesta = proponer({
          libros,
          orden: 'seguido',
          plazo,
          dias: TODOS_LOS_DIAS,
          empieza: HOY,
        });
        expect(propuesta?.sobraTiempo).toBe(false);
        // Ninguna ficha propone una paliza: quien quiera correr lo pone en «Otro».
        expect(propuesta?.minutosAlDia).toBeLessThanOrEqual(30);
      }
    }
    expect(plazosPara({ tipo: 'libros', libros: [] })).toEqual([]);
  });
});

describe('el nombre que se pone solo', () => {
  it.each([
    ['nuevo', { clase: 'meses', cuantos: 6 }, 'Nuevo Testamento en 6 meses'],
    ['biblia', { clase: 'anos', cuantos: 1 }, 'Toda la Biblia en 1 año'],
    ['evangelios', { clase: 'dias', cuantos: 30 }, 'Los cuatro Evangelios en 30 días'],
    ['biblia', { clase: 'alDia', capitulos: 3 }, 'Toda la Biblia'],
  ] as const)('%s', (tipo, plazo, nombre) => {
    expect(nombreParaElPlan(t, 'es', { tipo, libros: LIBROS_DE[tipo] }, plazo)).toBe(nombre);
  });

  it('si se va a acabar antes, no promete el tiempo que se pidió', () => {
    expect(proyecto({ tipo: 'nuevo', plazo: UN_ANO })?.plan.nombre).toBe('Nuevo Testamento');
    // Leyendo de lunes a viernes sí dura el año.
    expect(proyecto({ tipo: 'nuevo', plazo: UN_ANO, dias: [1, 2, 3, 4, 5] })?.plan.nombre).toBe(
      'Nuevo Testamento en 1 año',
    );
  });

  it('se reconoce entre los demás, también con un número en lo que se lee', () => {
    const nuevo = { tipo: 'nuevo', libros: LIBROS_DE.nuevo } as const;
    const deJuan = { tipo: 'libros', libros: ['1JN'] } as const;
    const es = (eleccion: typeof nuevo | typeof deJuan, nombre: string) =>
      esNombrePuesto(t, 'es', eleccion, nombre);
    expect(es(nuevo, 'Nuevo Testamento')).toBe(true);
    expect(es(nuevo, 'Nuevo Testamento en 90 días')).toBe(true);
    expect(es(nuevo, 'Nuevo Testamento en familia')).toBe(false);
    expect(es(nuevo, 'Con mi madre, 90 días')).toBe(false);
    expect(es(deJuan, '1 Juan')).toBe(true);
    expect(es(deJuan, '1 Juan en 2 semanas')).toBe(true);
    expect(es(deJuan, '1 Juan, despacio')).toBe(false);
  });

  it('con pocos libros los nombra, y con muchos los cuenta', () => {
    const nombre = (libros: readonly string[]) =>
      nombreParaElPlan(t, 'es', { tipo: 'libros', libros }, { clase: 'semanas', cuantos: 4 });
    expect(nombre(['RUT', 'EST'])).toBe('Rut y Ester en 4 semanas');
    expect(nombre(LIBROS_EN_ORDEN.slice(0, 5))).toBe('5 libros de la Biblia en 4 semanas');
  });
});

describe('el formulario', () => {
  it('sin elegir qué leer todavía no hay plan', () => {
    expect(proyecto({})).toBeNull();
    expect(proyecto({ tipo: 'libros' })).toBeNull();
  });

  it('con un solo toque ya hay uno entero, listo para empezar', () => {
    const hecho = proyecto({ tipo: 'biblia' });
    expect(hecho?.plan).toMatchObject({
      nombre: 'Toda la Biblia en 1 año',
      orden: 'seguido',
      dias: TODOS_LOS_DIAS,
      empieza: HOY,
      aviso: null,
      grupo: null,
    });
    expect(esquemaPlanPropio.safeParse(hecho?.plan).success).toBe(true);
  });

  it('un nombre escrito a mano manda, y cabe aunque sea largo y lleve emojis', () => {
    expect(proyecto({ tipo: 'nuevo', nombre: '  Con mi madre ' })?.plan.nombre).toBe(
      'Con mi madre',
    );
    expect(proyecto({ tipo: 'nuevo', nombre: '   ' })?.plan.nombre).toMatch(/^Nuevo Testamento/);
    const largo = proyecto({ tipo: 'nuevo', nombre: `a${'🌿'.repeat(60)}` })?.plan.nombre ?? '';
    expect(largo.length).toBeLessThanOrEqual(LARGO_DEL_NOMBRE);
    // Ninguno partido por la mitad.
    expect(largo).toBe(`a${'🌿'.repeat(39)}`);
  });

  it('uno que se dejó a medias la semana pasada empieza hoy', () => {
    const despues = moverDia(HOY, 7);
    expect(proyecto({ tipo: 'nuevo' }, despues)?.plan.empieza).toBe(despues);
  });

  it('un orden que ya no tiene sentido con lo elegido no se queda puesto', () => {
    const hecho = proyecto({ tipo: 'nuevo', orden: 'conSalmos' });
    expect(hecho?.plan.orden).toBe('seguido');
  });

  it('a medias se puede guardar como borrador y volver', () => {
    for (const extra of [
      {},
      { tipo: 'libros', libros: ['RUT'] },
      { plazo: { clase: 'hasta', dia: '2027-04-04' } },
    ] as const) {
      const formulario = { ...formularioPlanEnBlanco(HOY), ...extra };
      expect(esquemaFormularioPlan.parse(JSON.parse(JSON.stringify(formulario)))).toEqual(
        formulario,
      );
    }
  });
});

describe('cuándo se empieza', () => {
  it('un miércoles, cuatro posibilidades', () => {
    expect(comienzosDesde('2026-12-16')).toEqual([
      { cual: 'hoy', dia: '2026-12-16' },
      { cual: 'manana', dia: '2026-12-17' },
      { cual: 'lunes', dia: '2026-12-21' },
      { cual: 'dia1', dia: '2027-01-01' },
    ]);
  });

  it('si dos son el mismo día, uno solo', () => {
    // Un domingo, mañana es lunes. El 31, mañana es día 1.
    expect(comienzosDesde('2026-12-20').map(({ cual }) => cual)).toEqual(['hoy', 'manana', 'dia1']);
    // Con más gente se da tiempo a que se unan, también si hoy ya es lunes.
    expect(elLunesQueViene('2026-12-20')).toBe('2026-12-21');
    expect(elLunesQueViene('2026-12-21')).toBe('2026-12-28');
    expect(comienzosDesde('2026-12-31').map(({ cual }) => cual)).toEqual([
      'hoy',
      'manana',
      'lunes',
    ]);
  });
});

describe('cambiar de ritmo a mitad', () => {
  const lecturas = repartir({ libros: ['GEN', 'EXO'], orden: 'seguido', cuantas: 30 });
  const plan = (extra: Partial<ParaReajustar> = {}): ParaReajustar => ({
    lecturas,
    orden: 'seguido',
    dias: TODOS_LOS_DIAS,
    diaActual: 11,
    conAlgo: Array.from({ length: 10 }, (_, i) => i + 1),
    leidas: new Set(Array.from({ length: 10 }, (_, i) => i + 1)),
    hoy: HOY,
    leidoHoy: false,
    ...extra,
  });

  it('acabar para una fecha reparte lo que queda, y lo leído no se mueve', () => {
    const nueva = reajustar(plan(), { clase: 'hasta', dia: moverDia(HOY, 39) });
    expect(nueva?.lecturas.slice(0, 10)).toEqual(lecturas.slice(0, 10));
    expect(nueva?.lecturas).toHaveLength(50);
    expect(nueva?.termina).toBe(moverDia(HOY, 39));
    expect(nueva?.lecturas.flatMap(capitulosDe)).toEqual(lecturas.flatMap(capitulosDe));
  });

  it('más deprisa: más capítulos al día y antes se acaba', () => {
    const nueva = reajustar(plan(), {
      clase: 'alDia',
      capitulos: ritmoDe(lecturas.slice(10)) + 1,
    });
    expect(nueva?.lecturas.length).toBeLessThan(30);
    expect((nueva?.termina ?? '') < moverDia(HOY, 19)).toBe(true);
  });

  it('una lectura de más adelante con algo escrito se queda como está, y lo de en medio', () => {
    const nueva = reajustar(plan({ conAlgo: [1, 2, 14] }), { clase: 'alDia', capitulos: 1 });
    expect(nueva?.lecturas.slice(0, 14)).toEqual(lecturas.slice(0, 14));
    expect(nueva?.lecturas[14]).not.toBe(lecturas[14]);
  });

  it('las de en medio que faltan por leer también gastan sus días', () => {
    const hasta = moverDia(HOY, 19);
    const nueva = reajustar(plan({ conAlgo: [14] }), { clase: 'hasta', dia: hasta });
    expect(nueva?.termina).toBe(hasta);
  });

  it('si hoy ya se ha leído, se cuenta desde mañana', () => {
    const hasta = moverDia(HOY, 5);
    const nueva = reajustar(plan({ leidoHoy: true }), { clase: 'hasta', dia: hasta });
    expect(nueva?.lecturas).toHaveLength(15);
    expect(nueva?.termina).toBe(hasta);
  });

  it('en la última no queda nada que cambiar', () => {
    expect(reajustar(plan({ diaActual: 30, conAlgo: [30] }), UN_ANO)).toBeNull();
  });

  it('con mucho más tiempo, un capítulo cada día, y se dice que sobra', () => {
    const nueva = reajustar(plan(), { clase: 'anos', cuantos: 2 });
    expect(nueva).toMatchObject({ capitulosAlDia: 1, sobraTiempo: true });
  });
});

it('un plan con las lecturas de un grupo sabe qué se lee sin que nadie lo diga', () => {
  const lecturas = repartir({ libros: LIBROS_DE.nuevo, orden: 'seguido', cuantas: 90 });
  const grupo = { id: 'g1', empieza: HOY, dias: [1, 2, 3], descansos: [], comparto: false };
  const plan = planConEstasLecturas({ nombre: ' Con los jóvenes ', lecturas, empieza: HOY, grupo });
  expect(plan).toMatchObject({
    nombre: 'Con los jóvenes',
    que: { tipo: 'nuevo' },
    dias: [1, 2, 3],
    aviso: null,
    grupo,
  });
  expect(esquemaPlanPropio.safeParse(plan).success).toBe(true);
});
