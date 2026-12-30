// Reconocer un pasaje en lo que se escribe, como lo escribe cada quien.
import type { Libro } from '../models/biblia';
import { librosEscritos, pasajesEscritos } from '../use-cases/pasajeEscrito';

const libro = (codigo: string, nombre: string, capitulos: number): Libro => ({
  codigo,
  nombre,
  testamento: 'nuevo',
  orden: 1,
  capitulos,
});
const LIBROS = [
  libro('JOS', 'Josué', 24),
  libro('1CH', '1 Crónicas', 29),
  libro('PSA', 'Salmos', 150),
  libro('SNG', 'Cantar de los Cantares', 8),
  libro('JHN', 'Juan', 21),
  libro('1CO', '1 Corintios', 16),
  libro('2CO', '2 Corintios', 13),
  libro('1JN', '1 Juan', 5),
  libro('JUD', 'Judas', 1),
];
const EN_INGLES: Record<string, string> = { JHN: 'John', PSA: 'Psalms' };

const leer = (escrito: string) =>
  pasajesEscritos(escrito, LIBROS, (codigo) => EN_INGLES[codigo] ?? codigo).map(
    ({ libro: { codigo }, capitulo, versiculo, hasta }) =>
      `${codigo} ${capitulo}${versiculo === null ? '' : `:${versiculo}`}${hasta === null ? '' : `-${hasta}`}`,
  );

it.each([
  ['Juan 3:16', ['JHN 3:16']],
  ['juan 3', ['JHN 3']],
  ['JUAN 3.16', ['JHN 3:16']],
  ['Juan 3 16', ['JHN 3:16']],
  ['juan 3:16-18', ['JHN 3:16-18']],
  ['juan 3:16 – 18', ['JHN 3:16-18']],
  // Al revés o el mismo no es un tramo.
  ['juan 3:18-16', ['JHN 3:18']],
  ['juan 3:16-16', ['JHN 3:16']],
  // Dos capítulos: se abre por el primero, y no por el versículo cuatro.
  ['juan 3-4', ['JHN 3']],
  ['1 juan 3-4', ['1JN 3']],
  // En el idioma de la persona, aunque la traducción esté en otro.
  ['john 3:16', ['JHN 3:16']],
  ['jn 3', ['JHN 3']],
  ['josue 1', ['JOS 1']],
  ['salmo 23', ['PSA 23']],
  ['sal 23', ['PSA 23']],
  ['cantar de los 2', ['SNG 2']],
  ['1 corintios 13', ['1CO 13']],
  ['1 cor 13:4', ['1CO 13:4']],
  ['1cor 13', ['1CO 13']],
  // Pegado también es un principio: «1 Crónicas» solo se le parece.
  ['1co 13', ['1CO 13']],
  ['1cr 13', ['1CH 13']],
  ['1juan 4:8', ['1JN 4:8']],
  // Judas tiene un capítulo, y nadie lo dice.
  ['judas 5', ['JUD 1:5']],
  ['judas 1', ['JUD 1']],
  ['judas 1:5', ['JUD 1:5']],
])('«%s» es %j', (escrito, esperado) => {
  expect(leer(escrito)).toEqual(esperado);
});

it('si puede ser más de uno se ofrecen todos', () => {
  expect(leer('ju 1')).toEqual(['JHN 1', 'JUD 1']);
  expect(leer('juan 1')).toEqual(['JHN 1']);
});

it('como mucho tres', () => {
  const muchos = [1, 2, 3, 4].map((n) => libro(`L${n}`, `Libro ${n}`, 5));
  expect(pasajesEscritos('libro x 1', muchos, (codigo) => codigo)).toEqual([]);
  const iguales = ['Marta', 'Marca', 'Marea', 'Mareo'].map((n) => libro(n, n, 5));
  expect(pasajesEscritos('mar 2', iguales, (codigo) => codigo)).toHaveLength(3);
});

it.each([
  'juan',
  'juan 40',
  'juan 0',
  'juan 3:0',
  '3:16',
  '3 16',
  'juan 3:16 amor',
  'juan 1 2 3 4',
  'tengo 3 hijos',
  'j 3',
  '',
])('«%s» no lleva a ningún sitio', (escrito) => {
  expect(leer(escrito)).toEqual([]);
});

it.each([
  ['salmos', ['PSA']],
  ['Josu', ['JOS']],
  // Uno puede ser el principio de otro: los dos se ofrecen.
  ['jud', ['JUD']],
  ['1 cor', ['1CO']],
  ['1juan', ['1JN']],
  // Sin su número, son los dos.
  ['corintios', ['1CO', '2CO']],
  // El de la persona, aunque la traducción esté en otro idioma.
  ['john', ['JHN']],
  // «Juan» es también cómo empieza el nombre del evangelio, y va él.
  ['juan', ['JHN']],
  // Con dos letras, casi cualquier palabra a medio escribir sería un libro.
  ['ju', []],
  ['1 j', []],
  ['paz', []],
  // Con el capítulo ya es un pasaje, y no un libro.
  ['salmo 23', []],
  ['', []],
])('el libro de «%s» es %j', (escrito, esperado) => {
  expect(
    librosEscritos(escrito, LIBROS, (codigo) => EN_INGLES[codigo] ?? codigo).map(
      ({ codigo }) => codigo,
    ),
  ).toEqual(esperado);
});
