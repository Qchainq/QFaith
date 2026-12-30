// Las formas de mirar lo escrito.
import type { Referencia } from '@shared/services/contenido/referencia';

import {
  comoHoy,
  delTema,
  desdeElMes,
  desdeElPrincipio,
  mesesConTextos,
  paraVolver,
  pasajesQueVuelven,
  respuestas,
  temasConTextos,
  transcurrido,
} from '../use-cases/vistas';
import { piezaDePrueba as pieza } from './piezasDePrueba';

describe('por temas', () => {
  const piezas = [
    pieza('a', 'diario', '2026-08-02', { temas: ['gozo', 'familia'] }),
    pieza('b', 'oracion', '2026-08-01', { temas: ['familia'] }),
    pieza('c', 'memorial', null),
  ];

  it('primero de lo que más se ha escrito, y nada de lo que no hay', () => {
    expect(temasConTextos(piezas)).toEqual([
      { tema: 'familia', cuantos: 2 },
      { tema: 'gozo', cuantos: 1 },
    ]);
  });

  it('un tema enseña lo suyo', () => {
    expect(delTema(piezas, 'familia').map(({ id }) => id)).toEqual(['a', 'b']);
    expect(delTema(piezas, 'perdon')).toEqual([]);
  });

  it('desde el principio, lo que no tiene fecha sigue al final', () => {
    expect(desdeElPrincipio(piezas).map(({ id }) => id)).toEqual(['b', 'a', 'c']);
  });
});

describe('por fechas', () => {
  const piezas = [
    pieza('a', 'diario', '2026-08-20'),
    pieza('b', 'oracion', '2026-08-01'),
    pieza('c', 'notaSermon', '2025-12-24'),
    pieza('d', 'diario', '2025-03-02'),
    pieza('e', 'memorial', null),
  ];

  it('salta solo a los meses en los que hay algo', () => {
    expect(mesesConTextos(piezas)).toEqual(['2026-08', '2025-12', '2025-03']);
  });

  it('desde un mes se sigue bajando hacia atrás, y lo que no tiene fecha queda al final', () => {
    expect(desdeElMes(piezas, '2025-12').map(({ id }) => id)).toEqual(['c', 'd', 'e']);
    expect(desdeElMes(piezas, null).map(({ id }) => id)).toEqual(['e']);
  });
});

describe('cuánto pasó', () => {
  it.each([
    ['2026-08-01', '2026-08-01', 'dias', 0],
    ['2026-08-01', '2026-08-02', 'dias', 1],
    ['2026-08-01', '2026-08-14', 'dias', 13],
    ['2026-08-01', '2026-08-15', 'semanas', 2],
    ['2026-08-01', '2026-09-28', 'semanas', 8],
    ['2026-01-15', '2026-03-16', 'meses', 2],
    ['2026-01-31', '2026-04-30', 'meses', 2],
    ['2025-08-02', '2026-08-02', 'anos', 1],
    ['2025-08-02', '2026-09-02', 'meses', 13],
    ['2025-01-10', '2026-12-10', 'meses', 23],
    ['2024-01-10', '2026-01-09', 'meses', 23],
    ['2024-01-10', '2026-01-10', 'anos', 2],
    // Se respondió antes de escribirla aquí.
    ['2026-08-05', '2026-08-01', 'dias', 0],
  ] as const)('de %s a %s: %s, %i', (desde, hasta, unidad, cuantos) => {
    expect(transcurrido(desde, hasta)).toEqual({ unidad, cuantos });
  });
});

describe('las respuestas', () => {
  it('lo que se pidió, cuánto pasó y lo que se escribió en el Memorial', () => {
    const recuerdo = pieza('m', 'memorial', '2026-07-01', { metadatos: { prayer_id: 'a' } });
    const a = pieza('a', 'oracion', '2026-05-01', {
      metadatos: { answered_at: '2026-07-01T17:00:00.000Z' },
    });
    const b = pieza('b', 'oracion', '2026-08-01', {
      metadatos: { answered_at: '2026-08-03T17:00:00.000Z' },
    });
    const enEspera = pieza('c', 'oracion', '2026-08-01', { metadatos: { answered_at: null } });

    // De la última respondida a la primera.
    expect(respuestas([b, enEspera, recuerdo, a])).toEqual([
      {
        peticion: b,
        pedidaEl: '2026-08-01',
        respondidaEl: '2026-08-03',
        paso: { unidad: 'dias', cuantos: 2 },
        recuerdo: null,
      },
      {
        peticion: a,
        pedidaEl: '2026-05-01',
        respondidaEl: '2026-07-01',
        paso: { unidad: 'meses', cuantos: 2 },
        recuerdo,
      },
    ]);
  });
});

describe('los pasajes que vuelven', () => {
  const salmo = (
    versiculoInicio: number | null,
    versiculoFin: number | null = null,
  ): Referencia => ({
    libro: 'PSA',
    capitulo: 23,
    versiculoInicio,
    versiculoFin,
  });
  const juan: Referencia = { libro: 'JHN', capitulo: 3, versiculoInicio: 16, versiculoFin: null };

  it('primero el que está en más textos, y cada texto cuenta una vez', () => {
    const a = pieza('a', 'diario', '2026-08-02', { pasajes: [juan, salmo(1), salmo(4)] });
    const b = pieza('b', 'oracion', '2026-08-01', { pasajes: [salmo(1, 3)] });
    expect(pasajesQueVuelven([a, b])).toEqual([
      // Con líneas distintas, el capítulo entero.
      { clave: 'PSA:23', pasaje: salmo(null), piezas: [a, b] },
      { clave: 'JHN:3', pasaje: juan, piezas: [a] },
    ]);
  });
});

describe('un día como hoy', () => {
  const HOY = '2026-08-02';
  const nada = () => 'Una tarde tranquila.';
  const ver = (piezas: Parameters<typeof comoHoy>[0], loQueDice = nada) =>
    comoHoy(piezas, HOY, loQueDice).map(({ id }) => id);

  it('lo de este mismo día en otros años, del más cercano al más lejano', () => {
    expect(
      ver([
        pieza('hoy', 'diario', HOY),
        pieza('ayer', 'diario', '2026-08-01'),
        pieza('uno', 'diario', '2025-08-02'),
        pieza('cerca', 'diario', '2025-08-03'),
        pieza('siete', 'memorial', '2019-08-02'),
        pieza('nunca', 'memorial', null),
      ]),
    ).toEqual(['uno', 'siete']);
  });

  it('lo que pesaba no sale a buscar a nadie', () => {
    expect(
      ver([
        pieza('a', 'diario', '2025-08-02', { temas: ['ansiedad'] }),
        pieza('b', 'diario', '2025-08-02', { metadatos: { entry_type: 'private_confession' } }),
        pieza('c', 'oracion', '2025-08-02', { metadatos: { category_code: 'salud' } }),
      ]),
    ).toEqual([]);
  });

  it.each([
    'Hoy enterramos al abuelo.',
    'Me he quedado sin trabajo.',
    'Nos divorciamos.',
    'We lost the baby.',
    'Mom’s funeral was today.',
    'No quiero seguir viviendo.',
  ])('tampoco lo que lo dice con otras palabras: «%s»', (texto) => {
    expect(ver([pieza('a', 'diario', '2025-08-02')], () => texto)).toEqual([]);
  });

  it('de las peticiones, solo las que ya se respondieron', () => {
    expect(
      ver([
        pieza('espera', 'oracion', '2025-08-02'),
        pieza('respondida', 'oracion', '2024-08-02', {
          metadatos: { answered_at: '2024-09-01T10:00:00.000Z' },
        }),
      ]),
    ).toEqual(['respondida']);
  });

  it('solo se abre lo que podría enseñarse', () => {
    const abrir = jest.fn(nada);
    comoHoy(
      [pieza('ayer', 'diario', '2026-08-01'), pieza('uno', 'diario', '2025-08-02')],
      HOY,
      abrir,
    );
    expect(abrir).toHaveBeenCalledTimes(1);
  });
});

describe('algo a lo que volver, cuando hoy no hay nada', () => {
  const HOY = '2026-08-02';
  const algo = () => 'Una tarde tranquila junto al río, con mucho que contar.';
  const nuevas = ['n1', 'n2', 'n3', 'n4', 'n5'].map((id) => pieza(id, 'diario', '2026-08-01'));
  const viejas = Array.from({ length: 8 }, (_, n) =>
    pieza(`v${n}`, 'diario', `2026-0${Math.floor(n / 2) + 2}-10`),
  );
  const ver = (piezas: Parameters<typeof paraVolver>[0], hoy = HOY, loQueDice = algo) =>
    paraVolver([...nuevas, ...piezas], hoy, loQueDice)?.id ?? null;

  it('la misma todo el día, y otra al día siguiente', () => {
    expect(ver(viejas)).toBe(ver(viejas));
    const deCadaDia = Array.from({ length: 8 }, (_, n) => ver(viejas, `2026-08-0${n + 2}`));
    expect(new Set(deCadaDia).size).toBe(8);
  });

  it('nada de lo que se ve justo debajo, ni de lo que se acaba de escribir', () => {
    expect(paraVolver(viejas.slice(0, 5), HOY, algo)).toBeNull();
    expect(ver([pieza('a', 'diario', '2026-07-10'), pieza('b', 'memorial', null)])).toBeNull();
    expect(ver([pieza('a', 'diario', '2026-07-05')])).toBe('a');
  });

  it('ni lo que duele, ni lo que sigue esperando, ni un apunte suelto', () => {
    expect(
      ver([
        pieza('a', 'diario', '2026-02-02', { temas: ['ansiedad'] }),
        pieza('b', 'oracion', '2026-02-02'),
      ]),
    ).toBeNull();
    const triste = () => 'Hoy enterramos al abuelo. Vinieron todos sus hermanos desde el pueblo.';
    expect(ver(viejas, HOY, triste)).toBeNull();
    expect(ver(viejas, HOY, () => 'Lluvia.')).toBeNull();
  });

  it('con miles no se abren todas para encontrar una', () => {
    const muchas = Array.from({ length: 3000 }, (_, n) => pieza(`m${n}`, 'diario', '2025-01-10'));
    const abrir = jest.fn(() => 'Lluvia.');
    expect(paraVolver(muchas, HOY, abrir)).toBeNull();
    expect(abrir.mock.calls.length).toBeLessThan(100);
  });
});
