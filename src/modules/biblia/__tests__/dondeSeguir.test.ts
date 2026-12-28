// Qué se ofrece para seguir leyendo, de todo lo que se ha guardado.
import { capitulosMarcados, dondeSeguir, type Marcador } from '../models/biblia';

const marcador = (
  libro: string,
  capitulo: number,
  { traduccionId = 't1', versiculo = null }: Partial<Marcador> = {},
): Marcador => ({
  id: [traduccionId, libro, capitulo, versiculo].join('-'),
  traduccionId,
  libro,
  capitulo,
  versiculo,
  creadoEn: '2026-08-01T10:00:00.000Z',
});
const sitios = (marcadores: readonly Marcador[], traduccionId: string | null = null) =>
  dondeSeguir(marcadores, traduccionId).map(({ libro, capitulo }) => `${libro} ${capitulo}`);

it('de cada libro, lo último', () => {
  expect(sitios([marcador('RUT', 4), marcador('JHN', 3), marcador('RUT', 2)])).toEqual([
    'RUT 4',
    'JHN 3',
  ]);
});

it('tres como mucho, los más recientes', () => {
  const libros = ['GEN', 'EXO', 'LEV', 'NUM'].map((libro) => marcador(libro, 1));

  expect(sitios(libros)).toEqual(['GEN 1', 'EXO 1', 'LEV 1']);
});

it('con una traducción elegida, solo lo suyo', () => {
  const guardados = [
    marcador('RUT', 4, { traduccionId: 't2' }),
    marcador('RUT', 2),
    marcador('JHN', 1, { traduccionId: 't2' }),
  ];

  expect(sitios(guardados, 't1')).toEqual(['RUT 2']);
  expect(sitios(guardados)).toEqual(['RUT 4', 'JHN 1']);
});

it('un versículo suelto no dice por dónde se iba', () => {
  const guardados = [marcador('RUT', 4, { versiculo: 7 }), marcador('RUT', 2)];

  expect(sitios(guardados)).toEqual(['RUT 2']);
  expect([...capitulosMarcados(guardados, { traduccionId: 't1', libro: 'RUT' })]).toEqual([2]);
});

it('al elegir capítulo se ven todos los de ese libro, y de esa traducción', () => {
  const guardados = [
    marcador('RUT', 4),
    marcador('RUT', 2),
    marcador('JHN', 3),
    marcador('RUT', 1, { traduccionId: 't2' }),
  ];

  expect([...capitulosMarcados(guardados, { traduccionId: 't1', libro: 'RUT' })]).toEqual([4, 2]);
});
