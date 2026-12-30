// De quién es cada cosa de la agenda y de la oración.
import { formularioDe, type Persona } from '../models/persona';
import { enOrden } from '../use-cases/loQueViene';
import { borradorDe, prepararPersona } from '../use-cases/prepararPersona';
import { repartir, type LoQueHay, type LoSuyo } from '../use-cases/repartir';
import { charla, cita, persona, peticion } from './deEjemplo';

const NADA: LoQueHay = { apuntes: [], encuentros: [], peticiones: [] };
const loDe = (quien: Persona, personas: readonly Persona[], hay: Partial<LoQueHay>): LoSuyo =>
  repartir(personas, { ...NADA, ...hay }).de(quien.id);
const ids = (cosas: readonly { readonly id: string }[]): string[] => cosas.map(({ id }) => id);

const RUIZ = persona('Marta Ruiz');
const GIL = persona('Marta Gil');
const ROSA = persona('Rosa');

it('lo de alguien es lo que la nombra, en cada sitio', () => {
  const suyo = loDe(ROSA, [ROSA, RUIZ], {
    apuntes: [
      cita('Café', ['rosa', 'Marta Ruiz']),
      cita('Reunión', ['Marta Ruiz']),
      cita('Preparar el salón', [], { clase: 'tarea', encargadaA: 'Rosa' }),
      // De quien la apunta, aunque sea con ella.
      cita('Comprar flores', ['Rosa'], { clase: 'tarea' }),
    ],
    encuentros: [charla('2026-12-12', ['Rosa']), charla('2026-12-13', ['Marta'])],
    peticiones: [peticion('Por su viaje', ['Luis', 'Rosa']), peticion('Por la casa', [])],
  });
  expect(ids(suyo.citas)).toEqual(['Café']);
  expect(ids(suyo.encargos)).toEqual(['Preparar el salón']);
  expect(ids(suyo.encuentros)).toEqual(['charla 2026-12-12']);
  expect(ids(suyo.peticiones)).toEqual(['Por su viaje']);
  expect(suyo).toMatchObject({ dudosos: [], compartidos: [] });
});

it('nombrada dos veces en lo mismo, sale una', () => {
  const quien = persona('Marta Ruiz', { nombresDeAntes: ['Martita'] });
  expect(
    loDe(quien, [quien], { apuntes: [cita('Café', ['Marta', 'Martita'])] }).citas,
  ).toHaveLength(1);
});

it('dos que se llaman parecido: «Marta» a secas no es de ninguna, y se dice en las dos', () => {
  const hay = {
    apuntes: [cita('Café', ['Marta']), cita('Té', ['marta']), cita('Cena', ['Marta Gil'])],
  };
  expect(loDe(RUIZ, [RUIZ, GIL, ROSA], hay)).toMatchObject({ citas: [], dudosos: ['marta'] });
  const deGil = loDe(GIL, [RUIZ, GIL, ROSA], hay);
  expect(ids(deGil.citas)).toEqual(['Cena']);
  expect(deGil.dudosos).toHaveLength(1);
  expect(loDe(ROSA, [RUIZ, GIL, ROSA], hay).dudosos).toEqual([]);
  // Con una sola Marta no hay duda.
  expect(ids(loDe(RUIZ, [RUIZ, ROSA], hay).citas)).toEqual(['Café', 'Té']);
});

it('dos que se llaman igual: sale en las dos, y se dice', () => {
  const una = persona('Marta', { id: 'una' });
  const otra = persona('Marta', { id: 'otra' });
  const hay = { apuntes: [cita('Café', ['Marta'])] };
  for (const quien of [una, otra]) {
    expect(loDe(quien, [una, otra], hay)).toMatchObject({
      citas: [{ id: 'Café' }],
      compartidos: ['Marta'],
    });
  }
  // Si no hay nada a su nombre, no hay nada que decir.
  expect(loDe(una, [una, otra], {}).compartidos).toEqual([]);
});

it('corregido el nombre, lo de antes sigue siendo suyo', () => {
  const corregida = persona('Rosa Díaz', { nombresDeAntes: ['Rosita'] });
  const suyo = loDe(corregida, [corregida], {
    apuntes: [cita('Café', ['Rosita']), cita('Té', ['Rosa Díaz'])],
    peticiones: [peticion('Por su viaje', ['rosita'])],
  });
  expect(suyo.citas).toHaveLength(2);
  expect(suyo.peticiones).toHaveLength(1);
});

it('corregido porque llegó otra Marta, lo de «Marta» no se le da a la primera, y se dice', () => {
  const antes = persona('Marta', { id: 'ruiz' });
  const escrito = { ...formularioDe(antes), nombre: 'Marta Ruiz' };
  const ruiz: Persona = { ...antes, ...prepararPersona(borradorDe(escrito), antes) };
  const hay = { apuntes: [cita('Café', ['Marta'])], peticiones: [peticion('Viaje', ['Marta'])] };
  for (const quien of [ruiz, GIL]) {
    expect(loDe(quien, [ruiz, GIL], hay)).toMatchObject({
      citas: [],
      peticiones: [],
      dudosos: ['Marta'],
      compartidos: [],
    });
  }
});

it('la que se llamó «Marta» y la que se llama así ahora: a ninguna de las dos, y se dice', () => {
  const una = persona('Marta', { id: 'una' });
  const otra = persona('Marta Gil', { id: 'otra', nombresDeAntes: ['Marta'] });
  const hay = { apuntes: [cita('Café', ['Marta'])] };
  for (const quien of [una, otra]) {
    expect(loDe(quien, [una, otra], hay)).toMatchObject({
      citas: [],
      dudosos: ['Marta'],
      compartidos: [],
    });
  }
});

it('a quien se nombra y no tiene ficha se la propone, y a los más nombrados antes', () => {
  const { sinFicha } = repartir([RUIZ, GIL], {
    apuntes: [
      cita('Café', ['Luis', 'Marta']),
      cita('Té', ['Julián']),
      cita('Llamar', [], { clase: 'tarea', encargadaA: 'julian ' }),
    ],
    encuentros: [charla('2026-12-12', ['Ana', ' ', '…'])],
    peticiones: [peticion('Por él', ['Julián'])],
  });
  // «Marta» no: podría ser una de las dos que hay.
  expect(sinFicha).toEqual(['Julián', 'Ana', 'Luis']);
});

it('de quien no está no hay nada', () => {
  expect(repartir([], NADA).de('nadie').citas).toEqual([]);
});

it('con cientos de personas y miles de citas no se recorre todo por cada una', () => {
  let leidos = 0;
  const contada = (quien: Persona): Persona =>
    Object.defineProperty({ ...quien }, 'nombre', {
      get: () => {
        leidos += 1;
        return quien.nombre;
      },
    });
  const personas = Array.from({ length: 600 }, (_, i) =>
    contada(persona(`Nombre${i} Apellido${i}`)),
  );
  const nombres = Array.from({ length: 700 }, (_, i) => `Nombre${i}`);
  const hay: LoQueHay = {
    apuntes: Array.from({ length: 8000 }, (_, i) =>
      cita(`Cita ${i}`, [nombres[i % 700] ?? '', nombres[(i * 7) % 700] ?? ''], {
        fecha: `202${i % 7}-0${1 + (i % 9)}-1${i % 10}`,
      }),
    ),
    encuentros: Array.from({ length: 3000 }, (_, i) =>
      charla(`2026-0${1 + (i % 9)}-1${i % 10}`, [nombres[i % 700] ?? ''], { id: `e${i}` }),
    ),
    peticiones: Array.from({ length: 3000 }, (_, i) =>
      peticion(`Petición ${i}`, [nombres[i % 700] ?? '']),
    ),
  };
  const reparto = repartir(personas, hay);
  // Una vez cada una, haya las citas que haya.
  expect(leidos).toBeLessThanOrEqual(personas.length);
  expect(reparto.de('Nombre1 Apellido1').citas.length).toBeGreaterThan(5);
  expect(reparto.sinFicha).toHaveLength(100);

  leidos = 0;
  expect(enOrden(personas, reparto, { hoy: '2026-12-29', hora: '09:41' })).toHaveLength(600);
  // Ordenar compara varias veces, pero no cada una con cada cita.
  expect(leidos).toBeLessThan(personas.length * 40);
});
