// A quién se propone tener presente, y por qué.
import {
  atencionDe,
  objetivoDe,
  procesoDe,
  registro,
  vinculoDe,
} from '@modules/acompanamiento/__tests__/registrosDeEjemplo';
import type { Acompanamiento } from '@modules/acompanamiento/models/hojas';
import type { RegistroDeAcompanamiento } from '@modules/acompanamiento/models/registros';
import { reunirAcompanamientos } from '@modules/acompanamiento/use-cases/reunir';
import { CADA_SEMANA } from '@modules/agenda/__tests__/enMemoria';
import type { Apunte } from '@modules/agenda/models/apunte';
import { moverDia } from '@shared/i18n/calendario';

import type { Persona } from '../models/persona';
import { formularioDe } from '../models/persona';
import { paraAcompanar, susAcompanamientos } from '../use-cases/acompanar';
import { tareaDeBuscarle } from '../use-cases/buscarle';
import { borradorDe, prepararPersona } from '../use-cases/prepararPersona';
import { repartir, type LoQueHay } from '../use-cases/repartir';
import { pide } from './deAcompanar';
import { charla, cita, persona, peticion } from './deEjemplo';

const AHORA = { hoy: '2027-01-04', hora: '09:00' };
const HASTA = '2027-01-10';
const NADA: LoQueHay = { apuntes: [], encuentros: [], peticiones: [] };
/** Los miércoles, desde hace meses y sin acabarse: siempre hay una próxima. */
const cadaMiercoles = (titulo: string, personas: string[]) =>
  cita(titulo, personas, { fecha: '2026-10-07', hora: '19:00', repeticion: { ...CADA_SEMANA } });
const DEL_GRUPO = ['Ana', 'Luz', 'Pablo', 'Teo'];
const NADIE_PARTICIPA = susAcompanamientos(reunirAcompanamientos([]), []);
const proponer = (personas: readonly Persona[], hay: Partial<LoQueHay> = {}) =>
  paraAcompanar(
    personas,
    { reparto: repartir(personas, { ...NADA, ...hay }), acompanamientos: NADIE_PARTICIPA },
    AHORA,
    { hasta: HASTA },
  ).map(({ persona: { nombre }, porque, dia }) => [nombre, porque, dia]);

describe('con lo que se lleva de su acompañamiento', () => {
  const cuidar = (
    personas: readonly Persona[],
    registros: readonly RegistroDeAcompanamiento[],
    {
      enMarcha = [],
      hay = {},
      conLoApuntado = false,
    }: {
      enMarcha?: readonly Acompanamiento[];
      hay?: Partial<LoQueHay>;
      conLoApuntado?: boolean;
    } = {},
  ) =>
    paraAcompanar(
      personas,
      {
        reparto: repartir(personas, { ...NADA, ...hay }),
        acompanamientos: susAcompanamientos(reunirAcompanamientos(registros), enMarcha),
      },
      AHORA,
      { hasta: HASTA, conLoApuntado },
    ).map(({ persona: { nombre }, porque, conAlgo }) =>
      conAlgo ? [nombre, porque, 'con algo'] : [nombre, porque],
    );

  it('primero quien ha pedido hablar y quien se quiere cuidar; un objetivo, tras lo que toca', () => {
    const personas = [
      persona('Zoe', { cumple: '01-06' }),
      persona('Ana', { cadaCuanto: 'mes' }),
      persona('Luz'),
      persona('Pablo'),
      persona('Rosa'),
      persona('Teo'),
    ];
    expect(
      cuidar(
        personas,
        [
          registro(vinculoDe('Rosa', { acompanamientoId: 'uno' })),
          registro(atencionDe('Pablo', { desde: '2027-01-02' })),
          registro(procesoDe('Luz', { objetivos: [objetivoDe({ revisar: '2027-01-08' })] })),
        ],
        {
          enMarcha: [pide('uno', { id: 'h', dia: '2027-01-03' })],
          hay: { peticiones: [peticion('Por su trabajo', ['Teo'])] },
        },
      ),
    ).toEqual([
      ['Rosa', 'pidioHablar'],
      ['Pablo', 'atencion'],
      ['Zoe', 'cumple'],
      ['Ana', 'toca'],
      ['Luz', 'objetivo'],
      ['Teo', 'oracion'],
    ]);
  });

  it('quien pidió hablar deja de salir cuando ya se ha hablado', () => {
    const rosa = persona('Rosa');
    const enMarcha = [pide('uno', { id: 'h', dia: '2027-01-03' })];
    const con = (hablarAtendido: string) =>
      cuidar([rosa], [registro(vinculoDe('Rosa', { acompanamientoId: 'uno', hablarAtendido }))], {
        enMarcha,
      });
    expect(con('')).toEqual([['Rosa', 'pidioHablar']]);
    // Otra petición es otra vez.
    expect(con('la de antes')).toEqual([['Rosa', 'pidioHablar']]);
    expect(con('h')).toEqual([]);
    // De quien no participa no llega nada, aunque haya otros en marcha.
    expect(cuidar([rosa], [registro(vinculoDe('Rosa'))], { enMarcha })).toEqual([]);
  });

  it('a quien se quiere cuidar más, solo los días que se dijo', () => {
    const luz = persona('Luz');
    const con = (cuando: { desde: string | null; hasta?: string | null }) =>
      cuidar([luz], [registro(atencionDe('Luz', cuando))]);
    expect(con({ desde: '2027-01-01', hasta: '2027-01-04' })).toEqual([['Luz', 'atencion']]);
    expect(con({ desde: '2027-01-01' })).toEqual([['Luz', 'atencion']]);
    expect(con({ desde: '2026-12-20', hasta: '2027-01-03' })).toEqual([]);
    expect(con({ desde: null })).toEqual([]);
  });

  it('con algo ya apuntado no se propone; en la lista se dice igual que se le quiere cuidar', () => {
    const luz = persona('Luz');
    const registros = [registro(atencionDe('Luz', { desde: '2027-01-01' }))];
    const hay = { apuntes: [cita('Café', ['Luz'], { fecha: '2027-01-07' })] };
    expect(cuidar([luz], registros, { hay })).toEqual([]);
    expect(cuidar([luz], registros, { hay, conLoApuntado: true })).toEqual([
      ['Luz', 'atencion', 'con algo'],
    ]);
  });

  describe('quien está en el grupo de cada semana', () => {
    const personas = DEL_GRUPO.map((nombre) => persona(nombre));
    const registros = [
      registro(vinculoDe('Ana', { acompanamientoId: 'uno' })),
      registro(atencionDe('Luz', { desde: '2027-01-01' })),
      registro(procesoDe('Pablo', { objetivos: [objetivoDe({ revisar: '2027-01-08' })] })),
    ];
    const enMarcha = [pide('uno', { id: 'h', dia: '2027-01-03' })];
    const peticiones = [peticion('Por su trabajo', ['Teo'])];
    const con = (apuntes: LoQueHay['apuntes'], conLoApuntado = false) =>
      cuidar(personas, registros, { enMarcha, hay: { apuntes, peticiones }, conLoApuntado });
    const TODAS = [
      ['Ana', 'pidioHablar'],
      ['Luz', 'atencion'],
      ['Pablo', 'objetivo'],
      ['Teo', 'oracion'],
    ];

    it('sale por lo suyo, pida hablar o sea otra cosa', () => {
      expect(con([])).toEqual(TODAS);
      expect(con([cadaMiercoles('Grupo', DEL_GRUPO)])).toEqual(TODAS);
      const escribir = cita('Escribir al grupo', DEL_GRUPO, { clase: 'tarea', fecha: null });
      expect(con([escribir])).toEqual(TODAS);
    });

    it('en la lista no se dice que ya hay algo apuntado: se puede proponer una cita', () => {
      expect(con([cadaMiercoles('Grupo', DEL_GRUPO)], true)).toEqual(TODAS);
    });

    it('si además se ven a solas, ya no se propone; en la lista se dice', () => {
      const apuntes = [
        cadaMiercoles('Grupo', DEL_GRUPO),
        ...DEL_GRUPO.map((nombre) => cita(`Café ${nombre}`, [nombre], { fecha: '2027-01-08' })),
      ];
      expect(con(apuntes)).toEqual([]);
      expect(con(apuntes, true)).toEqual([
        ['Ana', 'pidioHablar', 'con algo'],
        ['Luz', 'atencion', 'con algo'],
      ]);
    });
  });

  it('un objetivo, solo si sigue en pie y es de estos días', () => {
    const luz = persona('Luz', { cadaCuanto: 'tresMeses' });
    const con = (mas: Parameters<typeof objetivoDe>[0]) =>
      cuidar([luz], [registro(procesoDe('Luz', { objetivos: [objetivoDe(mas)] }))], {
        hay: { encuentros: [charla('2027-01-02', ['Luz'])] },
      });
    expect(con({ revisar: '2027-01-10' })).toEqual([['Luz', 'objetivo']]);
    expect(con({ revisar: '2027-01-11' })).toEqual([]);
    expect(con({ revisar: '2027-01-05', estado: 'ahoraNo' })).toEqual([]);
    expect(con({ revisar: null })).toEqual([]);
  });
});

it('a quien se quiere ver cada cierto tiempo, cuando vuelve a tocar', () => {
  const marta = persona('Marta', { cadaCuanto: 'dosSemanas' });
  expect(proponer([marta], { encuentros: [charla('2026-12-28', ['Marta'])] })).toEqual([]);
  expect(proponer([marta], { encuentros: [charla('2026-12-22', ['Marta'])] })).toEqual([
    ['Marta', 'toca', null],
  ]);
  // Una cita que ya pasó y una llamada hecha también son verse.
  expect(proponer([marta], { apuntes: [cita('Café', ['Marta'])] })).toEqual([]);
  expect(
    proponer([marta], {
      apuntes: [
        cita('Llamar a Marta', ['Marta'], {
          clase: 'tarea',
          completadaEn: '2027-01-02T12:00:00.000Z',
        }),
      ],
    }),
  ).toEqual([]);
});

it('de quien no hay nada, si se pidió, toca; si no se pidió, no se dice nada', () => {
  expect(proponer([persona('Ana', { cadaCuanto: 'mes' }), persona('Luis')])).toEqual([
    ['Ana', 'toca', null],
  ]);
});

it('con algo ya apuntado no se propone otra vez', () => {
  const ana = persona('Ana', { cadaCuanto: 'semana' });
  expect(proponer([ana], { apuntes: [cita('Café', ['Ana'], { fecha: '2027-01-07' })] })).toEqual(
    [],
  );
  expect(
    proponer([ana], { apuntes: [cita('Llamarla', ['Ana'], { clase: 'tarea', fecha: null })] }),
  ).toEqual([]);
  expect(proponer([ana], { apuntes: [cita('Café', ['Ana'], { fecha: '2027-01-20' })] })).toEqual([
    ['Ana', 'toca', null],
  ]);
});

describe('a quien se quiere ver cada dos semanas y está en un grupo', () => {
  const personas = DEL_GRUPO.map((nombre) => persona(nombre, { cadaCuanto: 'dosSemanas' }));
  const tocan = (...nombres: string[]) => nombres.map((nombre) => [nombre, 'toca', null]);
  const grupo = cadaMiercoles('Grupo', DEL_GRUPO);

  it('se propone aunque el grupo se vea cada semana', () => {
    expect(proponer(personas, { apuntes: [grupo] })).toEqual(tocan(...DEL_GRUPO));
  });

  it('haber estado en el grupo no es haberse visto: ni la cita, ni lo que se escribió de ella', () => {
    const cena = cita('Cena del grupo', DEL_GRUPO, { fecha: '2027-01-02' });
    const loHablado = charla('2026-12-30', DEL_GRUPO, { apunteId: grupo.id, notas: 'Romanos 8.' });
    expect(proponer(personas, { apuntes: [cena] })).toEqual(tocan(...DEL_GRUPO));
    expect(proponer(personas, { apuntes: [grupo], encuentros: [loHablado] })).toEqual(
      tocan(...DEL_GRUPO),
    );
  });

  it('se cuenta desde la última vez a solas, aunque el grupo se haya visto después', () => {
    const apuntes = [
      grupo,
      cita('Cena del grupo', DEL_GRUPO, { fecha: '2027-01-02' }),
      cita('Café con Ana', ['Ana'], { fecha: '2026-12-29' }),
      cita('Café con Luz', ['Luz'], { fecha: '2026-12-20' }),
    ];
    const encuentros = [
      charla('2026-12-30', DEL_GRUPO),
      charla('2026-12-28', ['Pablo']),
      charla('2026-12-21', ['Teo']),
    ];
    // A Ana y a Pablo se los vio hace poco. A Luz y a Teo ya les toca, y Luz va antes.
    expect(proponer(personas, { apuntes, encuentros })).toEqual(tocan('Luz', 'Teo'));
  });

  it('una cita a solas o con su pareja, también la de cada semana, sí es tener algo ya', () => {
    expect(proponer(personas, { apuntes: [grupo, cadaMiercoles('Café', ['Ana'])] })).toEqual(
      tocan('Luz', 'Pablo', 'Teo'),
    );
    expect(proponer(personas, { apuntes: [grupo, cadaMiercoles('Cena', ['Ana', 'Luz'])] })).toEqual(
      tocan('Pablo', 'Teo'),
    );
    // Con una más ya es una reunión.
    expect(
      proponer(personas, { apuntes: [grupo, cadaMiercoles('Cena', ['Ana', 'Luz', 'Teo'])] }),
    ).toEqual(tocan(...DEL_GRUPO));
  });

  it('una llamada por hacer, a ella o a los dos, sigue callando la propuesta', () => {
    const llamar = (con: string[]) =>
      cita('Llamar', con, { id: con.join(), clase: 'tarea', fecha: null });
    expect(proponer(personas, { apuntes: [grupo, llamar(['Teo'])] })).toEqual(
      tocan('Ana', 'Luz', 'Pablo'),
    );
    expect(proponer(personas, { apuntes: [grupo, llamar(['Ana', 'Luz'])] })).toEqual(
      tocan('Pablo', 'Teo'),
    );
  });

  it.each([
    ['sin día', { fecha: null }],
    ['de cada semana', { fecha: '2026-10-07', repeticion: { ...CADA_SEMANA } }],
    ['hecha anteayer', { completadaEn: '2027-01-02T12:00:00.000Z' }],
  ])('escribir al grupo es cosa del grupo: una tarea %s no calla a nadie', (_cual, mas) => {
    const escribir = cita('Escribir al grupo', DEL_GRUPO, { clase: 'tarea', ...mas });
    expect(proponer(personas, { apuntes: [escribir] })).toEqual(tocan(...DEL_GRUPO));
  });
});

describe('con quien se tiene algo a solas que se repite', () => {
  type Repeticion = NonNullable<Apunte['repeticion']>;
  const cada = (mas: Partial<Repeticion>): Repeticion => ({ ...CADA_SEMANA, ...mas });
  const cafe = (repeticion: Repeticion, mas: Partial<Apunte> = {}) =>
    cita('Café', ['Ana'], { fecha: '2026-10-07', hora: '10:00', repeticion, ...mas });
  const seProponeEl = (hoy: string, cadaCuanto: Persona['cadaCuanto'], apunte: Apunte): boolean => {
    const personas = [persona('Ana', { cadaCuanto })];
    const reparto = repartir(personas, { ...NADA, apuntes: [apunte] });
    return (
      paraAcompanar(
        personas,
        { reparto, acompanamientos: NADIE_PARTICIPA },
        { hoy, hora: '20:00' },
        { hasta: moverDia(hoy, 6) },
      ).length > 0
    );
  };
  const UN_ANO = Array.from({ length: 365 }, (_, i) => moverDia('2027-01-01', i));

  it.each([
    ['semana', 'cada semana', cada({})],
    ['dosSemanas', 'cada dos', cada({ intervalo: 2 })],
    ['mes', 'cada cuatro', cada({ intervalo: 4 })],
    ['mes', 'el 7 de cada mes', cada({ cada: 'mes' })],
    ['mes', 'el primer miércoles', cada({ cada: 'mes', orden: 1 })],
    ['tresMeses', 'el 7, cada tres meses', cada({ cada: 'mes', intervalo: 3 })],
    ['tresMeses', 'un primer miércoles, cada tres', cada({ cada: 'mes', intervalo: 3, orden: 1 })],
  ] as const)('a quien se quiere ver «%s» y se ve %s, no se propone nunca', (cuanto, _, regla) => {
    expect(UN_ANO.filter((hoy) => seProponeEl(hoy, cuanto, cafe(regla)))).toEqual([]);
  });

  it('si se ven menos de lo que se quería, se propone entre una y otra', () => {
    const mensual = cafe(cada({ cada: 'mes' }));
    // El último, el 7 de enero, y el próximo, el 7 de febrero.
    expect(seProponeEl('2027-01-14', 'dosSemanas', mensual)).toBe(false);
    expect(seProponeEl('2027-01-15', 'dosSemanas', mensual)).toBe(true);
    expect(seProponeEl('2027-02-01', 'dosSemanas', mensual)).toBe(false);
  });

  it('una vez que no hubo no cuenta, y la que se quitó tampoco llega a tiempo', () => {
    const quincenal = cafe(cada({ intervalo: 2 }), { saltadas: ['2026-12-30'] });
    expect(seProponeEl('2027-01-04', 'dosSemanas', quincenal)).toBe(true);
    const mensual = cafe(cada({ cada: 'mes' }), { saltadas: ['2027-02-07'] });
    expect(seProponeEl('2027-02-03', 'mes', mensual)).toBe(true);
  });

  it('una llamada que se repite calla mientras le quede alguna; después, cuenta la última', () => {
    const llamar = (hasta: string | null, hechas: string[] = []) =>
      cafe(cada({ hasta }), { clase: 'tarea', hechas });
    expect(seProponeEl('2027-01-04', 'dosSemanas', llamar(null))).toBe(false);
    expect(seProponeEl('2027-01-04', 'dosSemanas', llamar('2027-01-06'))).toBe(false);
    // Ya no queda ninguna: no la iba a callar para siempre.
    expect(seProponeEl('2027-01-04', 'dosSemanas', llamar('2026-12-30'))).toBe(true);
    expect(seProponeEl('2027-01-04', 'dosSemanas', llamar('2026-12-30', ['2026-12-30']))).toBe(
      false,
    );
    expect(seProponeEl('2027-01-04', 'dosSemanas', llamar('2027-01-06', ['2027-01-06']))).toBe(
      false,
    );
  });
});

it('primero lo que tiene día, luego lo que se pidió, luego por quien se ora y a quien se encargó', () => {
  const personas = [
    persona('Zoe', { cumple: '01-06' }),
    persona('Ana', { cadaCuanto: 'mes' }),
    persona('Luz'),
    persona('Pablo'),
    persona('Rosa', { cumple: '03-01' }),
  ];
  expect(
    proponer(personas, {
      peticiones: [peticion('Por su trabajo', ['Luz'])],
      apuntes: [cita('Las sillas', [], { clase: 'tarea', encargadaA: 'Pablo' })],
    }),
  ).toEqual([
    ['Zoe', 'cumple', '2027-01-06'],
    ['Ana', 'toca', null],
    ['Luz', 'oracion', null],
    ['Pablo', 'encargo', null],
  ]);
});

it('no más de ocho', () => {
  const muchas = Array.from({ length: 12 }, (_, i) =>
    persona(`Persona${i}`, { cadaCuanto: 'mes' }),
  );
  expect(proponer(muchas)).toHaveLength(8);
});

it('lo que se apunta para buscarla la nombra y no lleva día; y con eso ya no se propone', () => {
  const ana = persona('Ana', { cadaCuanto: 'semana' });
  const tarea = tareaDeBuscarle('llamada', { nombre: 'Ana', titulo: 'Llamar a Ana' });
  expect(tarea).toMatchObject({ clase: 'tarea', fecha: null, aviso: null, personas: ['Ana'] });
  expect(proponer([ana], { apuntes: [cita('Llamar a Ana', ['Ana'], tarea)] })).toEqual([]);
});

it('con cientos de personas y años de citas, no se mira a nadie más de lo que hace falta', () => {
  const personas = Array.from({ length: 600 }, (_, i) =>
    persona(`Nombre${i} Apellido${i}`, i % 3 === 0 ? { cadaCuanto: 'mes' } : {}),
  );
  let miradas = 0;
  const contada = (i: number) => {
    const una = cita(`Cita ${i}`, [`Nombre${i % 600}`], {
      fecha: `202${i % 7}-0${1 + (i % 9)}-1${i % 10}`,
    });
    return Object.defineProperty({ ...una }, 'fecha', {
      enumerable: true,
      get: () => {
        miradas += 1;
        return una.fecha;
      },
    });
  };
  const apuntes = Array.from({ length: 6000 }, (_, i) => contada(i));
  const reparto = repartir(personas, { ...NADA, apuntes });
  miradas = 0;
  expect(
    paraAcompanar(personas, { reparto, acompanamientos: NADIE_PARTICIPA }, AHORA, {
      hasta: HASTA,
    }),
  ).toHaveLength(8);
  // Cada cita es de una sola persona: se mira unas pocas veces, y no una por cada persona.
  expect(miradas).toBeLessThan(apuntes.length * 20);
});

it('cada cuánto se guarda, y sin nombrarlo se queda como estaba', () => {
  const ana = persona('Ana', { cadaCuanto: 'mes' });
  expect(formularioDe(ana).cadaCuanto).toBe('mes');
  expect(
    prepararPersona(borradorDe({ ...formularioDe(ana), cadaCuanto: null }), ana),
  ).toMatchObject({ cadaCuanto: null });
  const { cadaCuanto: _, ...sinDecirlo } = borradorDe(formularioDe(ana));
  expect(prepararPersona(sinDecirlo, ana).cadaCuanto).toBe('mes');
  expect(prepararPersona(sinDecirlo, null).cadaCuanto).toBeNull();
});
