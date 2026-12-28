// Encontrar en lo ya preparado, y lo que se enseña de cada cosa.
import { prepararTexto } from '@shared/services/contenido/palabras';

import type { Documento } from '../models/busqueda';
import { aResultado, buscar, loQueSeBusca } from '../use-cases/buscar';

const documento = (id: string, cambio: Partial<Documento> = {}): Documento => {
  const de = { titulo: '', textos: [], ...cambio };
  return {
    id,
    grupo: 'diario',
    clase: 'contenido.tipos.journal_entries',
    referencia: null,
    delPlan: null,
    temas: [],
    fecha: null,
    palabras: prepararTexto([de.titulo, ...de.textos].join('\n')),
    destino: { a: 'modulo', modulo: 'planes' },
    ...de,
  };
};
const NOMBRES: Record<string, string> = { ansiedad: 'Ansiedad', familia: 'Familia' };
const nombre = (tema: string) => NOMBRES[tema] ?? 'Otra cosa';
const hallar = (documentos: readonly Documento[], escrito: string) =>
  buscar(documentos, loQueSeBusca(escrito), nombre).map(({ grupo, documentos: suyos }) => [
    grupo,
    suyos.map(({ id }) => id),
  ]);

it.each([
  ['a', []],
  [' ¿? ', []],
  ['fe', ['fe']],
  ['Perdón perdon', ['perdon']],
  ['1 a', ['1', 'a']],
])('«%s» busca %j', (escrito, palabras) => {
  expect(loQueSeBusca(escrito)).toEqual(palabras);
});

it('todas las palabras, en el título o en el texto, por grupos y lo último primero', () => {
  const documentos = [
    documento('plan', { grupo: 'planes', titulo: 'El río en calma' }),
    documento('sin fecha', { titulo: 'Río', textos: ['calma'] }),
    documento('viejo', { titulo: 'Calma', textos: ['un río'], fecha: '2025-01-01' }),
    documento('nuevo', { textos: ['nada', 'ríos y calma'], fecha: '2026-01-01T10:00:00.000Z' }),
    documento('solo una', { titulo: 'Río', fecha: '2026-05-01' }),
  ];
  expect(hallar(documentos, 'rio calma')).toEqual([
    ['diario', ['nuevo', 'viejo', 'sin fecha']],
    ['planes', ['plan']],
  ]);
  expect(hallar(documentos, '')).toEqual([]);
});

it('por el nombre de un tema, y dice por cuál', () => {
  const uno = documento('uno', {
    textos: ['Me angustia el viaje'],
    temas: ['familia', 'ansiedad'],
  });
  expect(hallar([uno], 'ansied viaje')).toEqual([['diario', ['uno']]]);
  expect(hallar([uno], 'siedad')).toEqual([]);

  expect(aResultado(uno, ['ansied', 'viaje'], nombre).temas).toEqual(['ansiedad']);
  // Si la palabra está escrita, el tema no explica nada.
  const escrita = documento('dos', { textos: ['Una tarde en familia'], temas: ['familia'] });
  expect(aResultado(escrita, ['familia'], nombre).temas).toEqual([]);
});

it('enseña el texto donde está, y si no el primero', () => {
  const uno = documento('uno', { titulo: 'Paseo', textos: ['Lo primero', 'Junto al río'] });
  const trozosCon = (palabra: string) => aResultado(uno, [palabra], nombre).trozos;
  expect(trozosCon('rio')).toEqual([
    { texto: 'Junto al ', buscado: false },
    { texto: 'río', buscado: true },
  ]);
  expect(trozosCon('paseo')).toEqual([{ texto: 'Lo primero', buscado: false }]);
  expect(aResultado(documento('sin texto'), ['x'], nombre).trozos).toEqual([]);
});
