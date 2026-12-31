// Cuándo se ofrece la guía al lado de lo que se escribe de alguien.
import { puedeSerGrave } from '../use-cases/loGrave';

it.each([
  'Su esposo la golpeó otra vez',
  'Me contó que de pequeña abusaron de ella',
  'Dice que su tío la violó',
  'Le pega cuando toma',
  'La tiene amenazada y no la deja salir de casa',
  'Habla de quitarse la vida',
  'Me dijo: «no quiero seguir viviendo»',
  'Es menor de edad',
  'Tiene 15 años y se escapó de casa',
  'Lo del hijo de 9 años',
  'VIVE CON VIOLENCIA EN SU CASA',
  'He hits her when he drinks',
  'She was molested as a child',
  'Talks about killing himself',
  'She is a 14-year-old',
  'He says he is not safe at home',
])('la ofrece: %s', (texto) => {
  expect(puedeSerGrave(texto)).toBe(true);
});

it.each([
  '',
  '   ',
  'Perdió el trabajo y le da pena contarlo',
  'Llevan 5 años casados y discuten por dinero',
  'Le molesta que lleguen tarde',
  'Fue un golpe duro lo de su padre',
  'Volvió a beber y no quiere que lo sepa nadie',
  'Se separaron hace 3 años',
  'He lost his job and feels ashamed',
  'They have been married for 5 years',
])('no estorba: %s', (texto) => {
  expect(puedeSerGrave(texto)).toBe(false);
});
