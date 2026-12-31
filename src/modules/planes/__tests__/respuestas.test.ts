// Lo contestado va todo en la misma reflexión, y de ahí se vuelve a sacar pregunta por pregunta.
import { juntarLoEscrito, separarLoEscrito, type LoEscrito } from '../use-cases/respuestas';

const PREGUNTAS = ['¿Qué te llevas?', '¿Qué cambiarías?'];
const EN_INGLES = ['What do you take with you?', 'What would you change?'];
const separar = (texto: string) => separarLoEscrito([PREGUNTAS, EN_INGLES], texto);

it.each<[string, LoEscrito]>([
  ['las dos', { respuestas: ['La calma', 'La prisa'], aparte: '' }],
  ['solo la segunda', { respuestas: ['', 'La prisa'], aparte: '' }],
  ['solo lo de aparte', { respuestas: ['', ''], aparte: 'Hoy llovía' }],
  ['todo', { respuestas: ['La calma', 'La prisa'], aparte: 'Hoy llovía' }],
  ['nada', { respuestas: ['', ''], aparte: '' }],
  [
    'con renglones en blanco dentro',
    { respuestas: ['Una cosa\n\nY otra', 'La prisa'], aparte: 'Uno\n\nDos' },
  ],
])('se junta y se separa sin perder nada: %s', (_, escrito) => {
  expect(separar(juntarLoEscrito(PREGUNTAS, escrito))).toEqual(escrito);
});

it('se entiende leído fuera de aquí, y los espacios de más no se guardan', () => {
  expect(
    juntarLoEscrito(PREGUNTAS, { respuestas: [' La calma \n', '  '], aparte: ' Hoy llovía ' }),
  ).toBe('Hoy llovía\n\n¿Qué te llevas?\nLa calma');
});

it('lo contestado en otro idioma sigue siendo de su pregunta', () => {
  expect(separar('What would you change?\nThe rush')).toEqual({
    respuestas: ['', 'The rush'],
    aparte: '',
  });
});

it('la respuesta a una pregunta que ya no está no se pierde: es lo escrito aparte', () => {
  const antes = juntarLoEscrito(['¿Qué te llevas?', '¿Una que se quitó?'], {
    respuestas: ['La calma', 'Algo mío'],
    aparte: '',
  });
  const ahora = separarLoEscrito([['¿Qué te llevas?']], antes);
  expect(ahora.respuestas.join()).toContain('La calma');
  expect(`${ahora.respuestas.join()} ${ahora.aparte}`).toContain('Algo mío');

  // En el otro idioma había una más: tampoco se tira.
  expect(separarLoEscrito([['¿Una?'], ['One?', 'Two?']], 'Two?\nDos')).toEqual({
    respuestas: [''],
    aparte: 'Dos',
  });
});

it('juntar dos teléfonos que contestaron lo mismo deja las dos respuestas en su sitio', () => {
  const escrito = '¿Qué te llevas?\nLa calma\n\n¿Qué te llevas?\nEl silencio';
  expect(separar(escrito).respuestas).toEqual(['La calma\n\nEl silencio', '']);
});

it('lo que se escribió antes de que hubiera un campo por pregunta queda aparte', () => {
  expect(separar('Me quedo con esto')).toEqual({
    respuestas: ['', ''],
    aparte: 'Me quedo con esto',
  });
  expect(separarLoEscrito([], 'Suelto')).toEqual({ respuestas: [], aparte: 'Suelto' });
});
