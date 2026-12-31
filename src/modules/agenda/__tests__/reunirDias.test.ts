import type { Habito } from '@modules/habitos/models/habito';
import type { Evento } from '@modules/iglesia/models/iglesia';
import type { Peticion } from '@modules/oracion/models/peticion';
import {
  diaDePrueba,
  inscripcionDePrueba,
  planPropioDePrueba,
} from '@modules/planes/__tests__/planesDePrueba';
import type { DiaCompletado, Inscripcion } from '@modules/planes/models/plan';
import type { PlanPropio } from '@modules/planes/models/planPropio';
import { planDesdeLecturas } from '@modules/planes/use-cases/planDesdeLecturas';
import { recorridoDe, type PlanConRecorrido } from '@modules/planes/use-cases/recorrido';
import { claveDePaso } from '@modules/predicaciones/models/clave';
import { tallerVacio, type Predicacion } from '@modules/predicaciones/models/predicacion';
import type { AccionSermon } from '@modules/sermones/models/sermon';
import { inicializarI18n } from '@shared/i18n';

import type { Apunte } from '../models/apunte';
import type { Encuentro } from '../models/encuentro';
import { claveDe, type Renglon } from '../models/renglon';
import { loSiguiente, reunirDias, reunirTareas, type LoQueHay } from '../use-cases/reunirDias';
import { CADA_SEMANA, CITA, TAREA } from './enMemoria';

// Martes.
const HOY = '2026-12-29';

const apunte = (mas: Partial<Apunte> = {}): Apunte => ({
  ...CITA,
  id: 'a1',
  fecha: HOY,
  saltadas: [],
  hechas: [],
  completadaEn: null,
  creadoEn: '2026-12-01T00:00:00.000Z',
  actualizadoEn: '2026-12-01T00:00:00.000Z',
  ...mas,
});
const tarea = (mas: Partial<Apunte> = {}): Apunte => apunte({ ...TAREA, ...mas });

const habito = (mas: Partial<Habito> = {}): Habito => ({
  id: 'h1',
  titulo: 'Leer un salmo',
  descripcion: '',
  categoria: null,
  frecuencia: 'daily',
  configuracion: { dias: [] },
  fechaInicio: '2026-12-01',
  fechaFin: null,
  recordatorioActivo: true,
  horaRecordatorio: '07:00',
  activo: true,
  creadoEn: '2026-12-01T00:00:00.000Z',
  actualizadoEn: '2026-12-01T00:00:00.000Z',
  ...mas,
});

const peticion = (mas: Partial<Peticion> = {}): Peticion => ({
  id: 'p1',
  titulo: 'Por Rosa',
  detalle: '',
  personas: [],
  pasajes: [],
  aviso: { hora: '21:30', dias: [], fecha: null },
  estado: 'active',
  categoria: null,
  respondidaEn: null,
  archivadaEn: null,
  creadaEn: '2026-12-01T12:00:00.000Z',
  actualizadaEn: '2026-12-01T12:00:00.000Z',
  ...mas,
});

const accion = (mas: Partial<AccionSermon> = {}): AccionSermon => ({
  id: 's1',
  notaId: null,
  texto: 'Escribir a un amigo',
  fechaLimite: HOY,
  completadaEn: null,
  aviso: null,
  ...mas,
});

// En Bogotá son las 19:00 del martes.
const evento = (mas: Partial<Evento> = {}): Evento => ({
  id: 'e1',
  iglesiaId: 'i1',
  grupo: null,
  titulo: 'Culto de oración',
  descripcion: null,
  lugar: 'Salón 2',
  comienzaEn: '2026-12-30T00:00:00.000Z',
  terminaEn: null,
  aforo: null,
  plazasLibres: null,
  requiereInscripcion: false,
  estado: 'scheduled',
  inscrito: false,
  ...mas,
});

const entre = (hay: Partial<LoQueHay>, desde = HOY, hasta = desde) =>
  reunirDias({ apuntes: [], ...hay }, { desde, hasta, hoy: HOY });
const enUnDia = (hay: Partial<LoQueHay>, dia = HOY): readonly Renglon[] =>
  entre(hay, dia).get(dia) ?? [];
const titulos = (renglones: readonly Renglon[]) => renglones.map(({ titulo }) => titulo);

describe('un día', () => {
  it('junta lo de todas partes, por hora', () => {
    const dia = enUnDia({
      apuntes: [
        apunte({ hora: '10:30', titulo: 'Café' }),
        apunte({ id: 'a2', hora: null, titulo: 'Aniversario' }),
        tarea({ id: 'a3', fecha: HOY, titulo: 'Comprar' }),
        tarea({ id: 'a4', fecha: HOY, hora: '12:00', titulo: 'Llamar' }),
      ],
      habitos: [habito()],
      cumplidos: new Map([['h1', []]]),
      peticiones: [peticion()],
      acciones: [accion()],
      eventos: [evento()],
    });
    expect(dia.map(({ de, hora, titulo }) => [de, hora, titulo])).toEqual([
      // Lo que ocupa el día entero va antes que nada…
      ['cita', null, 'Aniversario'],
      ['habito', '07:00', 'Leer un salmo'],
      ['cita', '10:30', 'Café'],
      ['tarea', '12:00', 'Llamar'],
      ['iglesia', '19:00', 'Culto de oración'],
      ['oracion', '21:30', 'Por Rosa'],
      // …y lo que se hace cuando se pueda, después.
      ['tarea', null, 'Comprar'],
      ['sermon', null, 'Escribir a un amigo'],
    ]);
    expect(new Set(dia.map(claveDe)).size).toBe(dia.length);
  });

  it('dice qué se marca, y qué no', () => {
    const dia = enUnDia({
      apuntes: [
        apunte(),
        tarea({ id: 'a2', fecha: HOY, completadaEn: '2026-12-29T10:00:00.000Z' }),
      ],
      habitos: [habito()],
      cumplidos: new Map([['h1', [HOY]]]),
      peticiones: [peticion()],
      acciones: [accion()],
      eventos: [evento()],
    });
    expect(Object.fromEntries(dia.map(({ de, hecho }) => [de, hecho]))).toEqual({
      cita: null,
      tarea: true,
      habito: true,
      oracion: null,
      sermon: false,
      iglesia: null,
    });
  });

  it('sin nada, no está', () => {
    expect(entre({ apuntes: [apunte({ fecha: '2027-01-01' })] }).size).toBe(0);
  });
});

describe('los puntos de una cita', () => {
  const punto = (id: string, hecho = false) => ({ id, texto: `Punto ${id}`, hecho });
  const encuentro = (dia: string, mas: Partial<Encuentro> = {}): Encuentro => ({
    id: `e-${dia}`,
    apunteId: 'a1',
    dia,
    titulo: 'Reunión',
    personas: [],
    puntos: [punto('1'), punto('2'), punto('3', true)],
    notas: '',
    creadoEn: '2026-12-01T00:00:00.000Z',
    actualizadoEn: '2026-12-01T00:00:00.000Z',
    ...mas,
  });
  const reunion = apunte({ fecha: '2026-12-22', repeticion: { ...CADA_SEMANA, dias: [2] } });
  const enSuDia = (dia: string, encuentros: readonly Encuentro[]) =>
    enUnDia({ apuntes: [reunion], encuentros }, dia).map(({ porTratar }) => porTratar);

  it('dice cuántos quedan, cada vez los suyos', () => {
    const encuentros = [encuentro(HOY), encuentro('2027-01-05', { puntos: [punto('4')] })];
    expect(enSuDia(HOY, encuentros)).toEqual([2]);
    expect(enSuDia('2027-01-05', encuentros)).toEqual([1]);
    expect(enSuDia('2027-01-12', encuentros)).toEqual([undefined]);
  });

  it('con todo tratado, o cuando ya pasó, no dice nada', () => {
    expect(enSuDia(HOY, [encuentro(HOY, { puntos: [punto('1', true)] })])).toEqual([undefined]);
    expect(enSuDia('2026-12-22', [encuentro('2026-12-22')])).toEqual([undefined]);
  });

  it('de dos teléfonos, cada punto cuenta una vez', () => {
    const otro = encuentro(HOY, { id: 'e2', puntos: [punto('1', true), punto('2')] });
    expect(enSuDia(HOY, [encuentro(HOY), otro])).toEqual([1]);
  });
});

it('lo que tiene otra persona no está en el día de quien se lo encargó', () => {
  expect(enUnDia({ apuntes: [tarea({ fecha: HOY, encargadaA: 'Marta' })] })).toEqual([]);
});

describe('lo que se repite', () => {
  const martes = tarea({
    fecha: '2026-12-22',
    repeticion: { ...CADA_SEMANA },
    saltadas: ['2027-01-05'],
    hechas: ['2026-12-22'],
  });

  it('cae en cada uno de sus días, y cada vez se marca aparte', () => {
    const dias = entre({ apuntes: [martes] }, '2026-12-20', '2027-01-20');
    expect([...dias].map(([dia, [uno]]) => [dia, uno?.dia, uno?.hecho])).toEqual([
      ['2026-12-22', '2026-12-22', true],
      ['2026-12-29', '2026-12-29', false],
      ['2027-01-12', '2027-01-12', false],
      ['2027-01-19', '2027-01-19', false],
    ]);
  });
});

describe('lo que dura varios días', () => {
  const retiro = apunte({
    fecha: '2026-12-28',
    hora: '18:00',
    fechaFin: '2026-12-30',
    horaFin: '12:00',
  });

  it('está en todos, y dice cuál es', () => {
    const dias = entre({ apuntes: [retiro] }, '2026-12-27', '2026-12-31');
    expect([...dias].map(([dia, [uno]]) => [dia, uno?.hora, uno?.horaFin, uno?.tramo])).toEqual([
      ['2026-12-28', '18:00', null, { cual: 1, de: 3 }],
      ['2026-12-29', null, null, { cual: 2, de: 3 }],
      ['2026-12-30', null, '12:00', { cual: 3, de: 3 }],
    ]);
  });

  it('se ve aunque empezara antes de lo que se mira, y se sabe cuándo empezó', () => {
    expect(enUnDia({ apuntes: [retiro] })).toMatchObject([{ dia: '2026-12-28' }]);
  });

  it('una noche no es cosa de dos días', () => {
    const vigilia = apunte({ hora: '22:00', fechaFin: '2026-12-30', horaFin: '02:00' });
    const dias = entre({ apuntes: [vigilia] }, HOY, '2026-12-31');
    expect([...dias.keys()]).toEqual([HOY]);
    expect(dias.get(HOY)).toMatchObject([{ hora: '22:00', horaFin: '02:00', tramo: null }]);
  });
});

describe('los hábitos', () => {
  const cumplidos = new Map([['h1', ['2026-12-27']]]);

  it('de lo que ya pasó, solo lo que se hizo', () => {
    const dias = entre({ habitos: [habito()], cumplidos }, '2026-12-26', '2026-12-30');
    expect([...dias].map(([dia, [uno]]) => [dia, uno?.hecho])).toEqual([
      ['2026-12-27', true],
      [HOY, false],
      // Mañana todavía no se puede marcar.
      ['2026-12-30', null],
    ]);
  });

  it('uno en pausa ya no toca, y los días que se hizo siguen ahí', () => {
    const enPausa = habito({ activo: false });
    const dias = entre({ habitos: [enPausa], cumplidos }, '2026-12-26', '2026-12-30');
    expect([...dias].map(([dia, [uno]]) => [dia, uno?.hecho])).toEqual([['2026-12-27', true]]);
  });

  it('hasta saber si está hecho no sale', () => {
    expect(enUnDia({ habitos: [habito()] })).toEqual([]);
  });

  it('sin recordatorio no tiene hora', () => {
    const suelto = habito({ recordatorioActivo: false });
    expect(enUnDia({ habitos: [suelto], cumplidos })).toMatchObject([{ hora: null }]);
  });
});

describe('lo que toca leer', () => {
  // De lunes a viernes, un capítulo cada día. Ayer se leyó Rut 1.
  const plan = (
    propio: Partial<PlanPropio> = {},
    suya: Partial<Inscripcion> = {},
    leidos: readonly DiaCompletado[] = [diaDePrueba(1, '2026-12-28T12:00:00.000Z')],
  ): PlanConRecorrido => {
    const inscripcion = inscripcionDePrueba({
      planId: 'plan-1',
      diaActual: 2,
      propio: planPropioDePrueba({
        empieza: '2026-12-28',
        dias: [1, 2, 3, 4, 5],
        aviso: '06:30',
        ...propio,
      }),
      ...suya,
    });
    const elPlan = planDesdeLecturas(inicializarI18n().t, 'es', inscripcion)!;
    return {
      ...elPlan,
      inscripcion,
      recorrido: recorridoDe({ inscripcion, total: elPlan.dias.length, dias: leidos, hoy: HOY }),
    };
  };
  const loDeCadaDia = (planes: readonly PlanConRecorrido[]) =>
    [...entre({ planes }, '2026-12-26', '2027-01-04')].map(([dia, [uno]]) => [
      dia,
      uno?.titulo,
      uno?.hecho,
    ]);

  it('está en su día, con su hora y de qué plan es, y al tocarlo se sabe cuál abrir', () => {
    expect(enUnDia({ planes: [plan()] })).toMatchObject([
      {
        de: 'lectura',
        id: 'inscripcion-1:2',
        titulo: 'Rut 2',
        deQue: 'Rut y Judas, sin prisa',
        hora: '06:30',
        hecho: false,
        deCadaDia: false,
      },
    ]);
  });

  it('va entre lo demás por su hora, y sin ella, con lo que se hace cuando se pueda', () => {
    const conHabito = { habitos: [habito()], cumplidos: new Map([['h1', []]]) };
    expect(titulos(enUnDia({ ...conHabito, planes: [plan()] }))).toEqual([
      'Rut 2',
      'Leer un salmo',
    ]);
    expect(titulos(enUnDia({ ...conHabito, planes: [plan({ aviso: null })] }))).toEqual([
      'Leer un salmo',
      'Rut 2',
    ]);
  });

  it('de los días que ya pasaron solo sale lo que se leyó, y lo de mañana no se marca', () => {
    expect(loDeCadaDia([plan()])).toEqual([
      ['2026-12-28', 'Rut 1', true],
      [HOY, 'Rut 2', false],
      ['2026-12-30', 'Rut 3', null],
      ['2026-12-31', 'Rut 4', null],
      // El fin de semana no lee: su viernes es el primero de enero.
      ['2027-01-01', 'Judas 1', null],
    ]);
  });

  it('lo leído hoy sigue en el día, hecho, y lo que viene no se adelanta solo', () => {
    const leidos = [
      diaDePrueba(1, '2026-12-28T12:00:00.000Z'),
      diaDePrueba(2, '2026-12-29T12:00:00.000Z'),
    ];
    expect(loDeCadaDia([plan({}, { diaActual: 3 }, leidos)]).slice(1, 3)).toEqual([
      [HOY, 'Rut 2', true],
      ['2026-12-30', 'Rut 3', null],
    ]);
  });

  it('leídas varias el mismo día, van como en el plan y no por orden alfabético', () => {
    const leidos = [1, 2, 3, 4, 5].map((cual) => diaDePrueba(cual, '2026-12-29T12:00:00.000Z'));
    const acabado = plan({ aviso: null }, { estado: 'completed', diaActual: 5 }, leidos);
    expect(titulos(enUnDia({ planes: [acabado] }))).toEqual([
      'Rut 1',
      'Rut 2',
      'Rut 3',
      'Rut 4',
      'Judas 1',
    ]);
  });

  it('en pausa no hay nada por delante; lo leído sigue en su día', () => {
    expect(loDeCadaDia([plan({}, { estado: 'paused' })])).toEqual([['2026-12-28', 'Rut 1', true]]);
  });

  it('el que se lee todos los días es de los de cada día, como un hábito', () => {
    const diario = plan({ dias: [1, 2, 3, 4, 5, 6, 7] });
    expect(enUnDia({ planes: [diario] })).toMatchObject([{ deCadaDia: true }]);
  });
});

describe('las oraciones', () => {
  const dias = (mas: Partial<Peticion>) => [
    ...entre({ peticiones: [peticion(mas)] }, '2026-12-26', '2027-01-02').keys(),
  ];

  it('salen los días que se pidió recordarlas, de hoy en adelante', () => {
    expect(dias({})).toEqual([HOY, '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
    expect(dias({ aviso: { hora: '21:30', dias: [4], fecha: null } })).toEqual(['2026-12-31']);
    expect(dias({ aviso: { hora: '21:30', dias: [], fecha: '2027-01-01' } })).toEqual([
      '2027-01-01',
    ]);
  });

  it('las respondidas y las que no avisan, no', () => {
    expect(dias({ estado: 'answered' })).toEqual([]);
    expect(dias({ aviso: null })).toEqual([]);
  });
});

describe('lo de la iglesia que acaba a las doce de la noche', () => {
  // Las doce de la noche en Bogotá son las cinco en Londres.
  it.each([
    ['de siete a doce, solo está en su día', '2026-12-30T00:00', '2026-12-30T05:00', [HOY]],
    ['un día entero es uno', '2026-12-29T05:00', '2026-12-30T05:00', [HOY]],
    [
      'y dos enteros, dos: el tercero ni ha empezado',
      '2026-12-29T05:00',
      '2026-12-31T05:00',
      [HOY, '2026-12-30'],
    ],
    [
      'de una mañana a la medianoche del día siguiente tampoco es una noche',
      '2026-12-29T14:00',
      '2026-12-31T05:00',
      [HOY, '2026-12-30'],
    ],
  ])('%s', (_cual, comienza, termina, dias) => {
    const uno = evento({ comienzaEn: `${comienza}:00.000Z`, terminaEn: `${termina}:00.000Z` });
    const hay = entre({ eventos: [uno] }, HOY, '2027-01-05');
    expect([...hay.keys()]).toEqual(dias);
    expect(hay.get(HOY)).toMatchObject([
      { tramo: dias.length === 1 ? null : { cual: 1, de: dias.length } },
    ]);
  });

  it('y se dice a qué hora acaba', () => {
    const vispera = evento({ terminaEn: '2026-12-30T05:00:00.000Z' });
    expect(enUnDia({ eventos: [vispera] })).toMatchObject([{ hora: '19:00', horaFin: '00:00' }]);
  });
});

describe('los eventos de la iglesia', () => {
  it('están en el día y la hora de aquí', () => {
    expect(enUnDia({ eventos: [evento({ terminaEn: '2026-12-30T02:00:00.000Z' })] })).toMatchObject(
      [{ hora: '19:00', horaFin: '21:00', lugar: 'Salón 2', tramo: null }],
    );
  });

  it('el cancelado sigue en su día, dicho, y no es lo siguiente que toca', () => {
    const [cancelado, ...resto] = enUnDia({ eventos: [evento({ estado: 'cancelled' })] });
    expect(resto).toEqual([]);
    expect(cancelado?.cancelado).toBe(true);
    expect(loSiguiente([cancelado!], '08:00')).toBeNull();
    expect(enUnDia({ eventos: [evento()] })[0]).not.toHaveProperty('cancelado');
  });

  it('una vigilia es de la noche en que empieza, y un campamento, de todos sus días', () => {
    const hay = {
      eventos: [
        evento({ terminaEn: '2026-12-30T07:00:00.000Z' }),
        evento({ id: 'e2', terminaEn: '2027-01-01T17:00:00.000Z' }),
        evento({ id: 'e3', lugar: null, terminaEn: '2026-12-30T00:00:00.000Z' }),
      ],
    };
    const dias = entre(hay, HOY, '2027-01-05');
    expect([...dias].map(([dia, unos]) => [dia, unos.map(({ id }) => id)])).toEqual([
      [HOY, ['e1', 'e2', 'e3']],
      ['2026-12-30', ['e2']],
      ['2026-12-31', ['e2']],
      ['2027-01-01', ['e2']],
    ]);
    expect(dias.get(HOY)?.[2]).toMatchObject({ horaFin: null, lugar: '' });
  });
});

describe('los cumpleaños', () => {
  const rosa = { id: 'rosa', nombre: 'Rosa', cumple: '01-14' };
  const cumples = (personas: LoQueHay['personas'], desde: string, hasta: string) =>
    [...reunirDias({ apuntes: [], personas: personas ?? [] }, { desde, hasta, hoy: HOY })].map(
      ([dia, renglones]) => [dia, ...renglones.map(({ titulo }) => titulo)],
    );

  it('están cada año en su día, sin hora ni nada que marcar', () => {
    const dias = reunirDias(
      { apuntes: [apunte({ fecha: '2027-01-14', hora: null })], personas: [rosa] },
      { desde: '2027-01-14', hasta: '2027-01-14', hoy: HOY },
    );
    expect(dias.get('2027-01-14')?.find(({ de }) => de === 'cumple')).toMatchObject({
      id: 'rosa',
      titulo: 'Rosa',
      hora: null,
      hecho: null,
    });
    expect(cumples([rosa], '2030-01-01', '2030-01-31')).toEqual([['2030-01-14', 'Rosa']]);
  });

  it('el del 29 de febrero cae el 28 donde no lo hay', () => {
    const ines = { ...rosa, cumple: '02-29' };
    expect(cumples([ines], '2027-02-01', '2027-03-31')).toEqual([['2027-02-28', 'Rosa']]);
    expect(cumples([ines], '2028-02-01', '2028-03-31')).toEqual([['2028-02-29', 'Rosa']]);
  });

  it('de quien no se sabe, no', () => {
    expect(cumples([{ ...rosa, cumple: null }], '2027-01-01', '2027-12-31')).toEqual([]);
  });
});

describe('lo que se va a predicar', () => {
  const sembrador: Predicacion = {
    id: 'sembrador',
    titulo: 'El sembrador',
    clase: 'predicacion',
    fecha: '2027-01-10',
    hora: '11:00',
    lugar: 'Salón grande',
    pasajes: [],
    idea: '',
    bosquejo: '',
    pasos: [],
    aviso: null,
    ...tallerVacio(),
    creadoEn: '2026-12-01T00:00:00.000Z',
    actualizadoEn: '2026-12-01T00:00:00.000Z',
  };
  const enEnero = (predicaciones: readonly Predicacion[]) =>
    reunirDias(
      { apuntes: [], predicaciones },
      { desde: '2027-01-01', hasta: '2027-01-31', hoy: HOY },
    );

  it('está en su día, y dice si es una predicación o una enseñanza', () => {
    expect(enEnero([sembrador]).get('2027-01-10')).toMatchObject([
      { de: 'predicacion', titulo: 'El sembrador', hora: '11:00', lugar: 'Salón grande' },
    ]);
    expect(enEnero([{ ...sembrador, clase: 'ensenanza' }]).get('2027-01-10')?.[0]?.de).toBe(
      'ensenanza',
    );
  });

  it('sin día todavía, no sale', () => {
    expect(enEnero([{ ...sembrador, fecha: null }]).size).toBe(0);
  });

  describe('y sus pasos con día', () => {
    const conPasos = (
      fecha: string | null,
      pasos: readonly [string, string | null, boolean][],
    ) => ({
      ...sembrador,
      fecha,
      pasos: pasos.map(([texto, , hecho]) => ({ id: texto, texto, hecho })),
      diasDePasos: pasos.flatMap(([texto, dia]) => (dia === null ? [] : [{ id: texto, dia }])),
    });
    const AYER = '2026-12-28';
    const enCadaDia = (predicacion: Predicacion) =>
      [
        ...reunirDias(
          { apuntes: [], predicaciones: [predicacion] },
          { desde: AYER, hasta: '2027-01-04', hoy: HOY },
        ),
      ].map(([dia, suyos]) => [dia, titulos(suyos)]);

    it('están en el suyo, se marcan y dicen de cuál son', () => {
      const [paso] = enUnDia({
        predicaciones: [conPasos('2027-01-10', [['Repasar', HOY, false]])],
      });
      expect(paso).toMatchObject({
        de: 'paso',
        id: claveDePaso('sembrador', 'Repasar'),
        hora: null,
        hecho: false,
        deQue: 'El sembrador',
      });
    });

    it('de los días que ya pasaron, solo los que se hicieron', () => {
      expect(
        enCadaDia(
          conPasos('2027-01-10', [
            ['Leer', AYER, true],
            ['Estudiar', AYER, false],
            ['Repasar', '2027-01-04', false],
            ['Sin día', null, false],
          ]),
        ),
      ).toEqual([
        [AYER, ['Leer']],
        ['2027-01-04', ['Repasar']],
      ]);
    });

    it('cuando ya se dio, lo que faltaba no se sigue pidiendo', () => {
      expect(enCadaDia(conPasos(AYER, [['Repasar', '2027-01-04', false]]))).toEqual([
        [AYER, ['El sembrador']],
      ]);
      // Sin fecha puesta, sus días valen igual.
      expect(enCadaDia(conPasos(null, [['Repasar', HOY, false]]))).toEqual([[HOY, ['Repasar']]]);
    });

    it('entre las tareas, los de hoy y los que vienen. Lo de antes no se reclama', () => {
      const tareas = reunirTareas(
        {
          apuntes: [],
          predicaciones: [
            conPasos('2027-01-10', [
              ['Leer', AYER, false],
              ['Estudiar', HOY, false],
              ['La idea', HOY, true],
              ['Repasar', '2027-01-04', false],
              ['De ayer', AYER, true],
            ]),
          ],
        },
        HOY,
      );
      expect(titulos(tareas.deAntes)).toEqual([]);
      expect(titulos(tareas.paraHoy)).toEqual(['Estudiar']);
      expect(titulos(tareas.masAdelante)).toEqual(['Repasar']);
      expect(titulos(tareas.hechas)).toEqual(['La idea']);
    });
  });
});

describe('las tareas', () => {
  it('las que tiene otra persona van aparte, y no entre lo que hay que hacer', () => {
    const { encargadas, ...suyas } = reunirTareas(
      {
        apuntes: [
          tarea({ id: 'mia' }),
          tarea({ id: 'de-marta', encargadaA: 'Marta' }),
          tarea({ id: 'de-luis', encargadaA: 'Luis', fecha: '2026-12-01' }),
        ],
      },
      HOY,
    );
    expect(Object.values(suyas).flatMap((unas) => unas.map(({ id }) => id))).toEqual(['mia']);
    expect(encargadas.map(({ encargadaA }) => encargadaA).sort()).toEqual(['Luis', 'Marta']);
  });

  it('por cuándo son, con las de sermón entre ellas', () => {
    const tareas = reunirTareas(
      {
        apuntes: [
          apunte({ id: 'cita' }),
          tarea({ id: 'suelta', titulo: 'Suelta' }),
          tarea({ id: 'ayer', titulo: 'Ayer', fecha: '2026-12-28' }),
          tarea({ id: 'viernes', titulo: 'Viernes', fecha: '2027-01-01' }),
          tarea({ id: 'hoy', titulo: 'Hoy', fecha: HOY }),
          tarea({ id: 'hecha', titulo: 'Hecha', completadaEn: '2026-12-27T10:00:00.000Z' }),
        ],
        acciones: [
          accion(),
          accion({ id: 's2', texto: 'Sin fecha', fechaLimite: null }),
          accion({ id: 's3', texto: 'Hecha ayer', completadaEn: '2026-12-28T10:00:00.000Z' }),
        ],
      },
      HOY,
    );
    expect(titulos(tareas.deAntes)).toEqual(['Ayer']);
    expect(titulos(tareas.paraHoy)).toEqual(['Escribir a un amigo', 'Hoy']);
    expect(titulos(tareas.masAdelante)).toEqual(['Viernes']);
    expect(titulos(tareas.sinDia)).toEqual(['Sin fecha', 'Suelta']);
    expect(titulos(tareas.hechas)).toEqual(['Hecha ayer', 'Hecha']);
  });

  it('de las que se repiten, la próxima que quede por hacer', () => {
    const cada = tarea({
      fecha: '2026-12-15',
      repeticion: { ...CADA_SEMANA },
      hechas: ['2026-12-15', HOY],
      saltadas: ['2027-01-05'],
    });
    const { masAdelante, ...lasDemas } = reunirTareas({ apuntes: [cada] }, HOY);
    expect(masAdelante.map(({ dia }) => dia)).toEqual(['2027-01-12']);
    // Las que no se hicieron no se amontonan.
    expect(Object.values(lasDemas).flat()).toEqual([]);

    const acabada = { ...cada, repeticion: { ...CADA_SEMANA, hasta: HOY } };
    expect(Object.values(reunirTareas({ apuntes: [acabada] }, HOY)).flat()).toEqual([]);
  });
});

describe('lo siguiente', () => {
  const dia = enUnDia({
    apuntes: [
      apunte({ hora: '10:30', titulo: 'Café' }),
      apunte({ id: 'a2', hora: null, titulo: 'Aniversario' }),
      tarea({ id: 'a3', fecha: HOY, hora: '09:50', completadaEn: '2026-12-29T10:00:00.000Z' }),
    ],
  });

  it('es lo primero con hora que quede, y que no esté hecho', () => {
    expect(loSiguiente(dia, '09:41')?.titulo).toBe('Café');
    expect(loSiguiente(dia, '10:30')?.titulo).toBe('Café');
    expect(loSiguiente(dia, '10:31')).toBeNull();
  });
});
