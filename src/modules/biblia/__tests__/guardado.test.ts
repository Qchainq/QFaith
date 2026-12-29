// Lo guardado en la Biblia, junto: subrayados, favoritos y notas.
import { versiculosLegibles, type EstiloSubrayado, type Marcador } from '../models/biblia';
import {
  pasajesGuardados,
  type FiltroDeLoGuardado,
  type NotaSituada,
  type SubrayadoSituado,
} from '../models/guardado';

const hora = (n: number): string => new Date(Date.UTC(2026, 7, 1, n)).toISOString();
const subrayado = (
  versiculoInicio: number,
  versiculoFin: number,
  cuando: number,
  extra: Partial<SubrayadoSituado> = {},
): SubrayadoSituado => ({
  id: `s-${versiculoInicio}-${versiculoFin}-${extra.estilo ?? 'amarillo'}`,
  traduccionId: 't1',
  libro: 'RUT',
  capitulo: 3,
  versiculoInicio,
  versiculoFin,
  estilo: 'amarillo' as EstiloSubrayado,
  creadoEn: hora(cuando),
  ...extra,
});
const favorito = (
  versiculo: number | null,
  cuando: number,
  extra: Partial<Marcador> = {},
): Marcador => ({
  id: `m-${versiculo}`,
  traduccionId: 't1',
  libro: 'RUT',
  capitulo: 3,
  versiculo,
  creadoEn: hora(cuando),
  ...extra,
});
const nota = (
  versiculoInicio: number | null,
  versiculoFin: number | null,
  cuando: number,
  extra: Partial<NotaSituada> = {},
): NotaSituada => ({
  id: `n-${versiculoInicio}`,
  libro: 'RUT',
  capitulo: 3,
  versiculoInicio,
  versiculoFin,
  traduccionId: 't1',
  actualizadaEn: hora(cuando),
  ...extra,
});

type Todo = Parameters<typeof pasajesGuardados>[0];
const guardado = (hay: Partial<Todo>, filtro: FiltroDeLoGuardado = 'todo') =>
  pasajesGuardados({ subrayados: [], marcadores: [], notas: [], ...hay }, filtro);
const cuales = (...con: Parameters<typeof guardado>) =>
  guardado(...con).map(
    ({ libro, capitulo, versiculos }) => `${libro} ${capitulo}:${versiculosLegibles(versiculos)}`,
  );

it('varios versículos seguidos son un pasaje, y los sueltos van aparte', () => {
  const subrayados = [subrayado(4, 6, 1), subrayado(7, 7, 2), subrayado(12, 12, 3)];
  expect(cuales({ subrayados })).toEqual(['RUT 3:12', 'RUT 3:4-7']);
  // Lo que cubre varios se cuenta una vez.
  expect(guardado({ subrayados })[1]?.subrayados.map(({ id }) => id)).toEqual([
    's-4-6-amarillo',
    's-7-7-amarillo',
  ]);
});

it('primero, lo último que se tocó, sea lo que sea', () => {
  expect(
    cuales({
      subrayados: [subrayado(1, 1, 1), subrayado(1, 1, 4, { libro: 'JOB' })],
      marcadores: [favorito(9, 3)],
      notas: [nota(20, 20, 2), nota(null, null, 5, { capitulo: 1 })],
    }),
  ).toEqual(['RUT 1:', 'JOB 3:1', 'RUT 3:9', 'RUT 3:20', 'RUT 3:1']);
});

it('el que tiene una nota, o es favorito, va aparte: si no, no se sabría de cuál es', () => {
  const pasajes = guardado({
    subrayados: [subrayado(4, 6, 1)],
    marcadores: [favorito(5, 2)],
    notas: [nota(6, 6, 3)],
  });
  expect(pasajes.map(({ versiculos, favorito: si, notas }) => [versiculos, si, notas])).toEqual([
    [[6], false, ['n-6']],
    [[5], true, []],
    [[4], false, []],
  ]);
});

it('una nota de varios versículos es un pasaje', () => {
  expect(cuales({ notas: [nota(3, 5, 1)] })).toEqual(['RUT 3:3-5']);
});

it('un capítulo leído no es algo guardado', () => {
  expect(cuales({ marcadores: [favorito(null, 1)] })).toEqual([]);
});

it('cada filtro enseña lo suyo, y de ello, todo lo que tenga', () => {
  const hay = {
    subrayados: [subrayado(4, 4, 1)],
    marcadores: [favorito(4, 2), favorito(8, 3)],
    notas: [nota(15, 15, 4)],
  };
  expect(cuales(hay)).toHaveLength(3);
  expect(cuales(hay, 'subrayados')).toEqual(['RUT 3:4']);
  expect(guardado(hay, 'subrayados')[0]?.favorito).toBe(true);
  expect(cuales(hay, 'favoritos')).toEqual(['RUT 3:8', 'RUT 3:4']);
  expect(cuales(hay, 'notas')).toEqual(['RUT 3:15']);
});

it('se enseña en la traducción en la que se tocó por última vez', () => {
  const de = (...con: Parameters<typeof guardado>) =>
    guardado(...con).map(({ traduccionId }) => traduccionId);
  const enOtra = favorito(4, 5, { traduccionId: 't2' });
  expect(de({ subrayados: [subrayado(4, 4, 1)], marcadores: [enOtra] })).toEqual(['t2']);
  // Una nota de antes no dice en cuál se escribió: vale la que se supiera.
  expect(
    de({ subrayados: [subrayado(4, 4, 1)], notas: [nota(4, 4, 9, { traduccionId: null })] }),
  ).toEqual(['t1']);
  // Y dos seguidos en traducciones distintas no se leen juntos.
  expect(cuales({ marcadores: [favorito(3, 1), enOtra] })).toHaveLength(2);
});

it('un rango disparatado no se come la memoria', () => {
  const [pasaje] = guardado({ subrayados: [subrayado(1, 1_000_000, 1)] });
  expect(pasaje?.versiculos).toHaveLength(200);
});

it.each([
  [[5], '5'],
  [[5, 6], '5-6'],
  [[5, 6, 7], '5-7'],
  [[3, 5, 6, 7, 9], '3, 5-7, 9'],
  [[], ''],
])('%j se cita «%s»', (numeros, cita) => {
  expect(versiculosLegibles(numeros)).toBe(cita);
});
