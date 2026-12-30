// Lo que viene y lo último, con un reloj quieto: martes 29 de diciembre de 2026, 9:41.
import type { Repeticion } from '@shared/services/contenido/agenda';

import type { Persona } from '../models/persona';
import { charlasDe, citasDe, enOrden, tituloEnFrase } from '../use-cases/loQueViene';
import { repartir, type LoQueHay } from '../use-cases/repartir';
import { charla, cita, persona } from './deEjemplo';

const AHORA = { hoy: '2026-12-29', hora: '09:41' };
const NADA: LoQueHay = { apuntes: [], encuentros: [], peticiones: [] };
const CADA_SEMANA: Repeticion = {
  cada: 'semana',
  intervalo: 1,
  dias: [],
  orden: null,
  hasta: null,
};
const ROSA = persona('Rosa');

const seDice = (quien: Persona, hay: Partial<LoQueHay>, ahora = AHORA) =>
  enOrden([quien], repartir([quien], { ...NADA, ...hay }), ahora)[0]?.dice;
const dias = (citas: Parameters<typeof citasDe>[0]['citas'], ahora = AHORA) => {
  const { proximas, pasadas } = citasDe({ citas }, ahora);
  return { proximas: proximas.map(({ dia }) => dia), pasadas: pasadas.map(({ dia }) => dia) };
};

describe('las citas', () => {
  it('las que vienen, por orden; las que fueron, la última primero', () => {
    expect(
      dias([
        cita('a', [], { fecha: '2027-01-05' }),
        cita('b', [], { fecha: '2026-12-30' }),
        cita('c', [], { fecha: '2025-03-01' }),
        cita('d', [], { fecha: '2026-12-12' }),
      ]),
    ).toEqual({
      proximas: ['2026-12-30', '2027-01-05'],
      pasadas: ['2026-12-12', '2025-03-01'],
    });
  });

  it.each([
    ['más tarde', { hora: '10:30' }, true],
    ['todo el día', {}, true],
    ['de la que ya se salió', { hora: '08:00', horaFin: '09:00' }, false],
    ['en la que se está', { hora: '09:00', horaFin: '10:00' }, true],
    ['que empezó y no dice cuándo acaba', { hora: '09:00' }, false],
    ['de ayer a mañana', { fecha: '2026-12-28', fechaFin: '2026-12-30' }, true],
    [
      'que acaba hoy, y no dice a qué hora',
      { fecha: '2026-12-28', fechaFin: AHORA.hoy, hora: '08:00' },
      true,
    ],
    [
      'que acabó hoy',
      { fecha: '2026-12-28', fechaFin: AHORA.hoy, hora: '22:00', horaFin: '02:00' },
      false,
    ],
  ])('una de hoy %s', (_cual, mas, viene) => {
    const { proximas } = dias([cita('a', [], { fecha: AHORA.hoy, ...mas })]);
    expect(proximas).toHaveLength(viene ? 1 : 0);
  });

  it('la de cada semana sale una vez, en la próxima', () => {
    const semanal = { fecha: '2024-01-02', hora: '09:00', repeticion: CADA_SEMANA };
    expect(dias([cita('a', [], semanal)])).toEqual({ proximas: ['2027-01-05'], pasadas: [] });
    expect(dias([cita('a', [], { ...semanal, hora: '11:00' })]).proximas).toEqual([AHORA.hoy]);
  });

  it('la que dejó de repetirse, la última vez que hubo, aunque haga años', () => {
    const hasta = (dia: string) => ({
      fecha: '2020-01-07',
      repeticion: { ...CADA_SEMANA, hasta: dia },
    });
    expect(dias([cita('a', [], hasta('2026-12-24'))]).pasadas).toEqual(['2026-12-22']);
    expect(dias([cita('a', [], hasta('2021-06-30'))]).pasadas).toEqual(['2021-06-29']);
    // Las últimas se quitaron: cuenta la que hubo.
    expect(
      dias([
        cita('a', [], {
          fecha: '2024-01-02',
          repeticion: { ...CADA_SEMANA, cada: 'ano', hasta: '2026-06-01' },
          saltadas: ['2025-01-02', '2026-01-02'],
        }),
      ]).pasadas,
    ).toEqual(['2024-01-02']);
  });
});

it('de lo que se habló, lo último primero; lo que se prepara no se ha hablado', () => {
  const punto = { id: 'p', texto: 'Presupuesto' };
  const deUnaCita = { apunteId: 'cita' };
  expect(
    charlasDe(
      {
        encuentros: [
          charla('2026-11-01', [], { ...deUnaCita, notas: 'Bien.' }),
          charla('2026-12-12', []),
          charla('2026-12-13', [], { ...deUnaCita, puntos: [{ ...punto, hecho: false }] }),
          charla('2026-12-14', [], { ...deUnaCita, puntos: [{ ...punto, hecho: true }] }),
          charla('2027-01-05', [], { ...deUnaCita, notas: 'Llevar los papeles.' }),
        ],
      },
      AHORA.hoy,
    ).map(({ dia }) => dia),
  ).toEqual(['2026-12-14', '2026-12-12', '2026-11-01']);
});

describe('lo que se dice en la lista', () => {
  it('lo que viene, con su hora', () => {
    expect(seDice(ROSA, { apuntes: [cita('Café con Rosa', ['Rosa'], { hora: '17:00' })] })).toEqual(
      {
        que: 'cita',
        titulo: 'café',
        dia: '2026-12-30',
        hora: '17:00',
      },
    );
  });

  it('de lo que dura varios días y ya empezó, que es hoy', () => {
    const retiro = { fecha: '2026-12-28', fechaFin: '2026-12-30', hora: '16:00' };
    expect(seDice(ROSA, { apuntes: [cita('Retiro', ['Rosa'], retiro)] })).toMatchObject({
      dia: AHORA.hoy,
      hora: null,
    });
  });

  it('si no viene nada, lo último: si hablaron, el día; si no, la cita que hubo', () => {
    const cafe = cita('Café', ['Rosa'], { fecha: '2026-12-12', hora: '17:00' });
    const hablado = (dia: string) => ({ encuentros: [charla(dia, ['Rosa'])] });
    expect(seDice(ROSA, { apuntes: [cafe] })).toEqual({
      que: 'cita',
      titulo: 'café',
      dia: '2026-12-12',
      hora: null,
    });
    expect(seDice(ROSA, { apuntes: [cafe], ...hablado('2026-12-12') })).toEqual({
      que: 'charla',
      dia: '2026-12-12',
    });
    expect(seDice(ROSA, { apuntes: [cafe], ...hablado('2026-12-01') })?.que).toBe('cita');
  });

  it('de quien no hay nada no se dice nada', () => {
    expect(seDice(ROSA, {})).toBeNull();
    // Falta casi un año: ya se dirá.
    expect(seDice(persona('Rosa', { cumple: '12-01' }), {})).toBeNull();
  });

  it('un cumpleaños de esta semana, si es antes que la cita', () => {
    const quien = persona('Rosa', { cumple: '01-02' });
    const cafe = (fecha: string) => ({ apuntes: [cita('Café', ['Rosa'], { fecha })] });
    expect(seDice(quien, {})).toEqual({ que: 'cumple', dia: '2027-01-02' });
    expect(seDice(quien, cafe('2027-01-20'))?.que).toBe('cumple');
    expect(seDice(quien, cafe('2026-12-30'))?.que).toBe('cita');
  });

  it('quien nació un 29 de febrero cumple el 28 donde no lo hay', () => {
    const quien = persona('Rosa', { cumple: '02-29' });
    const el = (hoy: string) => seDice(quien, {}, { hoy, hora: '09:00' });
    expect(el('2027-02-27')).toEqual({ que: 'cumple', dia: '2027-02-28' });
    expect(el('2028-02-28')).toEqual({ que: 'cumple', dia: '2028-02-29' });
    expect(el('2028-02-29')).toEqual({ que: 'cumple', dia: '2028-02-29' });
  });
});

it('primero con quien hay algo esta semana, por cuándo; los demás, por su nombre', () => {
  const personas = ['Zoe', 'Óscar', 'Pablo', 'Ana', 'Marta', 'Julián'].map((nombre) =>
    persona(nombre),
  );
  const hay = {
    ...NADA,
    apuntes: [
      cita('Café', ['Marta'], { hora: '17:00' }),
      cita('Café tarde', ['Julián'], { fecha: AHORA.hoy, hora: '10:30' }),
      cita('Desayuno', ['Zoe'], { hora: '08:00' }),
      // Viene, pero no es de esta semana.
      cita('Comida', ['Pablo'], { fecha: '2027-01-20' }),
    ],
  };
  expect(
    enOrden(personas, repartir(personas, hay), AHORA).map(({ persona: { nombre } }) => nombre),
  ).toEqual(['Julián', 'Zoe', 'Marta', 'Ana', 'Óscar', 'Pablo']);
});

it.each([
  ['Café con Marta', 'café'],
  ['Café con leche con Marta Ruiz', 'café con leche'],
  ['Coffee with Marta', 'coffee'],
  ['Café con Marta y Julián', 'café con Marta y Julián'],
  ['Reunión con Rosa', 'reunión con Rosa'],
  ['EBI', 'EBI'],
  ['Marta y los demás', 'Marta y los demás'],
  ['Rosa, por la tarde', 'Rosa, por la tarde'],
  ['¿Qué tal?', '¿Qué tal?'],
  ['', ''],
])('«%s» en la ficha de Marta es «%s»', (titulo, esperado) => {
  const marta = persona('Marta Ruiz');
  const { quienEs } = repartir([marta, ROSA], NADA);
  expect(tituloEnFrase(titulo, marta, quienEs)).toBe(esperado);
});
