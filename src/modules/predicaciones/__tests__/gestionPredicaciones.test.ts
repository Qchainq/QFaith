// En qué grupo va cada una, qué se lleva la que se usa otra vez, y un bosquejo en trozos.
import type { Predicacion } from '../models/predicacion';
import { enTrozos, LO_QUE_CABE } from '../use-cases/bosquejo';
import { cuandoSeDio, paraOtraVez, repartir, yaSeDio } from '../use-cases/gestionPredicaciones';
import { predicacion as una } from './predicacionDePrueba';

describe('¿ya se dio?', () => {
  const a = (hora: string): Date => new Date(`2027-01-10T${hora}:00.000-05:00`);
  const sinVeces = { veces: [] };
  const vez = (fecha: string, deAntes?: true) => ({
    id: fecha,
    fecha,
    lugar: '',
    minutos: 30,
    comoFue: '',
    cambiaria: '',
    ...(deAntes === undefined ? {} : { deAntes }),
  });

  it('con hora, cuando llega; sin ella, al acabar el día', () => {
    const conHora = { fecha: '2027-01-10', hora: '11:00', ...sinVeces };
    expect(yaSeDio(conHora, a('10:59'))).toBe(false);
    expect(yaSeDio(conHora, a('11:00'))).toBe(true);
    const deTodoElDia = { fecha: '2027-01-10', hora: null, ...sinVeces };
    expect(yaSeDio(deTodoElDia, a('23:59'))).toBe(false);
    expect(yaSeDio(deTodoElDia, new Date('2027-01-11T00:00:00.000-05:00'))).toBe(true);
  });

  it('sin fecha y sin haberla dado, no', () => {
    expect(yaSeDio({ fecha: null, hora: null, ...sinVeces }, a('10:00'))).toBe(false);
  });

  it('apuntada, sí: sin fecha, de hoy sin hora o antes de su hora', () => {
    const veces = [vez('2027-01-10')];
    expect(cuandoSeDio({ fecha: null, hora: null, veces }, a('10:00'))).toEqual({
      fecha: '2027-01-10',
      hora: null,
    });
    expect(yaSeDio({ fecha: '2027-01-10', hora: null, veces }, a('10:00'))).toBe(true);
    expect(yaSeDio({ fecha: '2027-01-10', hora: '11:00', veces }, a('10:55'))).toBe(true);
  });

  it('se aplazó y nadie le cambió el día: se dio cuando se dio', () => {
    const veces = [vez('2027-01-09')];
    expect(cuandoSeDio({ fecha: '2027-01-03', hora: '11:00', veces }, a('10:00'))).toEqual({
      fecha: '2027-01-09',
      hora: null,
    });
  });

  it('con un día por venir se va a dar otra vez', () => {
    const veces = [vez('2027-01-03')];
    expect(yaSeDio({ fecha: '2027-01-17', hora: null, veces }, a('10:00'))).toBe(false);
  });

  it('las veces de la que se copió son historia: esta todavía no se ha dado', () => {
    const veces = [vez('2027-01-03', true)];
    expect(yaSeDio({ fecha: null, hora: null, veces }, a('10:00'))).toBe(false);
    expect(yaSeDio({ fecha: '2027-01-10', hora: null, veces }, a('10:00'))).toBe(false);
    const dada = [...veces, vez('2027-01-10')];
    expect(yaSeDio({ fecha: null, hora: null, veces: dada }, a('10:00'))).toBe(true);
  });
});

it('los tres grupos, cada uno en su orden', () => {
  const todas = [
    una({ id: 'febrero', fecha: '2027-02-07' }),
    una({ id: 'enero-tarde', hora: '18:00' }),
    una({ id: 'idea-vieja', fecha: null, hora: null }),
    una({ id: 'noviembre', fecha: '2026-11-01' }),
    una({ id: 'enero-manana', hora: '09:00' }),
    una({ id: 'idea-nueva', fecha: null, hora: null, creadoEn: '2026-12-20T10:00:00.000Z' }),
    una({ id: 'diciembre', fecha: '2026-12-13' }),
    una({ id: 'enero-sin-hora', hora: null }),
  ];
  const { vienen, sinFecha, yaDadas } = repartir(todas, new Date('2026-12-29T15:00:00.000Z'));
  const ids = (unas: readonly Predicacion[]) => unas.map(({ id }) => id);
  expect(ids(vienen)).toEqual(['enero-sin-hora', 'enero-manana', 'enero-tarde', 'febrero']);
  expect(ids(sinFecha)).toEqual(['idea-nueva', 'idea-vieja']);
  expect(ids(yaDadas)).toEqual(['diciembre', 'noviembre']);
});

it('la que se dio sin ponerle día va con las dadas, en el día que se dio', () => {
  const dadaEl = (fecha: string) => [
    { id: fecha, fecha, lugar: '', minutos: null, comoFue: '', cambiaria: '' },
  ];
  const { vienen, sinFecha, yaDadas } = repartir(
    [
      una({ id: 'sin-dia', fecha: null, hora: null, veces: dadaEl('2026-12-20') }),
      una({ id: 'hoy', fecha: '2026-12-29', hora: null, veces: dadaEl('2026-12-29') }),
      una({ id: 'antes', fecha: '2026-12-13' }),
    ],
    new Date('2026-12-29T15:00:00.000Z'),
  );
  expect([vienen, sinFecha]).toEqual([[], []]);
  expect(yaDadas.map(({ id }) => id)).toEqual(['hoy', 'sin-dia', 'antes']);
});

it('para otra vez: lo mismo, sin fecha y con los pasos por hacer', () => {
  const antes = una();
  const nueva = paraOtraVez(antes, new Date('2026-12-29T15:00:00.000Z'));
  expect(nueva).toMatchObject({
    titulo: antes.titulo,
    lugar: antes.lugar,
    pasajes: antes.pasajes,
    idea: antes.idea,
    bosquejo: antes.bosquejo,
    fecha: null,
    hora: null,
    aviso: null,
  });
  expect(nueva.pasos.map(({ texto, hecho }) => [texto, hecho])).toEqual([
    ['Leerlo', false],
    ['Repasarlo', false],
  ]);
  // Se lleva su historia, y sabe que no es suya: esta está por dar.
  const dada = paraOtraVez(una(), new Date('2027-01-11T15:00:00.000Z'));
  expect(dada.veces).toMatchObject([{ fecha: '2027-01-10', deAntes: true }]);
  // Son otros pasos: marcar los de una no puede confundirse con los de la otra.
  expect(nueva.pasos.map(({ id }) => id)).not.toEqual(['a', 'b']);
  expect(antes.pasos[0]?.hecho).toBe(true);
});

describe('un bosquejo en trozos', () => {
  it('se parte por las líneas en blanco, y lo demás queda como se escribió', () => {
    expect(enTrozos('I. Uno\n   a) dentro\n\n \n   II. Dos\n\n')).toEqual([
      'I. Uno\n   a) dentro',
      '   II. Dos',
    ]);
    expect(enTrozos('')).toEqual([]);
  });

  it('varias páginas de corrido: ninguna pieza es enorme y no se pierde ni una palabra', () => {
    const palabras = Array.from({ length: 6_000 }, (_, i) => `palabra${i}`);
    const deCorrido = palabras.join(' ');
    const conLineas = palabras.join('\n');
    for (const largo of [deCorrido, conLineas]) {
      const trozos = enTrozos(largo);
      expect(Math.max(...trozos.map(({ length }) => length))).toBeLessThanOrEqual(LO_QUE_CABE);
      expect(trozos.flatMap((trozo) => trozo.split(/\s+/))).toEqual(palabras);
    }
  });
});
