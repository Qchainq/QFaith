// A quién se propone tener presente, y por qué.
import type { Persona } from '../models/persona';
import { formularioDe } from '../models/persona';
import { paraAcompanar } from '../use-cases/acompanar';
import { tareaDeBuscarle } from '../use-cases/buscarle';
import { borradorDe, prepararPersona } from '../use-cases/prepararPersona';
import { repartir, type LoQueHay } from '../use-cases/repartir';
import { charla, cita, persona, peticion } from './deEjemplo';

const AHORA = { hoy: '2027-01-04', hora: '09:00' };
const HASTA = '2027-01-10';
const NADA: LoQueHay = { apuntes: [], encuentros: [], peticiones: [] };
const proponer = (personas: readonly Persona[], hay: Partial<LoQueHay> = {}) =>
  paraAcompanar(personas, repartir(personas, { ...NADA, ...hay }), AHORA, HASTA).map(
    ({ persona: { nombre }, porque, dia }) => [nombre, porque, dia],
  );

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
  expect(paraAcompanar(personas, reparto, AHORA, HASTA)).toHaveLength(8);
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
